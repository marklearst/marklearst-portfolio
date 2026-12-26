import { memo, useMemo, type ReactNode } from 'react'
import type { Importance } from '@/lib/match/types'
import { isEvidenceHref } from '@/data/evidence'
import { applyA2uiMessages, type A2uiComponent } from '@/lib/match/a2ui'
import DisclosureSummary from '@/components/ui/DisclosureSummary'
import { StatusText } from '@/components/ui/StatusText'
import styles from './MatchPage.module.css'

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
  controls?: {
    importanceFor: (text: string) => Importance
    originalFor: (text: string) => Importance
    onChange: (text: string, importance: Importance) => void
  },
): ReactNode {
  const children = (component.children ?? []).map((id) => {
    const child = byId.get(id)
    return child ? <div key={id}>{renderComponent(child, byId, controls)}</div> : null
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
      return <p className={component.id === 'potential' ? styles.potential : styles.copy}>{component.text}</p>
    case 'Notice':
      return <p className={styles.notice}>{component.text}</p>
    case 'MatchScore':
      return (
        <section className={styles.score} aria-labelledby='match-score-heading'>
          <h2 id='match-score-heading'>Match</h2>
          <p className={styles.percent}>
            <span className={styles.percentValue}>{component.percent}%</span>
          </p>
          <p className={styles.copy}>{component.explanation}</p>
        </section>
      )
    case 'Split': {
      const shown = component.shown ?? 0
      const partial = component.partial ?? 0
      const missing = component.missing ?? 0
      const total = shown + partial + missing
      if (total === 0 || shown + partial === 0) return null
      return (
        <div className={styles.split}>
          <div className={styles.splitBar} aria-hidden='true'>
            {shown > 0 ? <span className={styles.splitShown} style={{ flexGrow: shown }} /> : null}
            {partial > 0 ? <span className={styles.splitPartial} style={{ flexGrow: partial }} /> : null}
            {missing > 0 ? <span className={styles.splitMissing} style={{ flexGrow: missing }} /> : null}
          </div>
        </div>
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
        <div className={styles.requirement}>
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
                  <span className={styles.srOnly}>Importance for {component.text}</span>
                  <select
                    aria-label={`Importance for ${component.text}`}
                    value={controls.importanceFor(component.text ?? '')}
                    onChange={(event) => controls.onChange(component.text ?? '', event.target.value as Importance)}
                  >
                    <option value='core'>Core</option>
                    <option value='standard'>Standard</option>
                    <option value='nice-to-have'>Nice to have</option>
                  </select>
                </label>
              ) : null}
              {controls && controls.importanceFor(component.text ?? '') !== controls.originalFor(component.text ?? '') ? (
                <span className={styles.nice}>Original reading: {controls.originalFor(component.text ?? '')}</span>
              ) : null}
            </div>
          </div>
        </div>
      )
    }
    case 'EvidenceLink':
      if (!component.href || !isEvidenceHref(component.href)) {
        return <p className={styles.copy}>That link is not in the published evidence index.</p>
      }
      return (
        <p className={styles.work}>
          <a className={styles.link} href={component.href}>
            {component.label ?? 'Published work'}
          </a>
          {component.text ? <span className={styles.copy}>{component.text}</span> : null}
        </p>
      )
    default:
      return <p className={styles.notice}>This result included a component this page cannot show.</p>
  }
}

export const A2uiSurface = memo(function A2uiSurface({
  messages,
  controls,
}: {
  messages: unknown[]
  controls?: {
    importanceFor: (text: string) => Importance
    originalFor: (text: string) => Importance
    onChange: (text: string, importance: Importance) => void
  }
}) {
  const parsed = useMemo(() => {
    const surface = applyA2uiMessages(messages)
    if (!surface.ok) return { surface, byId: null as Map<string, A2uiComponent> | null }
    const byId = new Map(surface.components.map((component) => [component.id, component]))
    return { surface, byId }
  }, [messages])

  if (!parsed.surface.ok) {
    return <p className={styles.notice}>{parsed.surface.error}</p>
  }
  if (parsed.surface.components.length === 0) {
    return <p className={styles.copy}>The match is still arriving.</p>
  }
  const root = parsed.byId?.get('root')
  if (!root || !parsed.byId) return <p className={styles.notice}>The result surface has no root.</p>
  return <div className={styles.result}>{renderComponent(root, parsed.byId, controls)}</div>
})
