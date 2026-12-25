import type { ReactNode } from 'react'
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

function renderComponent(component: A2uiComponent, byId: Map<string, A2uiComponent>): ReactNode {
  const children = (component.children ?? []).map((id) => {
    const child = byId.get(id)
    return child ? <div key={id}>{renderComponent(child, byId)}</div> : null
  })

  switch (component.component) {
    case 'Column':
      if (component.id === 'more') {
        return (
          <details className={styles.more}>
            <DisclosureSummary>How this percentage was calculated</DisclosureSummary>
            <div className={styles.stack}>{children}</div>
          </details>
        )
      }
      if (component.id === 'shown' || component.id === 'partial' || component.id === 'missing' || component.id === 'strongest') {
        return <section className={styles.group}>{children}</section>
      }
      return <div className={styles.stack}>{children}</div>
    case 'Text':
      if (component.id?.endsWith('-label')) {
        return <h2 className={styles.groupTitle}>{component.text}</h2>
      }
      return <p className={styles.copy}>{component.text}</p>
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
    case 'Requirement': {
      const reason = (component.children ?? [])
        .map((id) => byId.get(id))
        .find((child) => child?.component === 'Text')
      const link = (component.children ?? [])
        .map((id) => byId.get(id))
        .find((child) => child?.component === 'EvidenceLink')
      return (
        <article className={styles.requirement}>
          <p className={styles.kind}>{component.kind}</p>
          <h3>{component.text}</h3>
          <StatusText tone={toneFor(component.status)}>{component.status ?? 'Not shown on this site'}</StatusText>
          {link ? renderComponent(link, byId) : null}
          {reason?.text ? (
            <details className={styles.more}>
              <DisclosureSummary>Why this status</DisclosureSummary>
              <p className={styles.copy}>{reason.text}</p>
            </details>
          ) : null}
        </article>
      )
    }
    case 'EvidenceLink':
      if (!component.href || !isEvidenceHref(component.href)) {
        return <p className={styles.copy}>That link is not in the published evidence index.</p>
      }
      return (
        <p>
          <a className={styles.link} href={component.href}>
            {component.label ?? 'Published work'}
          </a>
        </p>
      )
    default:
      return <p className={styles.notice}>This result included a component this page cannot show.</p>
  }
}

export function A2uiSurface({ messages }: { messages: unknown[] }) {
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
  return <div className={styles.result}>{renderComponent(root, byId)}</div>
}
