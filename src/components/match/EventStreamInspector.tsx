'use client'

import { useState } from 'react'
import DisclosureSummary from '@/components/ui/DisclosureSummary'
import styles from './MatchPage.module.css'

export interface TimedAgUiEvent {
  type: string
  stepName?: string
  delta?: string
  name?: string
  value?: unknown
  message?: string
  offsetMs?: number
}

function eventPillInfo(event: TimedAgUiEvent): {
  badge: string
  tone: 'run' | 'step' | 'text' | 'a2ui' | 'result'
  summary: string
} {
  if (event.type === 'RUN_STARTED' || event.type === 'RUN_FINISHED' || event.type === 'RUN_ERROR') {
    return {
      badge: event.type,
      tone: 'run',
      summary: event.message ?? (event.type === 'RUN_STARTED' ? 'Stream opened' : 'Stream closed'),
    }
  }
  if (event.type === 'STEP_STARTED' || event.type === 'STEP_FINISHED') {
    return {
      badge: event.type,
      tone: 'step',
      summary: event.stepName ?? 'step',
    }
  }
  if (event.type.startsWith('TEXT_MESSAGE_')) {
    return {
      badge: event.type === 'TEXT_MESSAGE_CONTENT' ? 'TEXT_DELTA' : event.type,
      tone: 'text',
      summary: event.delta?.trim() || (event.type === 'TEXT_MESSAGE_START' ? 'assistant stream' : 'end'),
    }
  }
  if (event.type === 'CUSTOM' && event.name === 'a2ui') {
    const val = (event.value ?? {}) as Record<string, unknown>
    if (val.createSurface) {
      return { badge: 'A2UI_CREATE', tone: 'a2ui', summary: 'createSurface (job-match)' }
    }
    if (val.updateComponents && typeof val.updateComponents === 'object') {
      const comps = (val.updateComponents as { components?: unknown[] }).components
      return {
        badge: 'A2UI_UPDATE',
        tone: 'a2ui',
        summary: `updateComponents (${Array.isArray(comps) ? comps.length : 0} nodes)`,
      }
    }
    if (val.updateDataModel && typeof val.updateDataModel === 'object') {
      const data = (val.updateDataModel as { value?: Record<string, unknown> }).value ?? {}
      const stage = typeof data.stage === 'string' ? data.stage : 'state'
      const detail =
        typeof data.checked === 'number' && typeof data.total === 'number'
          ? `${stage} · ${data.checked}/${data.total}`
          : typeof data.percent === 'number'
            ? `${stage} · ${data.percent}%`
            : stage
      return { badge: 'A2UI_DATA', tone: 'a2ui', summary: `updateDataModel (${detail})` }
    }
    return { badge: 'A2UI_UPDATE', tone: 'a2ui', summary: 'surface update' }
  }
  if (event.type === 'CUSTOM' && event.name === 'match-result') {
    const val = (event.value ?? {}) as { mode?: string; score?: { percent?: number } | null }
    return {
      badge: 'MATCH_RESULT',
      tone: 'result',
      summary: `mode=${val.mode ?? 'fallback'}${val.score?.percent != null ? ` · ${val.score.percent}%` : ''}`,
    }
  }
  return { badge: event.type, tone: 'text', summary: event.name ?? '' }
}

export function EventStreamInspector({
  events,
  open,
  busy,
  onToggle,
}: {
  events: TimedAgUiEvent[]
  open: boolean
  busy: boolean
  onToggle: (next: boolean) => void
}) {
  const [showRaw, setShowRaw] = useState(false)

  return (
    <details
      className={styles.events}
      open={open}
      onToggle={(event) => onToggle(event.currentTarget.open)}
    >
      <DisclosureSummary>
        Show the event stream{events.length > 0 ? ` (${events.length})` : ''}
      </DisclosureSummary>
      {open ? (
        <div className={styles.inspectorBody}>
          <div className={styles.inspectorBar}>
            <p className={styles.inspectorMeta}>
              AG-UI 1.0 · A2UI 1.0 {busy ? '· streaming live' : `· ${events.length} events`}
            </p>
            {events.length > 0 ? (
              <button
                type='button'
                className={styles.inspectorToggle}
                onClick={() => setShowRaw((current) => !current)}
              >
                {showRaw ? 'Structured view' : 'Raw JSON'}
              </button>
            ) : null}
          </div>

          {events.length === 0 ? (
            <p className={styles.copy}>No events yet. Run a match to inspect the live AG-UI stream.</p>
          ) : showRaw ? (
            <pre className={styles.code}>{JSON.stringify(events, null, 2)}</pre>
          ) : (
            <ol className={styles.eventList}>
              {events.map((event, index) => {
                const info = eventPillInfo(event)
                return (
                  <li key={`${event.type}-${index}`} className={styles.eventRow}>
                    <span className={styles.eventPill} data-tone={info.tone}>
                      {info.badge}
                    </span>
                    <span className={styles.eventSummary}>{info.summary}</span>
                    <span className={styles.eventOffset}>
                      {event.offsetMs != null ? `+${Math.round(event.offsetMs)}ms` : ''}
                    </span>
                  </li>
                )
              })}
            </ol>
          )}
        </div>
      ) : null}
    </details>
  )
}
