'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { motion, useMotionValue, useReducedMotion, useSpring } from 'motion/react'
import type { Importance } from '@/lib/match/types'
import { isEvidenceHref } from '@/data/evidence'
import { applyA2uiMessages, type A2uiComponent } from '@/lib/match/a2ui'
import DisclosureSummary from '@/components/ui/DisclosureSummary'
import { StatusText } from '@/components/ui/StatusText'
import { ChevronDownIcon } from '@/components/ui/Icon'
import styles from './MatchPage.module.css'

function AnimatedPercent({ value, reduced }: { value: number; reduced: boolean }) {
  const target = useMotionValue(value)
  const spring = useSpring(target, { stiffness: 320, damping: 34, mass: 0.9 })
  const [display, setDisplay] = useState(value)

  useEffect(() => {
    if (reduced) {
      target.jump(value)
      return
    }
    target.set(value)
  }, [value, reduced, target])

  useEffect(() => {
    if (reduced) return
    return spring.on('change', (latest) => {
      setDisplay(Math.round(latest))
    })
  }, [reduced, spring])

  return <span className={styles.percentValue}>{reduced ? value : display}%</span>
}

/**
 * Shows a changed importance straight away while the results update in a transition.
 * Follows the result again once it catches up, and when importance changes elsewhere,
 * such as Reset importance.
 */
function ImportanceSelect({
  value,
  epoch,
  onChange,
}: {
  value: Importance
  epoch: number
  onChange: (importance: Importance) => void
}) {
  const [pending, setPending] = useState<Importance | null>(null)
  const [seenEpoch, setSeenEpoch] = useState(epoch)
  // A new run or Reset importance replaced the result. A choice still
  // waiting for its edit to land is dropped, even when the restored value equals
  // the one shown before the edit, so the select never keeps a discarded choice.
  if (seenEpoch !== epoch) {
    setSeenEpoch(epoch)
    setPending(null)
  }
  // Drop the local choice once the result shows it. An earlier change that lands
  // in between must not pull the select back.
  if (pending !== null && pending === value) setPending(null)
  const shown = pending ?? value
  return (
    <select
      value={shown}
      onChange={(event) => {
        const next = event.target.value as Importance
        setPending(next)
        onChange(next)
      }}
    >
      <option value='core'>Core</option>
      <option value='standard'>Standard</option>
      <option value='nice-to-have'>Nice to have</option>
    </select>
  )
}

function toneFor(status: string | undefined): 'backed' | 'partial' | 'missing' | 'neutral' {
  if (status === 'Backed by evidence') return 'backed'
  if (status === 'Partly backed') return 'partial'
  if (status === 'Not shown on this site') return 'missing'
  return 'neutral'
}

function shortStatus(status: string | undefined): string {
  if (status === 'Backed by evidence') return 'Shown'
  if (status === 'Partly backed') return 'Partly shown'
  if (status === 'Not shown on this site') return 'Not shown'
  if (status === 'Not scored') return 'Not scored'
  return status ?? 'Not shown'
}

