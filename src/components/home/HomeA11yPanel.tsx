'use client'

import { useId } from 'react'
import { useAnimatedSelection } from '@/hooks/useAnimatedSelection'
import {
  A11Y_DEMO_SCENARIOS,
  buildA11yDemoScenario,
  type A11yDemoScenarioId,
} from '@/lib/a11y-demo'
import styles from './HomeLivePanel.module.css'

const demos = A11Y_DEMO_SCENARIOS.map(buildA11yDemoScenario)

const audits = [
  { kind: 'touch', label: 'Touch targets', unit: 'targets' },
  { kind: 'text', label: 'Text readability', unit: 'layers' },
  { kind: 'tokens', label: 'Token contrast', unit: 'pairs' },
] as const

/**
 * The a11y Companion readiness scenarios from the case study, small enough for Home.
 * Pick a scenario and the contrast specimen, the recorded audits, and the Canvas Record
 * verdict update from the same readiness rules the widget uses.
 */
export default function HomeA11yPanel() {
  const id = useId()
  const { value: selectedId, select } = useAnimatedSelection<A11yDemoScenarioId>('contrast-failure-120')
  const selected = demos.find(demo => demo.scenario.id === selectedId)!
  const { scenario, contrast, contrastRatio, record, partialEvidence, recordedKinds } = selected
  const { widget } = scenario

  return (
    <div className={styles.frame} data-work-preview=''>
      <section className={styles.panel} aria-label='a11y Companion readiness check, live on Home'>
        <header className={styles.header}>
          <span className={styles.product}>a11y Companion</span>
          <span className={styles.mode}>Browser demo · sample data</span>
        </header>

        <div className={styles.choices} role='group' aria-label='Choose a review scenario'>
          {demos.map(({ scenario: entry }) => (
            <button
              key={entry.id}
              type='button'
              aria-pressed={entry.id === selectedId}
              aria-controls={`${id}-evidence`}
              onClick={event => select(entry.id, event.detail > 0)}
            >
              {entry.label}
            </button>
          ))}
        </div>

        <div id={`${id}-evidence`} className={styles.result} data-blocked={!contrast.passesAA || undefined}>
          <div className={styles.contrast}>
            <span
              className={styles.specimen}
              aria-hidden='true'
              style={{ color: widget.contrast.text, backgroundColor: widget.contrast.background }}
            >Aa</span>
            <div className={styles.contrastText}>
              <span className={styles.caption}>Selected text contrast</span>
              <strong className={styles.ratio}>{contrastRatio.toFixed(2)}<span>:1</span></strong>
              <span className={styles.pass} data-fail={!contrast.passesAA || undefined}>
                {contrast.passesAA ? 'Passes AA normal text' : 'Fails AA normal text'}
              </span>
              <span className={styles.colors}><code>{widget.contrast.text}</code> on <code>{widget.contrast.background}</code></span>
            </div>
          </div>
          <div className={styles.outcome}>
            <p className={styles.verdict}>
              <span>Canvas Record</span>
              <span className={styles.recordLabel} data-ready={record.label === 'Ready for handoff' || undefined}>{record.label}</span>
            </p>
            <ul className={styles.audits}>
              {audits.map(({ kind, label, unit }) => {
                const audit = scenario.evidence.find(entry => entry.kind === kind)
                return (
                  <li key={kind} data-missing={!audit || undefined} data-partial={audit?.state === 'partial' || undefined}>
                    <span>{label}</span>
                    <span>{audit ? `${audit.checked} ${unit}${audit.state === 'partial' ? ' · partial' : ''}` : 'Not recorded'}</span>
                  </li>
                )
              })}
            </ul>
            <p className={styles.reason}>
              {scenario.explanation}
              <span className={styles.ruleId}>
                Checklist {widget.completedChecks} / {widget.totalChecks} · Sign-offs {widget.signedSections} / {widget.totalSections}
                {widget.staleSignoffs > 0 ? ` · ${widget.staleSignoffs} stale` : ''} · Evidence {partialEvidence ? 'partial' : recordedKinds === 3 ? 'complete' : 'not recorded'}
              </span>
            </p>
          </div>
        </div>
        <p className='sr-only' role='status' aria-live='polite'>
          {scenario.label}: {record.label}. {contrastRatio.toFixed(2)} to 1, {contrast.passesAA ? 'passes' : 'fails'} AA normal text.
        </p>
      </section>
    </div>
  )
}
