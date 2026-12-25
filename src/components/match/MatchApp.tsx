'use client'

import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react'
import { Button } from '@/components/ui/Button'
import { FileField } from '@/components/ui/FileField'
import { LiveStatus } from '@/components/ui/LiveStatus'
import { TextArea } from '@/components/ui/TextArea'
import { MATCH_LIMITS } from '@/lib/match/config'
import { SAMPLE_JOB, SAMPLE_JOB_LABEL } from '@/lib/match/sample'
import { buildMatchSurface } from '@/lib/match/a2ui'
import { scoreRequirements } from '@/lib/match/score'
import type { Importance, MatchResult } from '@/lib/match/types'
import { A2uiSurface } from './A2uiSurface'
import { readJobFile } from './parse-file'
import styles from './MatchPage.module.css'

interface AgUiEvent {
  type: string
  delta?: string
  name?: string
  value?: unknown
  message?: string
}

async function readEvents(response: Response, onEvent: (event: AgUiEvent) => void) {
  if (!response.body) throw new Error('The match stream was empty.')
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const parts = buffer.split('\n\n')
    buffer = parts.pop() ?? ''
    for (const part of parts) {
      const line = part.split('\n').find((entry) => entry.startsWith('data:'))
      if (!line) continue
      onEvent(JSON.parse(line.slice(5).trim()) as AgUiEvent)
    }
  }
}

let cachedSavedRaw: string | null | undefined
let cachedSavedResult: { messages: unknown[]; events: AgUiEvent[]; status: string } | null = null

function readSavedResult(): { messages: unknown[]; events: AgUiEvent[]; status: string } | null {
  try {
    const saved = sessionStorage.getItem('ml:match-result')
    if (saved === cachedSavedRaw) return cachedSavedResult
    cachedSavedRaw = saved
    if (!saved) {
      cachedSavedResult = null
      return null
    }
    const parsed = JSON.parse(saved) as { messages?: unknown[]; events?: AgUiEvent[]; status?: string }
    cachedSavedResult = {
      messages: parsed.messages ?? [],
      events: parsed.events ?? [],
      status: parsed.status ?? 'The match is ready.',
    }
    return cachedSavedResult
  } catch {
    cachedSavedRaw = undefined
    cachedSavedResult = null
    return null
  }
}

const emptySubscribe = () => () => {}

