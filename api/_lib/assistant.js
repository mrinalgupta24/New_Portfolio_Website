import { SYSTEM_PROMPT, JOB_MATCH_PROMPT } from './knowledge.js'

// Shared by the Vercel function (api/chat.js) and the local Vite dev middleware (vite.config.js).
//
// Replies stream back as newline-delimited JSON:
//   {"type":"token","text":"..."}   a piece of the answer, as the model writes it
//   {"type":"done","meta":{...}}     action buttons, follow-up questions and, for a job match, a 0-100 score
//   {"type":"error","error":"..."}   nothing could be generated

const MAX_MESSAGES = 12
const MAX_CHARS = 600
const MAX_JOB_CHARS = 5000 // a pasted job description
const WINDOW_MS = 60_000
const MAX_PER_WINDOW = 12

// Best-effort per-IP limit. Serverless instances are short-lived, so this only stops bursts from one
// visitor; Gemini's own quota is the hard ceiling.
const hits = new Map()
const rateLimited = (ip) => {
  const now = Date.now()
  const recent = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS)
  recent.push(now)
  hits.set(ip, recent)
  if (hits.size > 5000) hits.clear()
  return recent.length > MAX_PER_WINDOW
}

const fail = (status, error) => ({ error: { status, body: { error } } })

/**
 * Validates a request before any streaming starts, so problems can still return a normal HTTP error.
 * @returns {{ error: { status: number, body: object } } | { clean: {role: string, content: string}[], mode: 'chat' | 'job' }}
 */
export function prepare({ messages, mode, ip, origin, host, env }) {
  // Only accept calls from this site, not from other websites embedding the endpoint.
  if (origin && host && new URL(origin).host !== host) return fail(403, 'Forbidden')
  if (!env.GEMINI_API_KEY && !env.GROQ_API_KEY) return fail(503, 'The assistant is not configured yet.')
  if (rateLimited(ip || 'unknown')) return fail(429, 'Too many questions at once. Please wait a minute.')
  if (!Array.isArray(messages) || messages.length === 0) return fail(400, 'No message.')

  const jobMode = mode === 'job'
  const recent = messages
    .slice(-MAX_MESSAGES)
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
  const clean = recent
    .map((m, i) => {
      // The newest message may be a full job description; earlier turns stay short.
      const limit = jobMode && i === recent.length - 1 ? MAX_JOB_CHARS : MAX_CHARS
      return { role: m.role, content: m.content.trim().slice(0, limit) }
    })
    .filter((m) => m.content)
  if (clean.length === 0 || clean[clean.length - 1].role !== 'user') return fail(400, 'No message.')
  return { clean, mode: jobMode ? 'job' : 'chat' }
}

/**
 * Streams one answer through `send`. Returns a function that logs the question; callers run it after
 * the response has finished so logging never slows the chat.
 */
export async function streamAnswer({ clean, mode, env, geo = {} }, send) {
  const system = mode === 'job' ? `${SYSTEM_PROMPT}\n\n${JOB_MATCH_PROMPT}` : SYSTEM_PROMPT
  const maxTokens = mode === 'job' ? 1400 : 700
  const out = createSplitter(send)

  let provider = 'gemini'
  let ok = await streamGemini(clean, system, maxTokens, env, out.push)
  if (!ok) {
    provider = 'groq'
    ok = await streamGroq(clean, system, maxTokens, env, out.push)
  }

  const question = clean[clean.length - 1].content
  const entry = {
    question: mode === 'job' ? `[Job description] ${question.slice(0, 500)}` : question,
    turn: clean.filter((m) => m.role === 'user').length,
    mode,
    country: geo.country || '',
    city: geo.city || '',
  }

  if (!ok) {
    send({ type: 'error', error: 'The assistant is busy right now. Please try again in a moment.' })
    return () => logQuestion(env, { ...entry, provider: 'failed', answer: '', unanswered: true })
  }

  const { text, meta } = out.finish()
  // Only a job match carries a profile-match score.
  if (mode !== 'job') delete meta.match
  send({ type: 'done', meta })
  return () =>
    logQuestion(env, {
      ...entry,
      provider,
      answer: text.slice(0, 2000),
      // Mira flags questions the profile can't answer; these are the ones worth adding next month.
      unanswered: meta.actions.includes('handoff'),
    })
}

/* ---------- the hidden tag at the end of every answer ---------- */

// The model ends each answer with <<META{"actions":[...],"followups":[...]}>> (see knowledge.js).
// The tag is held back from the stream so visitors never see it.
const MARK = '<<META'
const ACTION = new RegExp(
  '^(email|resume|linkedin|handoff|' +
    'section:(experience|process|skills|projects|certifications|education|contact)|' +
    'project:(galaxy-ai|alert-agent|ticket-triage|uptime-fury|nft-marketplace|monumatic))$'
)

function createSplitter(send) {
  let full = ''
  let sent = 0
  let markAt = -1
  const emitUpTo = (end) => {
    if (end > sent) {
      send({ type: 'token', text: full.slice(sent, end) })
      sent = end
    }
  }
  return {
    push: (chunk) => {
      full += chunk
      if (markAt === -1) markAt = full.indexOf(MARK)
      // Hold back the last few characters in case they are the start of the tag.
      emitUpTo(markAt !== -1 ? markAt : Math.max(sent, full.length - MARK.length))
    },
    finish: () => {
      const end = markAt !== -1 ? markAt : full.length
      emitUpTo(end)
      return { text: full.slice(0, end).trim(), meta: parseMeta(markAt !== -1 ? full.slice(markAt) : '') }
    },
  }
}

