import React from 'react'
import styled from 'styled-components'
import { motion } from 'framer-motion'
import { process, processIntro } from '../../data/constants'
import { Section, Container, SectionHeader } from '../ui'

// "How I work": the phases of a typical client onboarding, left to right on desktop and
// top to bottom on smaller screens.

const Phases = styled.ol`
  position: relative;
  width: 100%;
  display: grid;
  grid-template-columns: repeat(${process.length}, minmax(0, 1fr));
  gap: 14px;
  list-style: none;
  /* the line that joins the phases */
  &::before {
    content: '';
    position: absolute;
    top: 19px;
    left: 20px;
    right: 20px;
    height: 1px;
    background: ${({ theme }) => theme.borderStrong};
  }
  @media (max-width: 1100px) {
    grid-template-columns: minmax(0, 1fr);
    gap: 18px;
    &::before {
      top: 20px;
      bottom: 20px;
      left: 19px;
      right: auto;
      width: 1px;
      height: auto;
    }
  }
`

const Phase = styled(motion.li)`
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 10px;
  .n {
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    border-radius: 50%;
    font-size: 14px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    color: ${({ theme }) => theme.primary};
    background: ${({ theme }) => theme.bg};
    border: 1px solid ${({ theme }) => theme.primary};
  }
  &:last-child .n {
    color: ${({ theme }) => theme.onAccent};
    background: ${({ theme }) => theme.fill};
    border-color: ${({ theme }) => theme.fill};
  }
  .time {
    margin-top: 4px;
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: ${({ theme }) => theme.primary};
  }
  h3 {
    font-size: 17px;
    font-weight: 600;
    line-height: 1.3;
    color: ${({ theme }) => theme.text_primary};
  }
  p {
    font-size: 14px;
    line-height: 1.6;
    color: ${({ theme }) => theme.text_secondary};
  }
  @media (max-width: 1100px) {
    display: grid;
    grid-template-columns: 40px minmax(0, 1fr);
    column-gap: 18px;
    row-gap: 6px;
    .n {
      grid-row: span 3;
    }
    .time {
      margin-top: 0;
    }
    p {
      max-width: 60ch;
    }
  }
`

const Process = () => (
  <Section id="process">
    <Container>
      <SectionHeader eyebrow="Process" title="How I" highlight="work" desc={processIntro} />
      <Phases>
        {process.map((p, i) => (
          <Phase
            key={p.title}
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.5, delay: i * 0.06, ease: [0.22, 1, 0.36, 1] }}
          >
            <span className="n" aria-hidden>
              {String(i + 1).padStart(2, '0')}
            </span>
            <span className="time">{p.time}</span>
            <h3>{p.title}</h3>
            <p>{p.text}</p>
          </Phase>
        ))}
      </Phases>
    </Container>
  </Section>
)

export default Process
