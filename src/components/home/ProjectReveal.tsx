'use client'

import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import type { ProjectRevealPair } from '@/data/project-reveals'
import { clampPercent, peelFromGuide, peelFromRange, rangeFromPeel } from './seam'
import { REVEAL_BLUEPRINT_TEXT, REVEAL_CAPTION, REVEAL_CONTROL_NAME, revealButtonLabel, revealValueText } from './project-reveal-copy'
import SkydioOrbitBlueprint from './SkydioOrbitBlueprint'
import styles from './ProjectReveal.module.css'

const SEAM_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'])

export default function ProjectReveal({
  pair,
  children,
  onPeelChange,
}: {
  pair: ProjectRevealPair
  children: ReactNode
  /** Reports the seam position, as the percent of the widget still showing, whenever it changes. */
  onPeelChange?: (peel: number) => void
}) {
  const captionId = useId()
  const sheet = useRef<HTMLDivElement>(null)
  const grip = useRef<HTMLSpanElement>(null)
  const [peel, setPeel] = useState(pair.rest)
  const [mode, setMode] = useState<'rest' | 'drag' | 'switch'>('rest')
  const [covered, setCovered] = useState(pair.rest <= 0)

  useEffect(() => {
    onPeelChange?.(peel)
  }, [peel, onPeelChange])

  function motionIsInstant() {
    return document.documentElement.dataset.motion === 'reduced'
      || window.matchMedia('(prefers-reduced-motion: reduce)').matches
  }

  function takeGuide() {
    if (mode === 'switch' && grip.current && sheet.current) {
      const next = peelFromGuide(sheet.current.getBoundingClientRect(), grip.current.getBoundingClientRect())
      setCovered(next <= 0)
      setPeel(next)
    }
    setMode('drag')
  }

  function stopTabKeys(event: KeyboardEvent<HTMLInputElement>) {
    if (SEAM_KEYS.has(event.key)) event.stopPropagation()
  }

  return (
    <div className={styles.reveal}>
      <div
        className={styles.stage}
        style={{ '--reveal': `${peel}%` } as CSSProperties}
        data-mode={mode}
        onTransitionEnd={() => setCovered(peel <= 0)}
      >
        {children}
        <div ref={sheet} className={styles.overlay} data-inspector-ui=''>
          <div className={styles.behind} data-covered={peel <= 0 && (covered || mode !== 'switch') ? '' : undefined} aria-hidden='true'>
            <SkydioOrbitBlueprint />
          </div>
          <div className={styles.seam} aria-hidden='true'>
            <span ref={grip} className={styles.grip}>
              <svg width='12' height='16' viewBox='0 0 12 16' fill='none' stroke='currentColor' strokeWidth='1.5' strokeLinecap='round' strokeLinejoin='round'>
                <path d='M4.5 4 1.5 8l3 4M7.5 4l3 4-3 4' />
              </svg>
            </span>
          </div>
          <div className={styles.sliderTarget}>
            <input
              type='range'
              className={styles.scan}
              min='0'
              max='100'
              dir='rtl'
              value={rangeFromPeel(peel)}
              aria-label={REVEAL_CONTROL_NAME}
              aria-describedby={captionId}
              aria-valuetext={revealValueText(peel)}
              data-seam-control=''
              data-inspector-ui=''
              onFocus={takeGuide}
              onPointerDown={takeGuide}
              onKeyDown={stopTabKeys}
              onChange={event => {
                setMode('drag')
                const next = clampPercent(peelFromRange(event.currentTarget.valueAsNumber))
                setCovered(next <= 0)
                setPeel(next)
              }}
            />
          </div>
        </div>
      </div>
      <div className={styles.legend}>
        <button
          type='button'
          className={styles.flip}
          data-inspector-ui=''
          aria-describedby={captionId}
          onClick={() => {
            const next = peel > 0 ? 0 : 100
            setMode('switch')
            setCovered(next <= 0 && motionIsInstant())
            setPeel(next)
          }}
        >
          <span className={styles.splitIcon} aria-hidden='true' />
          {revealButtonLabel(peel)}
        </button>
        <figcaption className={styles.caption} id={captionId}>
          {REVEAL_CAPTION}
          <span className='sr-only'> {REVEAL_BLUEPRINT_TEXT}</span>
        </figcaption>
      </div>
    </div>
  )
}