// Score ranges per job domain (see JOB_MATCH_PROMPT in knowledge.js).
const BANDS = { core: [80, 95], close: [65, 79], support: [40, 60], nontech: [10, 35] }

function parseMeta(raw) {
  const meta = { actions: [], followups: [] }
  const json = raw.match(/\{[\s\S]*\}/)
  if (!json) return meta
  try {
    const data = JSON.parse(json[0])
    meta.actions = [...new Set((data.actions || []).filter((a) => typeof a === 'string' && ACTION.test(a)))].slice(0, 4)
    meta.followups = (data.followups || [])
      .filter((q) => typeof q === 'string' && q.trim() && q.length <= 90)
      .map((q) => q.trim())
      .slice(0, 3)
    const match = Number(data.match)
    if (data.match != null && Number.isFinite(match)) {
      // Keep the score inside the band for the job's domain, so a missing tool can't sink a core-domain role.
      const [lo, hi] = BANDS[data.band] || [0, 100]
      meta.match = Math.max(lo, Math.min(hi, Math.round(match)))
    }
  } catch {
    /* a malformed tag just means no buttons for this answer */
  }
  return meta
}

/* ---------- providers ---------- */

// Reads a server-sent-events body and yields each `data:` payload.
async function* sseData(body) {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    let nl
    while ((nl = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, nl).trim()
      buffer = buffer.slice(nl + 1)
      if (line.startsWith('data:')) yield line.slice(5).trim()
    }
  }
  const last = buffer.trim()
  if (last.startsWith('data:')) yield last.slice(5).trim()
}

// Gemini first, with a tight budget for the first words: when Google is overloaded it can hang, and Groq
// (the backup) answers in about a second, so it's faster to hand over than to wait.
const FIRST_TOKEN_MS = { gemini: 5000, groq: 12000 }
const WHOLE_ANSWER_MS = 30000

async function streamFrom(provider, request, extractText, onText) {
  const ctrl = new AbortController()
  let timer = setTimeout(() => ctrl.abort(), FIRST_TOKEN_MS[provider])
  let started = false
  try {
    const res = await request(ctrl.signal)
    if (!res.ok || !res.body) {
      console.error(`${provider} error`, res.status, (await res.text().catch(() => '')).slice(0, 200))
      return false
    }
    for await (const data of sseData(res.body)) {
      if (data === '[DONE]') break
      let parsed
      try {
        parsed = JSON.parse(data)
      } catch {
        continue
      }
      const text = extractText(parsed)
      if (!text) continue
      if (!started) {
        started = true
        clearTimeout(timer)
        timer = setTimeout(() => ctrl.abort(), WHOLE_ANSWER_MS)
      }
      onText(text)
    }
    return started
  } catch (err) {
    console.error(`${provider} failed`, err.message)
    // If words already reached the visitor, keep them rather than switching providers mid-answer.
    return started
  } finally {
    clearTimeout(timer)
  }
}

function streamGemini(messages, system, maxTokens, env, onText) {
  if (!env.GEMINI_API_KEY) return false
  const model = env.GEMINI_MODEL || 'gemini-flash-latest'
  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: system }] },
    contents: messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
    // Low thinking keeps answers fast; this assistant only does factual lookups.
    generationConfig: { temperature: 0.4, maxOutputTokens: maxTokens, thinkingConfig: { thinkingLevel: 'low' } },
  })
  return streamFrom(
    'gemini',
    (signal) =>
      fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
        body,
        signal,
      }),
    (data) => (data.candidates?.[0]?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || '').join(''),
    onText
  )
}

// Groq (OpenAI-compatible) as the backup when Gemini is down or rate-limited.
function streamGroq(messages, system, maxTokens, env, onText) {
  if (!env.GROQ_API_KEY) return false
  return streamFrom(
    'groq',
    (signal) =>
      fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.GROQ_API_KEY}` },
        body: JSON.stringify({
          model: env.GROQ_MODEL || 'openai/gpt-oss-120b',
          temperature: 0.4,
          max_tokens: maxTokens + 300,
          reasoning_effort: 'low',
          stream: true,
          messages: [{ role: 'system', content: system }, ...messages],
        }),
        signal,
      }),
    (data) => data.choices?.[0]?.delta?.content || '',
    onText
  )
}

/* ---------- question log ---------- */

// Sends each question to a Google Sheet (Apps Script web app) so Mrinal can see what visitors ask.
// Never blocks or breaks the chat: it gives up after a few seconds and ignores errors.
async function logQuestion(env, entry) {
  if (!env.CHAT_LOG_WEBHOOK_URL) return
  try {
    // Apps Script saves the row, then answers with a 302 to its result page. Follow that hop
    // ourselves with a plain GET (automatic redirect-following re-sends the POST and fails).
    const res = await fetch(env.CHAT_LOG_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ secret: env.CHAT_LOG_SECRET || '', time: new Date().toISOString(), ...entry }),
      redirect: 'manual',
      signal: AbortSignal.timeout(4000),
    })
    const next = res.headers.get('location')
    if (next) await fetch(next, { signal: AbortSignal.timeout(2500) }).catch(() => {})
  } catch {
    /* logging is best-effort */
  }
}
