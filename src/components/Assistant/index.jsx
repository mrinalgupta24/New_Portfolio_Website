import React, { useEffect, useRef, useState } from 'react'
import styled, { keyframes } from 'styled-components'
import { AnimatePresence, motion } from 'framer-motion'
import { toast } from 'react-toastify'
import {
  HiSparkles, HiXMark, HiPaperAirplane, HiArrowPath, HiClipboardDocumentCheck, HiEnvelope, HiDocumentText,
  HiArrowRight, HiClipboardDocument, HiChatBubbleLeftEllipsis, HiBriefcase, HiCheck,
} from 'react-icons/hi2'
import { FaLinkedinIn } from 'react-icons/fa6'
import Mira from './Mira'
import { Bio } from '../../data/constants'
import { openProject, prefillContact } from '../../utils/events'

// Shown only once the server has a Gemini key (set VITE_ASSISTANT_ENABLED=true alongside GEMINI_API_KEY).
export const ASSISTANT_ENABLED = import.meta.env.VITE_ASSISTANT_ENABLED === 'true'

export const OPEN_ASSISTANT_EVENT = 'open-assistant'
export const openAssistant = (question) =>
  window.dispatchEvent(new CustomEvent(OPEN_ASSISTANT_EVENT, { detail: { question } }))

const SUGGESTIONS = [
  'What did he build at Keychain?',
  'What are his AI skills?',
  'Tell me about his experience',
  'How can I contact him?',
]

// What each action the AI can attach to an answer looks like and does (see api/_lib/knowledge.js).
const SECTIONS = {
  experience: 'Experience',
  process: 'How I work',
  skills: 'Skills',
  projects: 'Projects',
  certifications: 'Certifications',
  education: 'Education',
  contact: 'Contact',
}
const PROJECTS = {
  'galaxy-ai': 'Keychain Galaxy AI',
  'alert-agent': 'AI Alert Agent',
  'ticket-triage': 'AI Ticket Triage Agent',
  'uptime-fury': 'Uptime Fury',
  'nft-marketplace': 'NFT Marketplace',
  monumatic: 'Monumatic',
}
const JOB_LIMIT = 5000

const GREETING = {
  role: 'assistant',
  content: `Hi! I'm Mira, Mrinal's AI. Ask me anything about his experience, projects, skills or certifications.`,
}

/* ---------- styles ---------- */

const pulse = keyframes`
  0% { box-shadow: 0 0 0 0 rgba(var(--fill-rgb), 0.55); }
  70% { box-shadow: 0 0 0 14px rgba(var(--fill-rgb), 0); }
  100% { box-shadow: 0 0 0 0 rgba(var(--fill-rgb), 0); }
`
const blink = keyframes`
  0%, 80%, 100% { opacity: 0.25; transform: translateY(0); }
  40% { opacity: 1; transform: translateY(-3px); }
`

const Launcher = styled(motion.button)`
  position: fixed;
  right: 22px;
  bottom: 22px;
  z-index: 150;
  display: flex;
  align-items: center;
  gap: 10px;
  height: 54px;
  padding: 0 20px 0 8px;
  border: none;
  border-radius: 999px;
  cursor: pointer;
  font-family: inherit;
  font-size: 14.5px;
  font-weight: 600;
  color: var(--on-accent);
  background: ${({ theme }) => theme.gradient};
  .bot {
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    border-radius: 50%;
    background: ${({ theme }) => theme.bg};
  }
  @media (max-width: 520px) {
    right: 14px;
    bottom: 14px;
    padding: 0 8px;
    span.label {
      display: none;
    }
  }
`

const Panel = styled(motion.section)`
  position: fixed;
  right: 22px;
  bottom: 22px;
  z-index: 160;
  width: 390px;
  height: min(600px, calc(100vh - 44px));
  height: min(600px, calc(100svh - 44px));
  display: flex;
  flex-direction: column;
  border-radius: 24px;
  overflow: hidden;
  isolation: isolate;
  background: rgba(16, 16, 26, 0.92);
  border: 1px solid ${({ theme }) => theme.borderStrong};
  backdrop-filter: saturate(160%) blur(22px);
  -webkit-backdrop-filter: saturate(160%) blur(22px);
  box-shadow: 0 40px 90px -30px rgba(0, 0, 0, 0.85);
  @media (max-width: 520px) {
    /* Pin to all four edges instead of computing a height from the viewport: Safari's toolbars
       and scrollbars make 100vh/100dvh larger than the area fixed elements actually get. */
    inset: 8px;
    width: auto;
    height: auto;
  }
`

