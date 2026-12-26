'use client'

import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { CheckIcon, ChevronRightIcon, CircleCheckIcon } from '@/components/ui/Icon'
import { MATCH_STEPS, type MatchStepId } from '@/lib/match/steps'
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

  const statusTransition = reduced
    ? { duration: 0 }
    : { type: 'spring' as const, stiffness: 520, damping: 36, mass: 0.7 }

  return (
    <motion.section
      layout={reduced ? false : 'size'}
      transition={
        reduced
          ? { duration: 0 }
          : { layout: { type: 'spring', stiffness: 460, damping: 38, mass: 0.9 } }
      }
      className={styles.rail}
      data-busy={busy || undefined}
      aria-label='Match stream activity'
    >
      <button
        type='button'
        className={styles.railHeader}
        aria-expanded={expanded}
        onClick={onToggle}
      >
        <span className={styles.railHeaderLeft}>
          <span className={styles.railStatusMark} aria-hidden='true'>
            <AnimatePresence mode='popLayout' initial={false}>
              {busy ? (
                <motion.span
                  key='active'
                  className={styles.railActiveRing}
                  initial={reduced ? { opacity: 1 } : { opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.75 }}
                  transition={statusTransition}
                />
              ) : (
                <motion.span
                  key='done'
                  className={styles.railDoneIcon}
                  initial={reduced ? { opacity: 1 } : { opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.8 }}
                  transition={statusTransition}
                >
                  <CircleCheckIcon size={16} />
                </motion.span>
              )}
            </AnimatePresence>
          </span>
          <span className={styles.railHeadline}>{headline}</span>
        </span>
        <span className={styles.railChevron} aria-hidden='true'>
          <span>{expanded ? 'Hide steps' : 'Steps'}</span>
          <ChevronRightIcon size={14} className={styles.railCaret} data-open={expanded || undefined} />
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
                : { type: 'spring', stiffness: 460, damping: 38, mass: 0.9 }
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
                      <CheckIcon size={14} />
                    ) : step.status === 'active' ? (
                      <span className={styles.railStepRing} />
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
    </motion.section>
  )
}
