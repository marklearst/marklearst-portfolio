'use client'

import { useId, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import type { ProjectRevealPair } from '@/data/project-reveals'
import { clampPercent, peelFromGuide, peelFromRange, rangeFromPeel } from './seam'
import { revealButtonLabel, revealCaption, revealControlName, revealValueText } from './project-reveal-copy'
import styles from './ProjectReveal.module.css'

const SEAM_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'])

export default function ProjectReveal({
  pair,
  children,
}: {
  pair: ProjectRevealPair
  children: ReactNode
}) {
  const captionId = useId()
  const sheet = useRef<HTMLDivElement>(null)
  const grip = useRef<HTMLSpanElement>(null)
  const [peel, setPeel] = useState(pair.rest)
  const [mode, setMode] = useState<'rest' | 'drag' | 'switch'>('rest')

  function takeGuide() {
    if (mode === 'switch' && grip.current && sheet.current) {
      setPeel(peelFromGuide(sheet.current.getBoundingClientRect(), grip.current.getBoundingClientRect()))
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
      >
        {children}
        <div ref={sheet} className={styles.overlay} data-inspector-ui=''>
          <div className={styles.behind} aria-hidden='true'>
            {/* Same box as the front plate so the two Storybook shots meet at the seam. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={pair.behindSrc}
              alt=''
              width={1280}
              height={720}
              loading='lazy'
              decoding='async'
            />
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
              aria-label={revealControlName(pair)}
              aria-describedby={captionId}
              aria-valuetext={revealValueText(pair, peel)}
              data-seam-control=''
              data-inspector-ui=''
              onFocus={takeGuide}
              onPointerDown={takeGuide}
              onKeyDown={stopTabKeys}
              onChange={event => {
                setMode('drag')
                setPeel(clampPercent(peelFromRange(event.currentTarget.valueAsNumber)))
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
            setMode('switch')
            setPeel(peel > 0 ? 0 : 100)
          }}
        >
          <span className={styles.splitIcon} aria-hidden='true' />
          {revealButtonLabel(pair, peel)}
        </button>
        <figcaption className={styles.caption} id={captionId}>{revealCaption(pair)}</figcaption>
      </div>
    </div>
  )
}