const Header = styled.header`
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px 16px 14px;
  border-bottom: 1px solid ${({ theme }) => theme.border};
  .who {
    flex: 1;
    min-width: 0;
    strong {
      display: flex;
      align-items: center;
      gap: 6px;
      font-family: 'Space Grotesk', sans-serif;
      font-size: 16px;
      color: ${({ theme }) => theme.text_primary};
      svg {
        color: ${({ theme }) => theme.primary};
      }
    }
    span {
      display: flex;
      align-items: center;
      gap: 6px;
      margin-top: 2px;
      font-size: 12.5px;
      color: ${({ theme }) => theme.text_secondary};
      &::before {
        content: '';
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: #34d399;
        box-shadow: 0 0 8px #34d399;
      }
    }
  }
`

const HeadAvatar = styled.div`
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  flex-shrink: 0;
  border-radius: 50%;
  background: ${({ theme }) => theme.bgLight};
  border: 1px solid ${({ theme }) => theme.primary + '55'};
`

const pop = keyframes`
  0% { opacity: 0; transform: translateY(6px) scale(0.9); }
  100% { opacity: 1; transform: translateY(0) scale(1); }
`

const Hello = styled.div`
  position: fixed;
  right: 22px;
  bottom: 86px;
  z-index: 150;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px 10px 14px;
  border-radius: 16px 16px 4px 16px;
  font-size: 13.5px;
  font-weight: 500;
  color: ${({ theme }) => theme.text_primary};
  background: rgba(22, 22, 36, 0.95);
  border: 1px solid ${({ theme }) => theme.borderStrong};
  box-shadow: 0 16px 40px -16px rgba(0, 0, 0, 0.8);
  animation: ${pop} 0.35s ease-out both;
  cursor: pointer;
  button {
    display: grid;
    place-items: center;
    width: 22px;
    height: 22px;
    border: none;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.08);
    color: ${({ theme }) => theme.text_secondary};
    cursor: pointer;
    font-size: 13px;
  }
  @media (max-width: 520px) {
    right: 14px;
    bottom: 76px;
  }
`

const IconBtn = styled.button`
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  border: 1px solid ${({ theme }) => theme.border};
  background: rgba(255, 255, 255, 0.04);
  color: ${({ theme }) => theme.text_secondary};
  font-size: 17px;
  cursor: pointer;
  &:hover {
    color: ${({ theme }) => theme.text_primary};
    border-color: ${({ theme }) => theme.borderStrong};
  }
`

const Messages = styled.div`
  flex: 1;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 18px 16px 8px;
  display: flex;
  flex-direction: column;
  gap: 12px;
`

const Bubble = styled(motion.div)`
  max-width: 86%;
  padding: 11px 14px;
  border-radius: 18px;
  font-size: 14.5px;
  line-height: 1.6;
  word-break: break-word;
  ${({ $user, theme }) =>
    $user
      ? `
    align-self: flex-end;
    color: var(--on-accent);
    background: ${theme.gradient};
    border-bottom-right-radius: 6px;
  `
      : `
    align-self: flex-start;
    color: ${theme.text_primary};
    background: rgba(255, 255, 255, 0.06);
    border: 1px solid ${theme.border};
    border-bottom-left-radius: 6px;
  `}
  strong {
    font-weight: 600;
    color: ${({ $user, theme }) => ($user ? 'var(--on-accent)' : theme.primary)};
  }
  a {
    color: inherit;
    text-decoration: underline;
    text-underline-offset: 2px;
  }
  ul {
    margin: 4px 0;
    padding-left: 18px;
  }
  p + p,
  p + ul,
  ul + p {
    margin-top: 6px;
  }
`

const Typing = styled(Bubble)`
  display: flex;
  gap: 5px;
  padding: 14px 16px;
  span {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: ${({ theme }) => theme.text_secondary};
    animation: ${blink} 1.2s infinite;
  }
  span:nth-child(2) {
    animation-delay: 0.15s;
  }
  span:nth-child(3) {
    animation-delay: 0.3s;
  }
`

