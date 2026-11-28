import React, { useEffect, useRef, useState } from 'react'
import styled from 'styled-components'
import { motion, useMotionValue, useMotionTemplate, useTransform, animate } from 'framer-motion'
import { Bio } from '../../data/constants'

/*
  The intro screen. It plays the job in miniature: scrambled characters are "extracted,
  transformed and validated" into the name while the ring fills, then the ring opens like an
  iris onto the page. Click, tap or press any key to skip.
*/

const DURATION = 1400 // ms for the ring to fill
const HOLD = 220 // ms to rest on 100% before opening
const STAGES = ['Extracting', 'Transforming', 'Validating', 'Ready']
const GLYPHS = '01<>/{}[]#$%&*+=_'
const R = 92
const C = 2 * Math.PI * R

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

const Overlay = styled(motion.div)`
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: grid;
  place-items: center;
  overflow: hidden;
  cursor: pointer;
  background: var(--bg, #0a0c12);
  /* the same faint grid as the page behind it */
  &::before {
    content: '';
    position: absolute;
    inset: 0;
    background-image:
      linear-gradient(rgba(255, 255, 255, 0.045) 1px, transparent 1px),
      linear-gradient(90deg, rgba(255, 255, 255, 0.045) 1px, transparent 1px);
    background-size: 64px 64px;
    mask-image: radial-gradient(ellipse 70% 60% at 50% 50%, #000 20%, transparent 100%);
    -webkit-mask-image: radial-gradient(ellipse 70% 60% at 50% 50%, #000 20%, transparent 100%);
  }
`

const Stack = styled(motion.div)`
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 30px;
`

const Dial = styled.div`
  position: relative;
  width: min(230px, 56vw);
  aspect-ratio: 1;
  svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    transform: rotate(-90deg);
    overflow: visible;
  }
  .track {
    stroke: rgba(255, 255, 255, 0.08);
  }
  .fill {
    filter: drop-shadow(0 0 14px rgba(var(--fill-rgb), 0.6));
  }
  .count {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    font-family: 'Space Grotesk', sans-serif;
    font-size: clamp(46px, 13vw, 64px);
    font-weight: 700;
    letter-spacing: -0.04em;
    font-variant-numeric: tabular-nums;
    color: #f2f3f4;
  }
  .count small {
    font-size: 0.36em;
    font-weight: 500;
    margin-left: 2px;
    color: #a1a1b5;
  }
`

const Name = styled.div`
  font-family: 'Space Grotesk', sans-serif;
  font-size: clamp(22px, 5.4vw, 34px);
  font-weight: 700;
  letter-spacing: 0.14em;
  white-space: pre;
  color: #f2f3f4;
  .raw {
    color: var(--c1);
    opacity: 0.55;
  }
`

const Stage = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: -14px;
  font-size: 14px;
  font-weight: 500;
  letter-spacing: 0.04em;
  color: #a1a1b5;
  i {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--fill);
  }
`

const Skip = styled.span`
  position: absolute;
  bottom: 26px;
  left: 0;
  right: 0;
  text-align: center;
  font-size: 12.5px;
  color: rgba(161, 161, 181, 0.7);
`

const NAME = Bio.name.toUpperCase()
const scramble = (progress) =>
  [...NAME].map((ch, i) => {
    if (ch === ' ') return { ch, done: true }
    // letters lock in left to right, the last one just before 100%
    const done = progress >= ((i + 1) / NAME.length) * 92
    return { ch: done ? ch : GLYPHS[Math.floor(Math.random() * GLYPHS.length)], done }
  })

const Intro = ({ onReveal }) => {
  const [pct, setPct] = useState(0)
  const [letters, setLetters] = useState(() => scramble(0))
  const [gone, setGone] = useState(false)
  const pctRef = useRef(0)
  const opening = useRef(false)
  const hole = useMotionValue(0)
  const edge = useTransform(hole, (v) => v + 0.4)
  const mask = useMotionTemplate`radial-gradient(circle at 50% 46%, transparent ${hole}vmax, #000 ${edge}vmax)`
  const fade = useTransform(hole, [0, 12], [1, 0])
  const grow = useTransform(hole, [0, 20], [1, 1.9])

  const open = () => {
    if (opening.current) return
    opening.current = true
    pctRef.current = 100
    setPct(100)
    setLetters(scramble(100))
    onReveal?.()
    animate(hole, 110, { duration: 1, ease: [0.7, 0, 0.2, 1], onComplete: () => setGone(true) })
  }

  // fill the ring
  useEffect(() => {
    let frame
    let hold
    const start = performance.now()
    const tick = (now) => {
      if (opening.current) return
      const p = Math.min(1, (now - start) / DURATION)
      pctRef.current = Math.round(ease(p) * 100)
      setPct(pctRef.current)
      if (p < 1) frame = requestAnimationFrame(tick)
      else hold = setTimeout(open, HOLD)
    }
    frame = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(hold)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // reshuffle the letters that have not locked in yet
  useEffect(() => {
    const t = setInterval(() => {
      if (!opening.current) setLetters(scramble(pctRef.current))
    }, 55)
    return () => clearInterval(t)
  }, [])

  // no scrolling behind the intro; any key skips it
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = () => open()
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (gone) document.body.style.overflow = ''
  }, [gone])

  if (gone) return null

  const stage = STAGES[Math.min(3, Math.floor(pct / 34))]

  return (
    <Overlay
      role="status"
      aria-label={`Loading ${Bio.name}'s portfolio`}
      onClick={open}
      style={{ WebkitMaskImage: mask, maskImage: mask }}
    >
      <Stack style={{ opacity: fade, scale: grow }}>
        <Dial>
          <svg viewBox="0 0 200 200" aria-hidden>
            <circle className="track" cx="100" cy="100" r={R} fill="none" strokeWidth="3" />
            <circle
              className="fill"
              cx="100"
              cy="100"
              r={R}
              fill="none"
              style={{ stroke: 'var(--fill)' }}
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray={C}
              strokeDashoffset={C * (1 - pct / 100)}
            />
          </svg>
          <div className="count" aria-hidden>
            <span>
              {pct}
              <small>%</small>
            </span>
          </div>
        </Dial>
        <Name aria-hidden>
          {letters.map((l, i) => (
            <span key={i} className={l.done ? undefined : 'raw'}>
              {l.ch}
            </span>
          ))}
        </Name>
        <Stage aria-hidden>
          <i /> {stage}
        </Stage>
      </Stack>
      <Skip aria-hidden>Click or press any key to skip</Skip>
    </Overlay>
  )
}

export default Intro
