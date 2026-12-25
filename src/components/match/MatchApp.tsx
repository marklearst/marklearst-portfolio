'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { FileField } from '@/components/ui/FileField'
import { LiveStatus } from '@/components/ui/LiveStatus'
import { TextArea } from '@/components/ui/TextArea'
import { SAMPLE_JOB, SAMPLE_JOB_LABEL } from '@/lib/match/sample'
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

function readSavedResult(): { messages: unknown[]; events: AgUiEvent[]; status: string } | null {
  if (typeof sessionStorage === 'undefined') return null
  try {
    const saved = sessionStorage.getItem('ml:match-result')
    if (!saved) return null
    const parsed = JSON.parse(saved) as { messages?: unknown[]; events?: AgUiEvent[]; status?: string }
    return {
      messages: parsed.messages ?? [],
      events: parsed.events ?? [],
      status: parsed.status ?? 'The match is ready.',
    }
  } catch {
    return null
  }
}

export default function MatchApp() {
  const formId = useId()
  const saved = readSavedResult()
  const [jobText, setJobText] = useState('')
  const [useAi, setUseAi] = useState(true)
  const [aiAvailable, setAiAvailable] = useState(false)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState(saved?.status ?? 'Paste a job description, drop a file, or try the invented sample.')
  const [error, setError] = useState<string | null>(null)
  const [messages, setMessages] = useState<unknown[]>(saved?.messages ?? [])
  const [events, setEvents] = useState<AgUiEvent[]>(saved?.events ?? [])
  const [showEvents, setShowEvents] = useState(false)
  const resultRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    fetch('/api/match')
      .then((response) => response.json())
      .then((data: { aiAvailable?: boolean }) => {
        const available = Boolean(data.aiAvailable)
        setAiAvailable(available)
        if (!available) setUseAi(false)
      })
      .catch(() => {
        setAiAvailable(false)
        setUseAi(false)
      })
  }, [])

  const run = async (text: string, ai: boolean) => {
    setBusy(true)
    setError(null)
    setMessages([])
    setEvents([])
    setStatus('Reading the job description.')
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
        setEvents([...collectedEvents])
        if (event.type === 'TEXT_MESSAGE_CONTENT' && event.delta) {
          setStatus((current) => `${current} ${event.delta}`.trim())
        }
        if (event.type === 'CUSTOM' && event.name === 'a2ui' && event.value) {
          collected.push(event.value)
          setMessages([...collected])
        }
        if (event.type === 'RUN_ERROR') {
          throw new Error(event.message ?? 'The match could not be finished.')
        }
      })
      setStatus('The match is ready.')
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
      setStatus('The match stopped.')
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
          void run(jobText, useAi && aiAvailable)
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
          disabled={busy}
          onFile={(file) => {
            setStatus(`Reading ${file.name}.`)
            void readJobFile(file)
              .then((text) => {
                setJobText(text)
                setStatus(`Loaded ${file.name}. Review the text, then match it.`)
              })
              .catch((caught: unknown) => {
                setError(caught instanceof Error ? caught.message : 'That file could not be read.')
              })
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
          <Button type='submit' disabled={busy || !jobText.trim()}>
            {busy ? 'Matching' : 'Match this job'}
          </Button>
          <Button
            type='button'
            variant='secondary'
            disabled={busy}
            onClick={() => {
              setJobText(SAMPLE_JOB)
              setStatus('Loaded the invented sample job.')
            }}
          >
            {SAMPLE_JOB_LABEL}
          </Button>
        </div>
      </form>

      <LiveStatus>{status}</LiveStatus>
      {error && (
        <p className={styles.notice} role='alert'>
          {error}
        </p>
      )}

      <div ref={resultRef} tabIndex={-1} className={styles.results}>
        {messages.length > 0 && <A2uiSurface messages={messages} />}
      </div>

      <details className={styles.events} open={showEvents} onToggle={(event) => setShowEvents(event.currentTarget.open)}>
        <summary>Show the event stream</summary>
        <p className={styles.copy}>This is the AG-UI stream for the last match. Recruiters can ignore it.</p>
        <pre className={styles.code}>{events.length ? JSON.stringify(events, null, 2) : 'No events yet.'}</pre>
      </details>
    </div>
  )
}
