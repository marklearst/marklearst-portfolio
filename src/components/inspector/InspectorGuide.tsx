'use client'

import { useState } from 'react'
import styles from './InspectorTrace.module.css'

const STORAGE_KEY = 'inspect-guide-dismissed'

const STEPS = [
  { label: 'Tokens', body: 'Point or tap any element to trace its live token chain.' },
  { label: 'Blueprint', body: 'Compare the painted hero surface against its blueprint layer.' },
  { label: 'Component API', body: 'Inspect a Button, Segmented, Slider, or ChapterNav for its TypeScript contract.' },
] as const

function initialStep(): number | null {
  if (typeof window === 'undefined') return null
  try {
    return window.sessionStorage.getItem(STORAGE_KEY) === '1' ? null : 0
  } catch {
    return 0
  }
}

/** Subtle, 1-click skippable 3-step highlight cue shown on first Inspect open in a session. */
export default function InspectorGuide() {
  const [step, setStep] = useState<number | null>(initialStep)

  if (step === null) return null

  const dismiss = () => {
    setStep(null)
    try {
      window.sessionStorage.setItem(STORAGE_KEY, '1')
    } catch {
      // Ignore storage errors in private browsing.
    }
  }

  const next = () => {
    if (step >= STEPS.length - 1) dismiss()
    else setStep(step + 1)
  }

  const current = STEPS[step]

  return (
    <div className={styles.guide} data-inspector-guide='' role='region' aria-label='Inspect walkthrough'>
      <div className={styles.guideHead}>
        <span className={styles.guideStep}>
          {step + 1} / {STEPS.length} · {current.label}
        </span>
        <div className={styles.guideActions}>
          <button type='button' className={styles.guideBtn} onClick={next}>
            {step >= STEPS.length - 1 ? 'Done' : 'Next'}
          </button>
          <button type='button' className={styles.guideSkip} onClick={dismiss}>
            Skip
          </button>
        </div>
      </div>
      <p className={styles.guideBody}>{current.body}</p>
    </div>
  )
}