const Suggestions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 4px 16px 12px;
  button {
    padding: 8px 12px;
    border-radius: 999px;
    font-family: inherit;
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
    color: ${({ theme }) => theme.primary};
    background: ${({ theme }) => theme.primary + '12'};
    border: 1px solid ${({ theme }) => theme.primary + '33'};
    transition: background 0.2s ease;
    &:hover {
      background: ${({ theme }) => theme.primary + '22'};
    }
  }
  /* the job-match entry point stands out from the plain questions */
  .job {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-weight: 600;
    color: ${({ theme }) => theme.onAccent};
    background: ${({ theme }) => theme.fill};
    border-color: ${({ theme }) => theme.fill};
    &:hover {
      background: ${({ theme }) => theme.primary};
    }
  }
`

const Composer = styled.form`
  display: flex;
  align-items: flex-end;
  gap: 10px;
  padding: ${({ $job }) => ($job ? '0 14px 14px' : '12px 14px 14px')};
  border-top: ${({ $job, theme }) => ($job ? '0' : `1px solid ${theme.border}`)};
  textarea {
    flex: 1;
    resize: none;
    max-height: 120px;
    padding: 12px 14px;
    border-radius: 16px;
    font-family: inherit;
    font-size: 16px;
    line-height: 1.4;
    color: ${({ theme }) => theme.text_primary};
    background: rgba(255, 255, 255, 0.04);
    border: 1px solid ${({ theme }) => theme.borderStrong};
    outline: none;
    &:focus {
      border-color: ${({ theme }) => theme.primary};
    }
    &::placeholder {
      color: ${({ theme }) => theme.text_secondary};
    }
  }
  button {
    display: grid;
    place-items: center;
    flex-shrink: 0;
    width: 46px;
    height: 46px;
    border: none;
    border-radius: 14px;
    cursor: pointer;
    font-size: 18px;
    color: var(--on-accent);
    background: ${({ theme }) => theme.gradient};
    &:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }
  }
`

const Footnote = styled.p`
  padding: 0 16px 12px;
  font-size: 11.5px;
  text-align: center;
  color: ${({ theme }) => theme.text_secondary};
  opacity: 0.8;
`

const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: -4px 0 2px;
  button,
  a {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 7px 12px;
    border-radius: 999px;
    font-family: inherit;
    font-size: 13px;
    font-weight: 600;
    text-decoration: none;
    cursor: pointer;
    color: ${({ theme }) => theme.text_primary};
    background: rgba(255, 255, 255, 0.06);
    border: 1px solid ${({ theme }) => theme.borderStrong};
    transition: background 0.2s ease, border-color 0.2s ease, color 0.2s ease;
    svg {
      font-size: 14px;
      color: ${({ theme }) => theme.primary};
    }
    &:hover {
      border-color: ${({ theme }) => theme.primary};
    }
  }
  .primary {
    color: ${({ theme }) => theme.onAccent};
    background: ${({ theme }) => theme.fill};
    border-color: ${({ theme }) => theme.fill};
    svg {
      color: inherit;
    }
    &:hover {
      background: ${({ theme }) => theme.primary};
    }
  }
`

const MatchScore = styled.div`
  --tone: ${({ $score }) => ($score >= 70 ? '#34d399' : $score >= 50 ? '#F5C451' : '#94A3B8')};
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: -4px 0 2px;
  padding: 12px 14px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid ${({ theme }) => theme.border};
  .row {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 10px;
  }
  .label {
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: ${({ theme }) => theme.text_secondary};
  }
  .value {
    font-size: 22px;
    font-weight: 700;
    color: var(--tone);
    font-variant-numeric: tabular-nums;
  }
  .value small {
    margin-left: 6px;
    font-size: 12.5px;
    font-weight: 600;
  }
  .track {
    height: 6px;
    border-radius: 999px;
    overflow: hidden;
    background: rgba(255, 255, 255, 0.08);
  }
  .fill {
    height: 100%;
    border-radius: inherit;
    background: var(--tone);
  }
`

const matchLabel = (n) => (n >= 70 ? 'Strong match' : n >= 50 ? 'Good match' : 'Partial match')

const CopyBtn = styled.button`
  align-self: flex-start;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin: -6px 0 0 2px;
  padding: 4px 8px;
  border: 0;
  border-radius: 8px;
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  color: ${({ theme, $done }) => ($done ? '#34d399' : theme.text_secondary)};
  background: transparent;
  transition: background 0.2s ease, color 0.2s ease;
  svg {
    font-size: 14px;
  }
  &:hover {
    color: ${({ theme, $done }) => ($done ? '#34d399' : theme.text_primary)};
    background: rgba(255, 255, 255, 0.06);
  }
`

