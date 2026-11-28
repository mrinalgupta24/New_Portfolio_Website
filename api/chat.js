import { waitUntil } from '@vercel/functions'
import { prepare, streamAnswer } from './_lib/assistant.js'

// Vercel serverless function: POST /api/chat  { messages: [{ role, content }], mode?: 'chat' | 'job' }
// Streams the answer back as newline-delimited JSON (see api/_lib/assistant.js).
export async function POST(request) {
  let payload = {}
  try {
    payload = await request.json()
  } catch {
    return Response.json({ error: 'Invalid JSON.' }, { status: 400 })
  }

  const env = process.env
  const prepared = prepare({
    messages: payload.messages,
    mode: payload.mode,
    ip: (request.headers.get('x-forwarded-for') || '').split(',')[0].trim(),
    origin: request.headers.get('origin'),
    host: request.headers.get('host'),
    env,
  })
  if (prepared.error) {
    return Response.json(prepared.error.body, { status: prepared.error.status, headers: { 'Cache-Control': 'no-store' } })
  }

  const geo = {
    country: request.headers.get('x-vercel-ip-country') || '',
    city: decodeURIComponent(request.headers.get('x-vercel-ip-city') || ''),
  }
  const encoder = new TextEncoder()
  let finished
  const done = new Promise((resolve) => (finished = resolve))

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event) => controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`))
      let log
      try {
        log = await streamAnswer({ ...prepared, env, geo }, send)
      } catch (err) {
        console.error('chat function failed', err)
        send({ type: 'error', error: 'The assistant is unavailable right now.' })
      }
      controller.close()
      finished(log)
    },
  })

  // Log the question once the answer has finished streaming.
  waitUntil(done.then((log) => log?.()))
  return new Response(stream, {
    headers: {
      'Content-Type': 'application/x-ndjson; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Accel-Buffering': 'no',
    },
  })
}
