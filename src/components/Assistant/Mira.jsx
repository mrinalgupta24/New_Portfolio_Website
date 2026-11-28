import React, { useEffect, useRef, useState } from 'react'
import styled, { css, keyframes } from 'styled-components'

/*
  Mira, the portfolio's AI. A soft amber blob with a sparkle on top: big glossy eyes that follow the
  cursor and blink, blush cheeks, little hands that wave. When she is thinking she looks up, her mouth
  rounds into an "o" and the sparkle spins. Solid colours only, drawn on a 64 x 64 grid.
*/

const bob = keyframes`
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-2px); }
`
const shadow = keyframes`
  0%, 100% { transform: scaleX(1); opacity: 0.35; }
  50% { transform: scaleX(0.82); opacity: 0.22; }
`
const blink = keyframes`
  0%, 93%, 100% { transform: scaleY(1); }
  96% { transform: scaleY(0.12); }
`
const twinkle = keyframes`
  0%, 100% { transform: scale(1) rotate(0deg); }
  50% { transform: scale(0.72) rotate(20deg); }
`
const spin = keyframes`
  to { transform: rotate(360deg); }
`
const wave = keyframes`
  0%, 70%, 100% { transform: rotate(0deg); }
  76% { transform: rotate(-28deg); }
  82% { transform: rotate(10deg); }
  88% { transform: rotate(-22deg); }
  94% { transform: rotate(6deg); }
`

const Svg = styled.svg`
  display: block;
  overflow: visible;
  .body {
    animation: ${bob} 3.2s ease-in-out infinite;
  }
  .shadow {
    transform-box: fill-box;
    transform-origin: center;
    animation: ${shadow} 3.2s ease-in-out infinite;
  }
  .eye {
    transform-box: fill-box;
    transform-origin: center;
    animation: ${blink} 4.6s infinite;
  }
  .eye.right {
    animation-delay: 0.04s;
  }
  .pupils {
    transition: transform 0.18s ease-out;
  }
  .spark {
    transform-box: fill-box;
    transform-origin: center;
    animation: ${({ $thinking }) =>
      $thinking
        ? css`${spin} 0.9s linear infinite`
        : css`${twinkle} 2.4s ease-in-out infinite`};
  }
  .hand.right {
    transform-box: fill-box;
    transform-origin: 20% 80%;
    animation: ${wave} 5s ease-in-out infinite;
  }
  @media (prefers-reduced-motion: reduce) {
    .body,
    .shadow,
    .eye,
    .spark,
    .hand.right {
      animation: none;
    }
  }
`

const BODY = '#F5C451'
const SHADE = '#E8B04B'
const INK = '#0b0f17'

// Eyes drift toward the pointer, a couple of units at most, so she seems to watch the visitor.
const useLook = (ref, enabled) => {
  const [look, setLook] = useState({ x: 0, y: 0 })
  useEffect(() => {
    if (!enabled) return
    if (window.matchMedia('(prefers-reduced-motion: reduce), (hover: none)').matches) return
    let frame = 0
    const onMove = (e) => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const r = ref.current?.getBoundingClientRect()
        if (!r) return
        const dx = e.clientX - (r.left + r.width / 2)
        const dy = e.clientY - (r.top + r.height / 2)
        const dist = Math.hypot(dx, dy) || 1
        const pull = Math.min(1, dist / 260)
        setLook({ x: (dx / dist) * 2.2 * pull, y: (dy / dist) * 1.8 * pull })
      })
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', onMove)
    }
  }, [ref, enabled])
  return look
}

const Mira = ({ size = 40, thinking = false, track = true, title }) => {
  const ref = useRef(null)
  const look = useLook(ref, track && !thinking)
  // Thinking: eyes drift up and to the side, as if working something out.
  const eyes = thinking ? { x: 1.4, y: -1.8 } : look

  return (
    <Svg
      ref={ref}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      $thinking={thinking}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
    >
      {title && <title>{title}</title>}
      <ellipse className="shadow" cx="32" cy="60" rx="15" ry="2.6" fill="#000" />
      <g className="body">
        {/* sparkle on a little stem */}
        <path d="M32 14 C32 10 33.5 8 35.5 7" stroke={SHADE} strokeWidth="2.2" strokeLinecap="round" fill="none" />
        <path
          className="spark"
          d="M37 1.5 C37.6 4.4 38.6 5.4 41.5 6 C38.6 6.6 37.6 7.6 37 10.5 C36.4 7.6 35.4 6.6 32.5 6 C35.4 5.4 36.4 4.4 37 1.5 Z"
          fill="#fff"
        />
        {/* hands */}
        <ellipse className="hand left" cx="8.5" cy="40" rx="3.4" ry="4.4" fill={SHADE} />
        <ellipse className="hand right" cx="55.5" cy="40" rx="3.4" ry="4.4" fill={SHADE} />
        {/* body: a soft blob, slightly wider at the bottom */}
        <path d="M32 13 C47 13 56 23 56 36 C56 49 46 56 32 56 C18 56 8 49 8 36 C8 23 17 13 32 13 Z" fill={BODY} />
        {/* shine */}
        <ellipse cx="20.5" cy="22" rx="5" ry="3" fill="#fff" opacity="0.35" transform="rotate(-28 20.5 22)" />
        {/* cheeks */}
        <ellipse cx="17.5" cy="41" rx="4" ry="2.3" fill="#ff8fa3" opacity="0.6" />
        <ellipse cx="46.5" cy="41" rx="4" ry="2.3" fill="#ff8fa3" opacity="0.6" />
        {/* eyes */}
        <g className="pupils" style={{ transform: `translate(${eyes.x}px, ${eyes.y}px)` }}>
          <g className="eye left">
            <ellipse cx="24" cy="34" rx="3.9" ry="4.9" fill={INK} />
            <circle cx="25.4" cy="32.2" r="1.5" fill="#fff" />
            <circle cx="22.9" cy="36.1" r="0.7" fill="#fff" />
          </g>
          <g className="eye right">
            <ellipse cx="40" cy="34" rx="3.9" ry="4.9" fill={INK} />
            <circle cx="41.4" cy="32.2" r="1.5" fill="#fff" />
            <circle cx="38.9" cy="36.1" r="0.7" fill="#fff" />
          </g>
        </g>
        {/* mouth: a small smile, or an "o" while thinking */}
        {thinking ? (
          <ellipse cx="32" cy="43.2" rx="1.7" ry="2" fill={INK} />
        ) : (
          <path d="M28.6 41.6 Q32 45 35.4 41.6" stroke={INK} strokeWidth="1.9" strokeLinecap="round" fill="none" />
        )}
      </g>
    </Svg>
  )
}

export default Mira