const Followups = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  margin-top: 2px;
  span {
    font-size: 11.5px;
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: ${({ theme }) => theme.text_secondary};
  }
  button {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 7px 12px;
    border-radius: 12px;
    font-family: inherit;
    font-size: 13px;
    text-align: left;
    cursor: pointer;
    color: ${({ theme }) => theme.primary};
    background: ${({ theme }) => theme.primary + '12'};
    border: 1px solid ${({ theme }) => theme.primary + '33'};
    transition: background 0.2s ease;
    &:hover {
      background: ${({ theme }) => theme.primary + '22'};
    }
  }
`

const JobBar = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 14px;
  padding: 8px 10px 8px 12px;
  border-radius: 12px 12px 0 0;
  font-size: 12.5px;
  font-weight: 600;
  color: ${({ theme }) => theme.primary};
  background: ${({ theme }) => theme.primary + '14'};
  border: 1px solid ${({ theme }) => theme.primary + '33'};
  border-bottom: 0;
  svg {
    flex-shrink: 0;
    font-size: 15px;
  }
  .count {
    margin-left: auto;
    font-weight: 500;
    color: ${({ theme }) => theme.text_secondary};
    font-variant-numeric: tabular-nums;
  }
  button {
    display: grid;
    place-items: center;
    width: 22px;
    height: 22px;
    border: 0;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.08);
    color: ${({ theme }) => theme.text_secondary};
    cursor: pointer;
  }
`

const Caret = styled.span`
  display: inline-block;
  width: 7px;
  height: 14px;
  margin-left: 2px;
  vertical-align: -2px;
  border-radius: 2px;
  background: ${({ theme }) => theme.primary};
  animation: ${keyframes`50% { opacity: 0; }`} 0.9s steps(1) infinite;
`

/* ---------- tiny formatter: **bold**, bullets, links, emails ---------- */

const inline = (text, key) =>
  text.split(/(\[[^\]]+\]\(https?:\/\/[^)\s]+\)|\*\*[^*]+\*\*|[\w.+-]+@[\w-]+\.[\w.]+|https?:\/\/[^\s)]+|(?:linkedin|github)\.com\/[^\s),]+)/g).map((part, i) => {
    if (!part) return null
    const md = part.match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/)
    if (md)
      return (
        <a key={`${key}-${i}`} href={md[2]} target="_blank" rel="noopener noreferrer">
          {md[1]}
        </a>
      )
    if (part.startsWith('**')) return <strong key={`${key}-${i}`}>{part.slice(2, -2)}</strong>
    if (/^[\w.+-]+@[\w-]+\.[\w.]+$/.test(part)) return <a key={`${key}-${i}`} href={`mailto:${part}`}>{part}</a>
    if (/^(https?:\/\/|linkedin\.com|github\.com)/.test(part)) {
      const href = part.startsWith('http') ? part : `https://${part}`
      return (
        <a key={`${key}-${i}`} href={href} target="_blank" rel="noopener noreferrer">
          {part}
        </a>
      )
    }
    return <React.Fragment key={`${key}-${i}`}>{part}</React.Fragment>
  })

const Formatted = ({ text }) => {
  const blocks = []
  let list = null
  text.split('\n').forEach((raw, i) => {
    const line = raw.trim()
    if (/^[-*•]\s+/.test(line)) {
      list = list || []
      list.push(<li key={i}>{inline(line.replace(/^[-*•]\s+/, ''), i)}</li>)
      return
    }
    if (list) {
      blocks.push(<ul key={`ul-${i}`}>{list}</ul>)
      list = null
    }
    if (line) blocks.push(<p key={i}>{inline(line, i)}</p>)
  })
  if (list) blocks.push(<ul key="ul-end">{list}</ul>)
  return blocks
}

/* ---------- component ---------- */

const Assistant = () => (ASSISTANT_ENABLED ? <AssistantWidget /> : null)