export default function MatchApp() {
  const formId = useId()
  const saved = useSyncExternalStore(emptySubscribe, readSavedResult, () => null)
  const [jobText, setJobText] = useState('')
  const [useAi, setUseAi] = useState(true)
  const [aiAvailable, setAiAvailable] = useState(false)
  const [capabilityReady, setCapabilityReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [readingFile, setReadingFile] = useState(false)
  const [statusOverride, setStatusOverride] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [messageOverride, setMessageOverride] = useState<unknown[] | null>(null)
  const [result, setResult] = useState<MatchResult | null>(null)
  const [original, setOriginal] = useState<MatchResult | null>(null)
  const [eventOverride, setEventOverride] = useState<AgUiEvent[] | null>(null)
  const status = statusOverride ?? saved?.status ?? 'Paste a job description, drop a file, or try the invented sample.'
  const messages = messageOverride ?? saved?.messages ?? []
  const events = eventOverride ?? saved?.events ?? []
  const [showEvents, setShowEvents] = useState(false)
  const resultRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    fetch('/api/match')
      .then((response) => response.json())
      .then((data: { aiAvailable?: boolean }) => {
        const available = Boolean(data.aiAvailable)
        setAiAvailable(available)
        if (!available) setUseAi(false)
        setCapabilityReady(true)
      })
      .catch(() => {
        setAiAvailable(false)
        setUseAi(false)
        setCapabilityReady(true)
      })
  }, [])

  const run = async (text: string, ai: boolean) => {
    setBusy(true)
    setError(null)
    setMessageOverride([])
    setEventOverride([])
    setStatusOverride('Reading the job description.')
    try {
      const response = await fetch('/api/match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
        body: JSON.stringify({ jobText: text, useAi: ai }),
      })
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { error?: string } | null
        throw new Error(payload?.error ?? 'The match could not start.')
      }
      const collected: unknown[] = []
      const collectedEvents: AgUiEvent[] = []
      await readEvents(response, (event) => {
        collectedEvents.push(event)
        setEventOverride([...collectedEvents])
        if (event.type === 'TEXT_MESSAGE_CONTENT' && event.delta) {
          setStatusOverride((current) => `${current ?? ''} ${event.delta}`.trim())
        }
        if (event.type === 'CUSTOM' && event.name === 'match-result' && event.value) {
          const next = event.value as MatchResult
          setResult(next)
          setOriginal(next)
        }
        if (event.type === 'CUSTOM' && event.name === 'a2ui' && event.value) {
          collected.push(event.value)
          setMessageOverride([...collected])
        }
        if (event.type === 'RUN_ERROR') {
          throw new Error(event.message ?? 'The match could not be finished.')
        }
      })
      setStatusOverride('The match is ready.')
      try {
        sessionStorage.setItem(
          'ml:match-result',
          JSON.stringify({ messages: collected, events: collectedEvents, status: 'The match is ready.' }),
        )
      } catch {
        // Results stay on the page even if storage is blocked.
      }
      resultRef.current?.focus()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The match could not be finished.')
      setStatusOverride('The match stopped.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={styles.layout}>
      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault()
          void run(jobText, useAi && aiAvailable && capabilityReady)
        }}
      >
        <TextArea
          id={`${formId}-job`}
          label='Job description'
          hint='Paste the role here. I read text, PDF, and DOCX in the browser. I do not store the text.'
          value={jobText}
          onChange={(event) => setJobText(event.target.value)}
          disabled={busy}
        />
        <FileField
          label='Or drop a file'
          hint='Text, PDF, or DOCX. Parsers load only when you choose a file.'
          accept='.txt,.md,.pdf,.docx,text/plain,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document'
          disabled={busy || readingFile}
          onFile={(file) => {
            setReadingFile(true)
            setError(null)
            setStatusOverride(`Reading ${file.name}.`)
            void readJobFile(file)
              .then((text) => {
                setJobText(text)
                if (text.trim().length > MATCH_LIMITS.maxChars) {
                  setError(`That job description is longer than ${MATCH_LIMITS.maxChars.toLocaleString('en-US')} characters. Shorten it before matching.`)
                  setStatusOverride(`Loaded ${file.name}, but it is too long to match.`)
                  return
                }
                setStatusOverride(`Loaded ${file.name}. Review the text, then match it.`)
              })
              .catch((caught: unknown) => {
                setError(caught instanceof Error ? caught.message : 'That file could not be read.')
              })
              .finally(() => setReadingFile(false))
          }}
        />
        <fieldset className={styles.choice}>
          <legend>How to read the job</legend>
          <label>
            <input
              type='radio'
              name={`${formId}-mode`}
              checked={useAi && aiAvailable}
              disabled={busy || !aiAvailable}
              onChange={() => setUseAi(true)}
            />
            Use the model
          </label>
          <label>
            <input
              type='radio'
              name={`${formId}-mode`}
              checked={!useAi || !aiAvailable}
              disabled={busy}
              onChange={() => setUseAi(false)}
            />
            Match without AI
          </label>
        </fieldset>
        <p className={styles.copy}>
          {aiAvailable && useAi
            ? 'If you use the model, the job text goes to Vercel AI Gateway and NVIDIA. NVIDIA may keep prompts on this free endpoint. I do not store the text or send it to analytics.'
            : aiAvailable
              ? 'This match stays on this site. The job text is not sent to a model, stored, or sent to analytics.'
              : 'The model is not available here, so this match stays on this site. The job text is not sent to a model, stored, or sent to analytics.'}
        </p>
        <div className={styles.actions}>
          <Button type='submit' disabled={busy || readingFile || !capabilityReady || !jobText.trim()}>
            {busy ? 'Matching' : 'Match this job'}
          </Button>
          <Button
            type='button'
            variant='secondary'
            disabled={busy || readingFile}
            onClick={() => {
              setJobText(SAMPLE_JOB)
              setStatusOverride('Loaded the invented sample job.')
            }}
          >
            {SAMPLE_JOB_LABEL}
          </Button>
        </div>
      </form>

      <div className={styles.statusLine}>
        <LiveStatus>{status}</LiveStatus>
      </div>
      {error && (
        <p className={styles.notice} role='alert'>
          {error}
        </p>
      )}

      <div ref={resultRef} tabIndex={-1} className={styles.results}>
        {busy && messages.length === 0 && <p className={styles.copy}>Reading the posting and matching it to published work.</p>}
        {!busy && messages.length === 0 && !error && (
          <p className={styles.copy}>Results will show the percentage, the strongest published work, and each requirement.</p>
        )}
        {messages.length > 0 && <A2uiSurface messages={messages} />}
        {result?.score && (
          <section className={styles.group} aria-labelledby={`${formId}-importance`}>
            <h3 id={`${formId}-importance`} className={styles.groupTitle}>Change importance</h3>
            <p className={styles.copy}>The first reading stays the default. Changing a line updates both numbers.</p>
            {result.requirements.filter((item) => !item.aside).map((item) => (
              <label key={item.id} className={styles.importance}>
                <span>{item.text}</span>
                <select
                  value={item.importance ?? 'standard'}
                  onChange={(event) => {
                    const importance = event.target.value as Importance
                    const requirements = result.requirements.map((row) => (row.id === item.id ? { ...row, importance } : row))
                    const score = scoreRequirements(requirements, { family: result.roleFamily })
                    const next = { ...result, requirements, score }
                    setResult(next)
                    setMessageOverride(buildMatchSurface(next))
                    setStatusOverride(`Updated ${item.text} to ${importance}. Main result ${score?.percent ?? 0}%.`)
                  }}
                >
                  <option value='core'>Core</option>
                  <option value='standard'>Standard</option>
                  <option value='nice-to-have'>Nice to have</option>
                </select>
              </label>
            ))}
            <Button
              type='button'
              variant='secondary'
              onClick={() => {
                if (!original) return
                setResult(original)
                setMessageOverride(buildMatchSurface(original))
                setStatusOverride('Restored the original reading.')
              }}
            >
              Reset importance
            </Button>
          </section>
        )}
      </div>

      <details className={styles.events} open={showEvents} onToggle={(event) => setShowEvents(event.currentTarget.open)}>
        <summary>Show the event stream</summary>
        <p className={styles.copy}>This is the AG-UI stream for the last match.</p>
        <pre className={styles.code}>{events.length ? JSON.stringify(events, null, 2) : 'No events yet.'}</pre>
      </details>
    </div>
  )
}