function renderComponent(
  component: A2uiComponent,
  byId: Map<string, A2uiComponent>,
  reduced: boolean,
  index: number,
  controls?: {
    importanceFor: (text: string) => Importance
    originalFor: (text: string) => Importance
    onChange: (text: string, importance: Importance) => void
  },
  importanceEpoch = 0,
): ReactNode {
  const cappedIndex = Math.min(index, 6)
  const enterInitial = reduced ? { opacity: 1 } : { opacity: 0, y: 6, filter: 'blur(2px)' }
  const enterAnimate = reduced ? { opacity: 1 } : { opacity: 1, y: 0, filter: 'blur(0px)' }
  const leadTransition = reduced
    ? { duration: 0 }
    : { type: 'spring' as const, stiffness: 420, damping: 34, mass: 0.9 }
  const detailTransition = reduced
    ? { duration: 0 }
    : {
        type: 'spring' as const,
        stiffness: 380 - cappedIndex * 18,
        damping: 32,
        mass: 0.95 + cappedIndex * 0.06,
      }

  const children = (component.children ?? []).map((id, childIndex) => {
    const child = byId.get(id)
    return child ? <div key={id}>{renderComponent(child, byId, reduced, childIndex, controls, importanceEpoch)}</div> : null
  })

  switch (component.component) {
    case 'Column':
      if (component.id === 'more') {
        return (
          <details className={styles.more}>
            <DisclosureSummary>How this is scored</DisclosureSummary>
            <div className={styles.stack}>{children}</div>
          </details>
        )
      }
      if (
        component.id === 'core' ||
        component.id === 'rest' ||
        component.id === 'strongest' ||
        component.id === 'conversation'
      ) {
        if ((component.children ?? []).length === 0) return null
        return <section className={styles.group}>{children}</section>
      }
      return <div className={styles.stack}>{children}</div>
    case 'Text':
      if (component.id?.endsWith('-label')) {
        return <h3 className={styles.groupTitle}>{component.text}</h3>
      }
      return (
        <motion.p
          className={component.id === 'potential' ? styles.potential : styles.copy}
          initial={enterInitial}
          animate={enterAnimate}
          transition={leadTransition}
        >
          {component.text}
        </motion.p>
      )
    case 'Notice':
      return (
        <motion.p
          className={styles.notice}
          initial={enterInitial}
          animate={enterAnimate}
          transition={leadTransition}
        >
          {component.text}
        </motion.p>
      )
    case 'MatchScore':
      return (
        <motion.section
          className={styles.score}
          aria-labelledby='match-score-heading'
          initial={enterInitial}
          animate={enterAnimate}
          transition={leadTransition}
        >
          <h2 id='match-score-heading'>Match</h2>
          <p className={styles.percent}>
            <AnimatedPercent value={component.percent ?? 0} reduced={reduced} />
          </p>
          <p className={styles.copy}>{component.explanation}</p>
        </motion.section>
      )
    case 'Split': {
      const shown = component.shown ?? 0
      const partial = component.partial ?? 0
      const missing = component.missing ?? 0
      const total = shown + partial + missing
      if (total === 0 || shown + partial === 0) return null
      return (
        <motion.div
          className={styles.split}
          initial={enterInitial}
          animate={enterAnimate}
          transition={leadTransition}
        >
          <div className={styles.splitBar} aria-hidden='true'>
            {shown > 0 ? <span className={styles.splitShown} style={{ flexGrow: shown }} /> : null}
            {partial > 0 ? <span className={styles.splitPartial} style={{ flexGrow: partial }} /> : null}
            {missing > 0 ? <span className={styles.splitMissing} style={{ flexGrow: missing }} /> : null}
          </div>
        </motion.div>
      )
    }
    case 'Requirement': {
      const reason = (component.children ?? [])
        .map((id) => byId.get(id))
        .find((child) => child?.component === 'Text')
      const link = (component.children ?? [])
        .map((id) => byId.get(id))
        .find((child) => child?.component === 'EvidenceLink')
      return (
        <motion.div
          className={styles.requirement}
          data-requirement={component.id}
          initial={enterInitial}
          animate={enterAnimate}
          transition={detailTransition}
        >
          <div className={styles.row}>
            <div className={styles.rowText}>
              <p className={styles.reqText}>{component.text}</p>
              {reason?.text ? <p className={styles.reason}>{reason.text}</p> : null}
              {link?.href && isEvidenceHref(link.href) ? (
                <a className={styles.link} href={link.href}>{link.label ?? 'Published work'}</a>
              ) : null}
            </div>
            <div className={styles.rowMeta}>
              <StatusText tone={toneFor(component.status)}>{shortStatus(component.status)}</StatusText>
              {controls && component.status !== 'Not scored' ? (
                <label className={styles.importance}>
                  <span className={styles.srOnly}>Importance</span>
                  <span className={styles.importanceControl}>
                    <ImportanceSelect
                      value={controls.importanceFor(component.text ?? '')}
                      epoch={importanceEpoch}
                      onChange={(importance) => controls.onChange(component.text ?? '', importance)}
                    />
                    <ChevronDownIcon className={styles.importanceChevron} size={16} />
                  </span>
                </label>
              ) : (
                <span className={styles.kind}>{component.kind ?? 'Standard'}</span>
              )}
              {controls && controls.importanceFor(component.text ?? '') !== controls.originalFor(component.text ?? '') ? (
                <span className={styles.nice}>Original reading: {controls.originalFor(component.text ?? '')}</span>
              ) : null}
            </div>
          </div>
        </motion.div>
      )
    }
    case 'EvidenceLink':
      if (!component.href || !isEvidenceHref(component.href)) {
        return <p className={styles.copy}>That link is not in the published evidence index.</p>
      }
      return (
        <motion.p
          className={styles.work}
          initial={enterInitial}
          animate={enterAnimate}
          transition={detailTransition}
        >
          <a className={styles.link} href={component.href}>
            {component.label ?? 'Published work'}
          </a>
          {component.text ? <span className={styles.copy}>{component.text}</span> : null}
        </motion.p>
      )
    default:
      return <p className={styles.notice}>This result included a component this page cannot show.</p>
  }
}

export function A2uiSurface({
  messages,
  controls,
  importanceEpoch = 0,
}: {
  messages: unknown[]
  controls?: {
    importanceFor: (text: string) => Importance
    originalFor: (text: string) => Importance
    onChange: (text: string, importance: Importance) => void
  }
  /** Changes when the result is replaced by a new run or Reset importance. */
  importanceEpoch?: number
}) {
  const reduced = Boolean(useReducedMotion())
  // Moving a requirement between Core needs and Everything else remounts its row.
  // If that removes the focused select, put focus back on the same requirement.
  // A callback ref attaches this once the results root exists, including after streaming.
  const attachRoot = (root: HTMLDivElement | null) => {
    if (!root) return
    const onFocusOut = (event: FocusEvent) => {
      const target = event.target
      if (!(target instanceof HTMLSelectElement)) return
      const id = target.closest('[data-requirement]')?.getAttribute('data-requirement')
      if (!id) return
      queueMicrotask(() => {
        if (target.isConnected) return
        const active = document.activeElement
        if (active && active !== document.body) return
        root
          .querySelector<HTMLSelectElement>(`[data-requirement="${CSS.escape(id)}"] select`)
          ?.focus({ preventScroll: true })
      })
    }
    root.addEventListener('focusout', onFocusOut)
    return () => root.removeEventListener('focusout', onFocusOut)
  }

  const surface = applyA2uiMessages(messages)
  if (!surface.ok) {
    return <p className={styles.notice}>{surface.error}</p>
  }
  if (surface.components.length === 0) {
    return <p className={styles.copy}>The match is still arriving.</p>
  }
  const byId = new Map(surface.components.map((component) => [component.id, component]))
  const root = byId.get('root')
  if (!root) return <p className={styles.notice}>The result surface has no root.</p>
  return <div ref={attachRoot} className={styles.result}>{renderComponent(root, byId, reduced, 0, controls, importanceEpoch)}</div>
}