const AssistantWidget = () => {
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState([GREETING])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [jobMode, setJobMode] = useState(false)
  const [hello, setHello] = useState(false)
  const listRef = useRef(null)
  const inputRef = useRef(null)
  const pendingQuestion = useRef(null)

  const updateLast = (patch) =>
    setMessages((all) => {
      const copy = [...all]
      const last = copy[copy.length - 1]
      copy[copy.length - 1] = { ...last, ...(typeof patch === 'function' ? patch(last) : patch) }
      return copy
    })

  const send = async (text, options = {}) => {
    const job = options.job ?? jobMode
    const question = (text ?? input).trim()
    if (!question || loading) return
    const userMessage = job
      ? { role: 'user', content: question, label: `Job description pasted (${question.length.toLocaleString()} characters)` }
      : { role: 'user', content: question }
    const history = [...messages, userMessage]
    setMessages([...history, { role: 'assistant', content: '', streaming: true }])
    setInput('')
    setJobMode(false)
    setLoading(true)
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: job ? 'job' : 'chat',
          messages: history.filter((m) => m !== GREETING && !m.error).map(({ role, content }) => ({ role, content })),
        }),
      })
      const type = res.headers.get('content-type') || ''
      if (!res.ok || !type.includes('ndjson') || !res.body) {
        const data = await res.json().catch(() => ({}))
        updateLast({ content: data.error || 'Something went wrong. Please try again.', error: true, streaming: false })
        return
      }
      // Read the answer as it streams in, one JSON event per line.
      const reader = res.body.getReader()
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
          if (!line) continue
          let event
          try {
            event = JSON.parse(line)
          } catch {
            continue
          }
          if (event.type === 'token') updateLast((m) => ({ content: m.content + event.text }))
          else if (event.type === 'done') updateLast({ meta: event.meta, streaming: false })
          else if (event.type === 'error') updateLast({ content: event.error, error: true, streaming: false })
        }
      }
      updateLast((m) => ({ streaming: false, content: m.content.trim() || 'Something went wrong. Please try again.' }))
    } catch {
      updateLast({ content: `I can't connect right now. You can email Mrinal at ${Bio.email}.`, error: true, streaming: false })
    } finally {
      setLoading(false)
    }
  }

  // On small screens the chat covers the page, so close it before taking the visitor somewhere.
  const leaveChatIfFullScreen = () => {
    if (window.matchMedia('(max-width: 520px)').matches) setOpen(false)
  }
  const goTo = (id) => {
    leaveChatIfFullScreen()
    setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }), 120)
  }
  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(Bio.email)
      toast.success('Email copied to clipboard')
    } catch {
      window.location.href = `mailto:${Bio.email}`
    }
  }
  // "Send this question to Mrinal": fill the contact form with what the visitor asked.
  const handOff = (question) => {
    prefillContact(
      'A question from your portfolio chat',
      `Hi Mrinal, I asked Mira this but she didn't have the answer:\n\n"${question}"\n\n`
    )
    setOpen(false)
    setTimeout(() => document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' }), 150)
  }

  const renderAction = (action, question) => {
    if (action === 'email')
      return [
        <a key="mail" className="primary" href={`mailto:${Bio.email}`}>
          <HiEnvelope /> Email Mrinal
        </a>,
        <button key="copy" type="button" onClick={copyEmail}>
          <HiClipboardDocument /> Copy email
        </button>,
      ]
    if (action === 'resume')
      return (
        <a key="resume" href={Bio.resume} target="_blank" rel="noopener noreferrer">
          <HiDocumentText /> View resume
        </a>
      )
    if (action === 'linkedin')
      return (
        <a key="linkedin" href={Bio.linkedin} target="_blank" rel="noopener noreferrer">
          <FaLinkedinIn /> LinkedIn
        </a>
      )
    if (action === 'handoff')
      return (
        <button key="handoff" type="button" className="primary" onClick={() => handOff(question)}>
          <HiChatBubbleLeftEllipsis /> Send this question to Mrinal
        </button>
      )
    const [kind, target] = action.split(':')
    if (kind === 'section' && SECTIONS[target])
      return (
        <button key={action} type="button" onClick={() => goTo(target)}>
          <HiArrowRight /> Go to {SECTIONS[target]}
        </button>
      )
    if (kind === 'project' && PROJECTS[target])
      return (
        <button
          key={action}
          type="button"
          onClick={() => {
            leaveChatIfFullScreen()
            openProject(PROJECTS[target])
          }}
        >
          <HiArrowRight /> Open {PROJECTS[target]}
        </button>
      )
    return null
  }

  const [copied, setCopied] = useState(null)
  const copyMessage = async (text, index) => {
    const plain = text.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '$1 ($2)')
    try {
      await navigator.clipboard.writeText(plain)
    } catch {
      // Older browsers: fall back to a hidden textarea.
      const area = document.createElement('textarea')
      area.value = plain
      document.body.appendChild(area)
      area.select()
      document.execCommand('copy')
      area.remove()
    }
    setCopied(index)
    setTimeout(() => setCopied((c) => (c === index ? null : c)), 2000)
  }

  const startJobMode = () => {
    setJobMode(true)
    setInput('')
    setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 50)
  }

  // Say hi once per visit, a few seconds after load.
  useEffect(() => {
    let seen = false
    try {
      seen = sessionStorage.getItem('robot-hello') === '1'
    } catch {}
    if (seen) return
    const show = setTimeout(() => setHello(true), 3500)
    const hide = setTimeout(() => setHello(false), 13500)
    return () => {
      clearTimeout(show)
      clearTimeout(hide)
    }
  }, [])
  const dismissHello = () => {
    setHello(false)
    try {
      sessionStorage.setItem('robot-hello', '1')
    } catch {}
  }

  // Open from anywhere (command palette, buttons), optionally with a question to ask straight away.
  useEffect(() => {
    const onOpen = (e) => {
      setOpen(true)
      if (e.detail?.question) pendingQuestion.current = e.detail.question
    }
    window.addEventListener(OPEN_ASSISTANT_EVENT, onOpen)
    return () => window.removeEventListener(OPEN_ASSISTANT_EVENT, onOpen)
  }, [])

  useEffect(() => {
    if (open && pendingQuestion.current) {
      const q = pendingQuestion.current
      pendingQuestion.current = null
      send(q)
    }
    // Auto-focus only with a real keyboard: on phones it pops the on-screen keyboard and shifts the page.
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches
    if (open && finePointer) setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 250)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, loading])

  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const showSuggestions = messages.length === 1 && !loading && !jobMode
  const last = messages[messages.length - 1]
  const thinking = loading && last?.streaming && !last.content

  return (
    <>
      {hello && !open && (
        <Hello
          role="status"
          onClick={() => {
            dismissHello()
            setOpen(true)
          }}
        >
          <Mira size={22} track={false} />
          Hi! I'm Mira. Ask me about Mrinal
          <button
            type="button"
            aria-label="Dismiss"
            onClick={(e) => {
              e.stopPropagation()
              dismissHello()
            }}
          >
            ×
          </button>
        </Hello>
      )}
      <AnimatePresence>
        {!open && (
          <Launcher
            key="launcher"
            onClick={() => {
              dismissHello()
              setOpen(true)
            }}
            aria-label="Ask Mira, Mrinal's AI assistant"
            initial={{ opacity: 0, scale: 0.6, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.6 }}
            transition={{ type: 'spring', stiffness: 260, damping: 20, delay: 0.6 }}
            whileHover={{ y: -3 }}
            whileTap={{ scale: 0.95 }}
          >
            <span className="bot">
              <Mira size={32} />
            </span>
            <span className="label">Ask Mira</span>
          </Launcher>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {open && (
          <Panel
            key="panel"
            role="dialog"
            aria-label="Ask Mira, Mrinal's AI"
            initial={{ opacity: 0, y: 30, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.97, transition: { duration: 0.18 } }}
            transition={{ type: 'spring', stiffness: 300, damping: 28 }}
            style={{ transformOrigin: 'bottom right' }}
          >
            <Header>
              <HeadAvatar>
                <Mira size={34} thinking={thinking} />
              </HeadAvatar>
              <div className="who">
                <strong>
                  Mira <HiSparkles />
                </strong>
                <span>{thinking ? 'Thinking…' : "Mrinal's AI · answers from his resume"}</span>
              </div>
              <IconBtn onClick={startJobMode} aria-label="Match a job description" title="Match a job description">
                <HiBriefcase />
              </IconBtn>
              <IconBtn
                onClick={() => {
                  setMessages([GREETING])
                  setJobMode(false)
                }}
                aria-label="Start a new chat"
                title="New chat"
              >
                <HiArrowPath />
              </IconBtn>
              <IconBtn onClick={() => setOpen(false)} aria-label="Close chat">
                <HiXMark />
              </IconBtn>
            </Header>

            <Messages ref={listRef} aria-live="polite">
              {messages.map((m, i) => {
                if (m.role === 'assistant' && m.streaming && !m.content) return null
                const isLast = i === messages.length - 1
                const question = messages[i - 1]?.role === 'user' ? messages[i - 1].content : ''
                const actions = (m.meta?.actions || []).flatMap((a) => renderAction(a, question)).filter(Boolean)
                return (
                  <React.Fragment key={i}>
                    <Bubble
                      $user={m.role === 'user'}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.25 }}
                    >
                      {m.label ? (
                        <p>
                          <HiClipboardDocumentCheck style={{ verticalAlign: '-2px', marginRight: 6 }} />
                          {m.label}
                        </p>
                      ) : (
                        <Formatted text={m.content} />
                      )}
                      {m.streaming && <Caret aria-hidden />}
                    </Bubble>
                    {!m.streaming && typeof m.meta?.match === 'number' && (
                      <MatchScore
                        $score={m.meta.match}
                        role="img"
                        aria-label={`Profile match ${m.meta.match} percent, ${matchLabel(m.meta.match)}`}
                      >
                        <div className="row">
                          <span className="label">Profile match</span>
                          <span className="value">
                            {m.meta.match}%<small>{matchLabel(m.meta.match)}</small>
                          </span>
                        </div>
                        <div className="track">
                          <motion.div
                            className="fill"
                            initial={{ width: 0 }}
                            animate={{ width: `${m.meta.match}%` }}
                            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                          />
                        </div>
                      </MatchScore>
                    )}
                    {m.role === 'assistant' && !m.streaming && !m.error && m !== GREETING && (
                      <CopyBtn
                        type="button"
                        $done={copied === i}
                        onClick={() =>
                          copyMessage(
                            typeof m.meta?.match === 'number'
                              ? `${m.content}\n\nProfile match: ${m.meta.match}% (${matchLabel(m.meta.match)})`
                              : m.content,
                            i
                          )
                        }
                        aria-label={copied === i ? 'Copied' : 'Copy this answer'}
                      >
                        {copied === i ? <HiCheck /> : <HiClipboardDocument />}
                        {copied === i ? 'Copied' : 'Copy'}
                      </CopyBtn>
                    )}
                    {!m.streaming && actions.length > 0 && <Actions>{actions}</Actions>}
                    {isLast && !loading && m.meta?.followups?.length > 0 && (
                      <Followups>
                        <span>Ask next</span>
                        {m.meta.followups.map((q) => (
                          <button key={q} type="button" onClick={() => send(q, { job: false })}>
                            {q}
                          </button>
                        ))}
                      </Followups>
                    )}
                  </React.Fragment>
                )
              })}
              {thinking && (
                <Typing aria-label="Mira is thinking">
                  <span />
                  <span />
                  <span />
                </Typing>
              )}
            </Messages>

            {showSuggestions && (
              <Suggestions>
                <button type="button" className="job" onClick={startJobMode}>
                  <HiClipboardDocumentCheck /> Match my job description
                </button>
                {SUGGESTIONS.map((s) => (
                  <button key={s} type="button" onClick={() => send(s, { job: false })}>
                    {s}
                  </button>
                ))}
              </Suggestions>
            )}

            {jobMode && (
              <JobBar>
                <HiClipboardDocumentCheck /> Paste a job description and Mira will match it to Mrinal's experience
                <span className="count">
                  {input.length.toLocaleString()} / {JOB_LIMIT.toLocaleString()}
                </span>
                <button type="button" aria-label="Cancel job match" onClick={() => setJobMode(false)}>
                  <HiXMark />
                </button>
              </JobBar>
            )}
            <Composer
              $job={jobMode}
              onSubmit={(e) => {
                e.preventDefault()
                send()
              }}
            >
              <textarea
                ref={inputRef}
                rows={jobMode ? 6 : 1}
                value={input}
                maxLength={jobMode ? JOB_LIMIT : 600}
                placeholder={jobMode ? 'Paste the job description here…' : 'Ask about Mrinal...'}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !jobMode) {
                    e.preventDefault()
                    send()
                  }
                }}
              />
              <button type="submit" disabled={!input.trim() || loading} aria-label={jobMode ? 'Match job description' : 'Send'}>
                <HiPaperAirplane />
              </button>
            </Composer>
            <Footnote>
              AI can make mistakes. Questions are logged anonymously to improve answers. For anything important, email{' '}
              {Bio.email}.
            </Footnote>
          </Panel>
        )}
      </AnimatePresence>
    </>
  )
}

export default Assistant
