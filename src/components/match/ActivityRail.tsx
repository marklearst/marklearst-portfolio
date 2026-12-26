'use client'

import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { MATCH_STEPS, type MatchStepId } from '@/lib/match/stream'
import styles from './MatchPage.module.css'

export interface StepProgress {
  id: MatchStepId
  label: string
  status: 'pending' | 'active' | 'done'
  durationMs: number | null
  detail?: string
}

function formatMs(ms: number | null): string {
  if (ms == null) return ''
  if (ms < 1000) return `${Math.max(1, Math.round(ms))}ms`
  return `${(ms / 1000).toFixed(2)}s`
}

export function createInitialSteps(): StepProgress[] {
  return MATCH_STEPS.map((step) => ({
    id: step.id,
    label: step.label,
    status: 'pending',
    durationMs: null,
  }))
}

export function ActivityRail({
  steps,
  busy,
  expanded,
  totalMs,
  eventCount,
  liveSummary,
  onToggle,
}: {
  steps: StepProgress[]
  busy: boolean
  expanded: boolean
  totalMs: number | null
  eventCount: number
  liveSummary: string
  onToggle: () => void
}) {
  const reduced = useReducedMotion()
  const activeStep = steps.find((step) => step.status === 'active')
  const completedCount = steps.filter((step) => step.status === 'done').length

  const headline = busy
    ? activeStep?.detail
      ? `${activeStep.label} · ${activeStep.detail}`
      : activeStep?.label ?? liveSummary
    : `Matched in ${formatMs(totalMs)} · ${completedCount} AG-UI steps · ${eventCount} events`

  return (
    <section className={styles.rail} aria-label='Match stream activity'>
      <button
        type='button'
        className={styles.railHeader}
        aria-expanded={expanded}
        onClick={onToggle}
      >
        <span className={styles.railHeaderLeft}>
          <span
            className={busy ? styles.railPulse : styles.railDoneDot}
            aria-hidden='true'
          />
          <span className={styles.railHeadline}>{headline}</span>
        </span>
        <span className={styles.railChevron} aria-hidden='true'>
          {expanded ? 'Hide steps' : 'Steps'}
        </span>
      </button>

      <AnimatePresence initial={false}>
        {expanded ? (
          <motion.ol
            key='steps'
            className={styles.railList}
            initial={reduced ? { opacity: 1 } : { opacity: 0, height: 0 }}
            animate={reduced ? { opacity: 1 } : { opacity: 1, height: 'auto' }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, height: 0 }}
            transition={
              reduced
                ? { duration: 0 }
                : { type: 'spring', stiffness: 420, damping: 36, mass: 1 }
            }
          >
            {steps.map((step) => (
              <li
                key={step.id}
                className={styles.railStep}
                data-status={step.status}
              >
                <span className={styles.railStepLeft}>
                  <span className={styles.railGlyph} aria-hidden='true'>
                    {step.status === 'done' ? (
                      <svg viewBox='0 0 14 14' width='14' height='14' fill='none'>
                        <path
                          d='M2.75 7.25L5.5 10L11.25 4'
                          stroke='currentColor'
                          strokeWidth='1.75'
                          strokeLinecap='round'
                          strokeLinejoin='round'
                        />
                      </svg>
                    ) : step.status === 'active' ? (
                      <span className={styles.railStepPulse} />
                    ) : (
                      <span className={styles.railStepIdle} />
                    )}
                  </span>
                  <span className={styles.railStepLabel}>{step.label}</span>
                  {step.detail ? (
                    <span className={styles.railStepDetail}>{step.detail}</span>
                  ) : null}
                </span>
                <span className={styles.railStepTime}>
                  {step.status === 'done'
                    ? formatMs(step.durationMs)
                    : step.status === 'active'
                      ? 'live'
                      : ''}
                </span>
              </li>
            ))}
          </motion.ol>
        ) : null}
      </AnimatePresence>
    </section>
  )
}
