'use client'

import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { CheckIcon, CopyIcon } from '@/components/ui/Icon'
import { Segmented, SegmentedOption } from '@/components/ui/Segmented'
import {
  DEFAULT_CHUNK_SIZE,
  REVIEW_CATEGORIES,
  applyDecision,
  clampChunkSize,
  decisionFromSuggestion,
  emptySnapshot,
  formatAmount,
  formatConfidence,
  needsPerson,
  reviewPrefersReducedMotion,
  statusLabel,
  STREAM_DELAY_MS,
  streamDelayMs,
  streamSuggestionChunks,
  waitForStream,
  suggestionText,
  type ConfidenceMode,
  type Decision,
  type QueueSnapshot,
  type SampleItem,
  type SortDirection,
  type SortKey,
  type Speed,
  type StatusFilter,
  type Suggestion,
  type SuggestionPhase,
} from '@/lib/review-queue'
import {
  demoApplyBulkDecision,
  demoItemStatus,
  demoItems,
  demoPartitionBulkAccept,
  demoSuggestionFor,
  demoVisibleItems,
  receiptLabel,
  serializeReviewQueueSearch,
  type ReviewQueueData,
} from '@/lib/review-queue-demo'
import { REVIEW_QUEUE_EXCERPTS, type ReviewQueueExcerpt } from '@/lib/review-queue-excerpts'
import type { CodeLines } from './highlight'
import { useReviewQueueBoot } from './ReviewQueueBoot'
import styles from './ReviewQueueDemo.module.css'
import { IconSwap } from '@/components/ui/IconSwap'

const STATUS_FILTERS: StatusFilter[] = ['all', 'open', 'needs-person', 'accepted', 'edited', 'dismissed']

const EXCERPT_LABEL: Record<ReviewQueueExcerpt, string> = {
  speed: 'Delay for the current speed',
  chunk: 'Chunk call for the current size',
  confidence: 'Confidence and the needs-a-person rule',
  fail: 'Failure branch for the fail switch',
}

type ReviewQueueDemoProps = {
  excerpts: Record<ReviewQueueExcerpt, string>
  highlighted: Record<ReviewQueueExcerpt, CodeLines>
}

export default function ReviewQueueDemo({ excerpts, highlighted }: ReviewQueueDemoProps) {
  const boot = useReviewQueueBoot()
  const id = useId()
  const [speed, setSpeed] = useState<Speed>(boot.speed)
  const [confidence, setConfidence] = useState<ConfidenceMode>(boot.confidence)
  const [failNext, setFailNext] = useState(boot.fail)
  const [chunkSize, setChunkSize] = useState(boot.chunk)
  const [chunkDraft, setChunkDraft] = useState(String(boot.chunk))
  const [data, setData] = useState<ReviewQueueData>(boot.data)
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [sortKey, setSortKey] = useState<SortKey>('submitted')
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc')
  const [selected, setSelected] = useState<string[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [snapshot, setSnapshot] = useState<QueueSnapshot>(emptySnapshot)
  const [undoStack, setUndoStack] = useState<QueueSnapshot[]>([])
  const [phase, setPhase] = useState<SuggestionPhase>('idle')
  const [streamed, setStreamed] = useState('')
  const [suggestion, setSuggestion] = useState<Suggestion | null>(null)
  const [editing, setEditing] = useState(false)
  const [editCategory, setEditCategory] = useState('')
  const [editNote, setEditNote] = useState('')
  const [announcement, setAnnouncement] = useState('Select a row to review a simulated suggestion.')
  const [announceSeq, setAnnounceSeq] = useState(0)
  const [reviewTicket, setReviewTicket] = useState(0)
  const [lastControl, setLastControl] = useState<ReviewQueueExcerpt>('speed')
  const [codeOpen, setCodeOpen] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(false)
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle')
  const [linkState, setLinkState] = useState<'idle' | 'copied' | 'failed'>('idle')
  const request = useRef(0)
  const announceGen = useRef(0)
  const retryRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const editSelectRef = useRef<HTMLSelectElement>(null)
  const editButtonRef = useRef<HTMLButtonElement>(null)
  const undoRef = useRef<HTMLButtonElement>(null)
  const resetRef = useRef<HTMLButtonElement>(null)
  const dataRef = useRef<HTMLDivElement>(null)
  const editingRef = useRef(false)
  const failRef = useRef(boot.fail)
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const linkTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const editStarted = useRef<{ confidence: ConfidenceMode; speed: Speed; chunkSize: number } | null>(null)

  const items = demoItems(data)
  const rows = useMemo(
    () => demoVisibleItems(items, query, status, snapshot.decisions, confidence, sortKey, sortDirection),
    [items, query, status, snapshot.decisions, confidence, sortKey, sortDirection],
  )
  const activeItem = items.find((item) => item.id === activeId) ?? null
  const selectedVisible = selected.filter((itemId) => rows.some((row) => row.id === itemId))
  const allVisibleSelected = rows.length > 0 && rows.every((row) => selected.includes(row.id))
  const source = excerpts[lastControl]
  function runningNoteFor(name: ReviewQueueExcerpt) {
    if (name === 'speed') {
      const delay = reducedMotion ? 0 : STREAM_DELAY_MS[speed]
      return `speed is ${speed}, so ${delay} ms between steps`
    }
    if (name === 'chunk') {
      return `chunkSize is ${chunkSize}, so ${chunkSize} ${chunkSize === 1 ? 'character' : 'characters'} per step`
    }
    if (name === 'confidence') {
      if (confidence === 'high') return 'mode is high, so no score drops below 90%'
      if (confidence === 'low') return 'mode is low, so no score goes above 54%'
      return 'mode is mixed, so each row keeps its own score'
    }
    return failNext
      ? 'failRef is on, so the next suggestion stops here'
      : 'failRef is off, so this branch is skipped'
  }

  function isMarkedLine(name: ReviewQueueExcerpt, line: string) {
    const text = line.trim()
    if (name === 'speed') return text === 'return STREAM_DELAY_MS[speed]'
    if (name === 'chunk') return text.startsWith('await streamSuggestionChunks(')
    if (name === 'confidence') {
      if (confidence === 'high') return text.startsWith("if (mode === 'high')")
      if (confidence === 'low') return text.startsWith("if (mode === 'low')")
      return text === 'return base'
    }
    return text.startsWith('if (failRef.current)')
  }

  function announce(message: string) {
    announceGen.current += 1
    setAnnouncement(message)
    setAnnounceSeq(announceGen.current)
  }

  function writeSettings(next: {
    speed: Speed
    confidence: ConfidenceMode
    fail: boolean
    chunk: number
    data: ReviewQueueData
  }) {
    const search = serializeReviewQueueSearch(next)
    const url = new URL(window.location.href)
    url.search = search
    const href = `${url.pathname}${url.search}${url.hash}`
    const current = `${window.location.pathname}${window.location.search}${window.location.hash}`
    if (href !== current) window.history.replaceState(window.history.state, '', href)
  }

  function clearQueue() {
    request.current += 1
    setQuery('')
    setStatus('all')
    setSortKey('submitted')
    setSortDirection('asc')
    setSelected([])
    setActiveId(null)
    setSnapshot(emptySnapshot())
    setUndoStack([])
    setPhase('idle')
    setStreamed('')
    setSuggestion(null)
    setEditing(false)
    setEditCategory('')
    setEditNote('')
    editStarted.current = null
  }

  useEffect(() => {
    editingRef.current = editing
  }, [editing])

  useEffect(() => {
    failRef.current = failNext
  }, [failNext])

  useEffect(() => {
    const update = () => setReducedMotion(reviewPrefersReducedMotion())
    update()
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    media.addEventListener('change', update)
    const observer = new MutationObserver(update)
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion'] })
    return () => {
      media.removeEventListener('change', update)
      observer.disconnect()
    }
  }, [])

  useEffect(() => {
    writeSettings({ speed, confidence, fail: failNext, chunk: chunkSize, data })
  }, [speed, confidence, failNext, chunkSize, data])

  useEffect(() => () => {
    if (copyTimer.current) clearTimeout(copyTimer.current)
    if (linkTimer.current) clearTimeout(linkTimer.current)
  }, [])

  useEffect(() => {
    if (!activeItem || editingRef.current) return

    const ticket = ++request.current
    const startedAnnounce = announceGen.current
    const controller = new AbortController()
    const nextSuggestion = demoSuggestionFor(activeItem, confidence)

    const run = async () => {
      try {
        await waitForStream(0, controller.signal)
        if (ticket !== request.current) return
        setSuggestion(nextSuggestion)
        setStreamed('')
        setPhase('loading')
        await waitForStream(streamDelayMs(speed, reviewPrefersReducedMotion()) * 4, controller.signal)
        if (ticket !== request.current) return
        // excerpt:fail-start
        if (failRef.current) {
          setPhase('error')
          if (announceGen.current === startedAnnounce) {
            announce(`The suggestion for ${activeItem.merchant} failed. Retry, or turn the fail switch off.`)
          }
          return
        }
        // excerpt:fail-end

        const text = suggestionText(nextSuggestion)
        const delay = streamDelayMs(speed, reviewPrefersReducedMotion())
        if (delay === 0) {
          setStreamed(text)
        } else {
          setPhase('streaming')
          // excerpt:chunk-start
          await streamSuggestionChunks(text, chunkSize, delay, controller.signal, (chunk) => {
            if (ticket !== request.current) return
            setStreamed(chunk)
          })
          // excerpt:chunk-end
        }
        if (ticket !== request.current) return
        const person = needsPerson(nextSuggestion.confidence)
        setPhase(person ? 'needs-person' : 'ready')
        if (announceGen.current === startedAnnounce) {
          announce(
            person
              ? `Suggestion ready for ${activeItem.merchant}. Confidence ${formatConfidence(nextSuggestion.confidence)}. A person should decide.`
              : `Suggestion ready for ${activeItem.merchant}. ${nextSuggestion.category}, confidence ${formatConfidence(nextSuggestion.confidence)}.`,
          )
        }
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return
        throw error
      }
    }

    void run()
    return () => controller.abort()
  }, [activeItem, confidence, speed, chunkSize, reviewTicket])

  useEffect(() => {
    if (phase === 'error') retryRef.current?.focus()
  }, [phase])

  useEffect(() => {
    if (editing) editSelectRef.current?.focus()
  }, [editing])

  function remember(next: QueueSnapshot, message: string) {
    setUndoStack((stack) => [...stack, snapshot])
    setSnapshot(next)
    announce(message)
  }

  function decide(kind: Decision['kind'], edited?: { category: string; note: string }) {
    if (!suggestion || !activeItem) return
    const decision = decisionFromSuggestion(suggestion, kind, edited)
    remember(
      applyDecision(snapshot, decision),
      kind === 'accepted'
        ? `Accepted ${decision.category} for ${activeItem.merchant}.`
        : kind === 'edited'
          ? `Saved an edited category for ${activeItem.merchant}.`
          : `Dismissed the suggestion for ${activeItem.merchant}.`,
    )
    endEdit()
    queueMicrotask(() => undoRef.current?.focus())
  }

  function undo() {
    const previous = undoStack.at(-1)
    if (!previous) return
    const remaining = undoStack.length - 1
    setUndoStack((stack) => stack.slice(0, -1))
    setSnapshot(previous)
    announce('Undid the last decision.')
    if (remaining === 0) queueMicrotask(() => panelRef.current?.focus())
  }

  function toggleSort(nextKey: SortKey) {
    if (sortKey === nextKey) {
      setSortDirection((direction) => (direction === 'asc' ? 'desc' : 'asc'))
      return
    }
    setSortKey(nextKey)
    setSortDirection('asc')
  }

  function toggleSelected(itemId: string) {
    setSelected((current) => (
      current.includes(itemId) ? current.filter((id) => id !== itemId) : [...current, itemId]
    ))
  }

  function bulk(kind: 'accepted' | 'dismissed') {
    if (selectedVisible.length === 0) return
    if (kind === 'accepted') {
      const { accept, held } = demoPartitionBulkAccept(selectedVisible, confidence, snapshot.decisions, items)
      if (accept.length === 0) {
        announce('Those rows need a person. Review them one at a time.')
        return
      }
      remember(
        demoApplyBulkDecision(snapshot, accept, 'accepted', confidence, items),
        held.length
          ? `Accepted ${accept.length} selected ${accept.length === 1 ? 'row' : 'rows'}. ${held.length} still ${held.length === 1 ? 'needs' : 'need'} a person.`
          : `Accepted suggestions for ${accept.length} selected ${accept.length === 1 ? 'row' : 'rows'}.`,
      )
      setSelected((current) => current.filter((id) => !accept.includes(id)))
      return
    }
    remember(
      demoApplyBulkDecision(snapshot, selectedVisible, 'dismissed', confidence, items),
      `Dismissed suggestions for ${selectedVisible.length} selected ${selectedVisible.length === 1 ? 'row' : 'rows'}.`,
    )
    setSelected((current) => current.filter((id) => !selectedVisible.includes(id)))
  }

  function reviewRow(item: SampleItem) {
    setActiveId(item.id)
    setReviewTicket((ticket) => ticket + 1)
    setPhase('loading')
    setStreamed('')
    editStarted.current = null
    setEditing(false)
    queueMicrotask(() => {
      panelRef.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      panelRef.current?.focus({ preventScroll: true })
    })
  }

  function commitChunkDraft() {
    const next = clampChunkSize(Number(chunkDraft))
    setChunkSize(next)
    setChunkDraft(String(next))
    setLastControl('chunk')
  }

  function beginEdit() {
    if (!suggestion || !activeItem) return
    const decision = snapshot.decisions[activeItem.id]
    editStarted.current = { confidence, speed, chunkSize }
    setEditCategory(decision?.category ?? suggestion.category)
    setEditNote(decision?.note || suggestion.summary)
    setEditing(true)
  }

  function endEdit() {
    const started = editStarted.current
    editStarted.current = null
    setEditing(false)
    if (
      started
      && (started.confidence !== confidence || started.speed !== speed || started.chunkSize !== chunkSize)
    ) {
      setReviewTicket((ticket) => ticket + 1)
    }
  }

  function resetDemo() {
    setSpeed('default')
    setConfidence('mixed')
    setFailNext(false)
    failRef.current = false
    setChunkSize(DEFAULT_CHUNK_SIZE)
    setChunkDraft(String(DEFAULT_CHUNK_SIZE))
    setData('normal')
    setLastControl('speed')
    clearQueue()
    announce('Reset the sample queue.')
    queueMicrotask(() => resetRef.current?.focus())
  }

  function changeData(next: ReviewQueueData) {
    if (next === data) return
    setData(next)
    clearQueue()
    announce(next === 'worst' ? 'Showing the worst-case invented rows.' : 'Showing the normal invented rows.')
    queueMicrotask(() => {
      const selectedOption = dataRef.current?.querySelector<HTMLInputElement>('input:checked')
      selectedOption?.focus()
    })
  }

  async function copySource() {
    if (copyTimer.current) clearTimeout(copyTimer.current)
    try {
      await navigator.clipboard.writeText(source)
      setCopyState('copied')
      // raw: holds the confirmation long enough to read. Not motion, so reduced motion must not zero it.
      copyTimer.current = setTimeout(() => setCopyState('idle'), 1800)
    } catch {
      setCopyState('failed')
    }
  }

  async function copyLink() {
    if (linkTimer.current) clearTimeout(linkTimer.current)
    try {
      await navigator.clipboard.writeText(window.location.href)
      setLinkState('copied')
      // raw: holds the confirmation long enough to read. Not motion, so reduced motion must not zero it.
      linkTimer.current = setTimeout(() => setLinkState('idle'), 1800)
    } catch {
      setLinkState('failed')
    }
  }

  const shownPhase = activeItem ? phase : 'idle'
  const busy = shownPhase === 'loading' || shownPhase === 'streaming'
  const currentDecision = activeItem ? snapshot.decisions[activeItem.id] : undefined
  const canDecide = (shownPhase === 'ready' || shownPhase === 'needs-person') && !editing
  const activeVisible = Boolean(activeItem && rows.some((row) => row.id === activeItem.id))

  return (
    <section className={styles.demo} aria-labelledby={`${id}-title`} data-phase={shownPhase}>
      <header className={styles.header}>
        <div>
          <h2 id={`${id}-title`} className={styles.title}>Expense review</h2>
          <p className={styles.lede}>Select a row. Check the suggestion, then accept, edit, or dismiss it.</p>
        </div>
        <p className={styles.sample}>Sample data. Simulated AI.</p>
      </header>

      <div className={styles.stage}>
        <div className={styles.controls}>
          <div className={styles.control}>
            <span className={styles.controlLabel} id={`${id}-speed`}>Speed</span>
            <Segmented
              aria-labelledby={`${id}-speed`}
              value={speed}
              onValueChange={(value) => {
                setSpeed(value)
                setLastControl('speed')
              }}
            >
              <SegmentedOption value="slow">Slow</SegmentedOption>
              <SegmentedOption value="default">Default</SegmentedOption>
              <SegmentedOption value="fast">Fast</SegmentedOption>
            </Segmented>
          </div>
          <div className={styles.control}>
            <span className={styles.controlLabel} id={`${id}-confidence`}>Confidence</span>
            <Segmented
              aria-labelledby={`${id}-confidence`}
              value={confidence}
              onValueChange={(value) => {
                setConfidence(value)
                setLastControl('confidence')
              }}
            >
              <SegmentedOption value="mixed">Mixed</SegmentedOption>
              <SegmentedOption value="high">High</SegmentedOption>
              <SegmentedOption value="low">Low</SegmentedOption>
            </Segmented>
          </div>
          <div className={styles.control}>
            <span className={styles.controlLabel} id={`${id}-rows`}>Rows</span>
            <div ref={dataRef}>
              <Segmented
                aria-labelledby={`${id}-rows`}
                value={data}
                onValueChange={changeData}
              >
                <SegmentedOption value="normal">Normal</SegmentedOption>
                <SegmentedOption value="worst">Worst case</SegmentedOption>
              </Segmented>
            </div>
          </div>
          <label className={`${styles.control} ${styles.chunkControl}`}>
            <span className={styles.controlLabel}>Characters per step</span>
            <input
              className={styles.chunkInput}
              type="number"
              min={1}
              max={24}
              inputMode="numeric"
              value={chunkDraft}
              onChange={(event) => {
                setChunkDraft(event.currentTarget.value)
                setLastControl('chunk')
              }}
              onBlur={commitChunkDraft}
            />
          </label>
          <div className={styles.actionRow}>
            <label className={styles.failSwitch}>
              <input
                type="checkbox"
                checked={failNext}
                onChange={(event) => {
                  setFailNext(event.currentTarget.checked)
                  setLastControl('fail')
                }}
              />
              Fail the next suggestion
            </label>
            <Button ref={resetRef} size="sm" variant="secondary" onClick={resetDemo}>Reset</Button>
            <Button size="sm" variant="ghost" onClick={() => void copyLink()}>
              {linkState === 'copied' ? 'Copied' : linkState === 'failed' ? 'Copy failed' : 'Copy link'}
            </Button>
          </div>
          <Button
            size="sm"
            variant="secondary"
            className={styles.sourceToggle}
            aria-expanded={codeOpen}
            aria-controls={`${id}-source`}
            onClick={() => setCodeOpen((open) => !open)}
          >
            {codeOpen ? 'Hide the code' : 'Show the code'}
          </Button>
        </div>

        <div
          id={`${id}-source`}
          className={styles.sourceStack}
          data-open={codeOpen || undefined}
        >
          {REVIEW_QUEUE_EXCERPTS.map((name) => {
            const active = name === lastControl
            const lines = excerpts[name].split('\n')
            return (
              <div
                key={name}
                className={styles.sourcePanel}
                data-active={active || undefined}
                aria-hidden={active ? undefined : true}
                inert={active ? undefined : true}
              >
                <div className={styles.sourceHead}>
                  <p className={styles.sourceTitle}>{EXCERPT_LABEL[name]}</p>
                  <button
                    type="button"
                    className={styles.copyCode}
                    aria-label="Copy code"
                    tabIndex={active ? undefined : -1}
                    onClick={() => void copySource()}
                  >
                    <IconSwap swapped={copyState === 'copied'} from={<CopyIcon />} to={<CheckIcon />} />
                    <span>{copyState === 'copied' ? 'Copied' : copyState === 'failed' ? 'Copy failed' : 'Copy code'}</span>
                  </button>
                </div>
                <p className={styles.running}>{runningNoteFor(name)}</p>
                <pre
                  className={styles.sourceCode}
                  tabIndex={active ? 0 : -1}
                  role="group"
                  aria-label={`${EXCERPT_LABEL[name]}, typescript code`}
                >
                  <code>
                    {highlighted[name].map((tokens, index) => (
                      <span
                        key={index}
                        className={styles.sourceLine}
                        data-marked={isMarkedLine(name, lines[index] ?? '') || undefined}
                      >
                        {tokens.map((token, tokenIndex) => (
                          <span key={tokenIndex} style={token.style}>{token.text}</span>
                        ))}
                        {'\n'}
                      </span>
                    ))}
                  </code>
                </pre>
              </div>
            )
          })}
        </div>
      </div>

      <div className={styles.toolbar}>
        <label className={styles.field}>
          <span>Filter</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.currentTarget.value)}
            placeholder="Merchant or receipt line"
          />
        </label>
        <label className={styles.field}>
          <span>Show</span>
          <select value={status} onChange={(event) => setStatus(event.currentTarget.value as StatusFilter)}>
            {STATUS_FILTERS.map((value) => (
              <option key={value} value={value}>{statusLabel(value)}</option>
            ))}
          </select>
        </label>
        <div className={styles.bulk} role="group" aria-label="Bulk actions">
          <Button size="sm" variant="secondary" disabled={selectedVisible.length === 0} onClick={() => bulk('accepted')}>
            Accept selected
          </Button>
          <Button size="sm" variant="ghost" disabled={selectedVisible.length === 0} onClick={() => bulk('dismissed')}>
            Dismiss selected
          </Button>
        </div>
      </div>

      <div ref={panelRef} className={styles.panel} aria-busy={busy} tabIndex={-1}>
        {(!activeItem || !activeVisible) && rows.length === 0 && <p>Clear the filter to review a row.</p>}
        {(!activeItem || !activeVisible) && rows.length > 0 && <p>Select a row to stream a simulated suggestion.</p>}
        {activeItem && activeVisible && shownPhase === 'loading' && <p>Reading the sample receipt for {activeItem.merchant}…</p>}
        {activeItem && activeVisible && shownPhase === 'error' && (
          <div className={styles.error}>
            <p>The simulated suggestion failed. Nothing was saved.</p>
            <div className={styles.actions}>
              <Button ref={retryRef} size="sm" onClick={() => reviewRow(activeItem)}>Retry</Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  failRef.current = false
                  setFailNext(false)
                  reviewRow(activeItem)
                }}
              >
                Turn fail off
              </Button>
            </div>
          </div>
        )}
        {activeItem && activeVisible && suggestion && (shownPhase === 'streaming' || shownPhase === 'ready' || shownPhase === 'needs-person') && (
          <>
            <p className={styles.panelMeta}>
              <span>{activeItem.merchant}</span>
              <span>Confidence {formatConfidence(suggestion.confidence)}</span>
            </p>
            {shownPhase === 'needs-person' && (
              <p className={styles.needsPerson}>A person should decide. The confidence is below 70%.</p>
            )}
            <p className={styles.stream} aria-live="off">
              <span className={styles.streamSizer} aria-hidden="true">{suggestionText(suggestion)}</span>
              <span className={styles.streamText}>{streamed}</span>
            </p>
            <p className={styles.source}>Source: {suggestion.source}</p>
            {currentDecision && (
              <p className={styles.decision}>
                {statusLabel(currentDecision.kind)} · {currentDecision.category}
                {currentDecision.note ? ` · ${currentDecision.note}` : ''}
              </p>
            )}
            {editing ? (
              <form
                className={styles.edit}
                onSubmit={(event) => {
                  event.preventDefault()
                  decide('edited', { category: editCategory, note: editNote })
                }}
              >
                <label className={styles.field}>
                  <span>Category</span>
                  <select ref={editSelectRef} value={editCategory} onChange={(event) => setEditCategory(event.currentTarget.value)}>
                    {REVIEW_CATEGORIES.map((category) => <option key={category}>{category}</option>)}
                  </select>
                </label>
                <label className={styles.field}>
                  <span>Note</span>
                  <textarea
                    value={editNote}
                    onChange={(event) => setEditNote(event.currentTarget.value)}
                    rows={3}
                  />
                </label>
                <div className={styles.actions}>
                  <Button size="sm" type="submit">Save edit</Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      endEdit()
                      queueMicrotask(() => editButtonRef.current?.focus() ?? panelRef.current?.focus())
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            ) : (
              <div className={styles.actions}>
                <Button size="sm" disabled={!canDecide} onClick={() => decide('accepted')}>Accept</Button>
                <Button
                  ref={editButtonRef}
                  size="sm"
                  variant="secondary"
                  disabled={!canDecide}
                  onClick={beginEdit}
                >
                  Edit
                </Button>
                <Button size="sm" variant="ghost" disabled={!canDecide} onClick={() => decide('dismissed')}>Dismiss</Button>
                <Button ref={undoRef} size="sm" variant="ghost" disabled={undoStack.length === 0} onClick={undo}>Undo</Button>
              </div>
            )}
          </>
        )}
        {undoStack.length > 0 && (shownPhase === 'idle' || shownPhase === 'error' || shownPhase === 'loading' || !activeVisible) && (
          <div className={styles.actions}>
            <Button ref={undoRef} size="sm" variant="ghost" onClick={undo}>Undo</Button>
          </div>
        )}
      </div>

      <div className={styles.mobileTools}>
        <label className={styles.check}>
          <input
            type="checkbox"
            checked={allVisibleSelected}
            disabled={rows.length === 0}
            onChange={() => setSelected(allVisibleSelected ? [] : rows.map((row) => row.id))}
          />
          Select all visible rows
        </label>
        <label className={styles.field}>
          <span>Sort</span>
          <select
            value={`${sortKey}:${sortDirection}`}
            onChange={(event) => {
              const [nextKey, nextDirection] = event.currentTarget.value.split(':') as [SortKey, SortDirection]
              setSortKey(nextKey)
              setSortDirection(nextDirection)
            }}
          >
            <option value="merchant:asc">Merchant A to Z</option>
            <option value="merchant:desc">Merchant Z to A</option>
            <option value="amount:asc">Amount low to high</option>
            <option value="amount:desc">Amount high to low</option>
            <option value="submitted:asc">Submitted oldest</option>
            <option value="submitted:desc">Submitted newest</option>
          </select>
        </label>
      </div>

      <div className={styles.workspace}>
      {rows.length === 0 ? (
        <div className={styles.empty}>
          <p>No sample expenses match this filter.</p>
          <Button size="sm" variant="secondary" onClick={() => { setQuery(''); setStatus('all') }}>
            Clear filter
          </Button>
        </div>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table} data-demo-table="">
            <caption className={styles.caption}>Invented expenses waiting for a category</caption>
            <thead>
              <tr>
                <th scope="col">
                  <label className={styles.check}>
                    <input
                      type="checkbox"
                      checked={allVisibleSelected}
                      onChange={() => setSelected(allVisibleSelected ? [] : rows.map((row) => row.id))}
                    />
                    <span className={styles.srOnly}>Select all visible rows</span>
                  </label>
                </th>
                <th scope="col" aria-sort={sortKey === 'merchant' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'}>
                  <button type="button" onClick={() => toggleSort('merchant')}>Merchant</button>
                </th>
                <th scope="col" aria-sort={sortKey === 'amount' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'}>
                  <button type="button" onClick={() => toggleSort('amount')}>Amount</button>
                </th>
                <th scope="col" aria-sort={sortKey === 'submitted' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'}>
                  <button type="button" onClick={() => toggleSort('submitted')}>Submitted</button>
                </th>
                <th scope="col">Status</th>
                <th scope="col">Review</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((item) => {
                const rowStatus = demoItemStatus(item, snapshot.decisions, confidence)
                const decision = snapshot.decisions[item.id]
                return (
                  <tr key={item.id} data-active={item.id === activeId || undefined}>
                    <td>
                      <label className={styles.check}>
                        <input
                          type="checkbox"
                          checked={selected.includes(item.id)}
                          onChange={() => toggleSelected(item.id)}
                        />
                        <span className={styles.srOnly}>Select {item.merchant}</span>
                      </label>
                    </td>
                    <td>
                      <span className={styles.cellLabel}>Merchant</span>
                      <span className={styles.merchant}>{item.merchant}</span>
                      <span className={styles.receipt}>{receiptLabel(item)}</span>
                    </td>
                    <td>
                      <span className={styles.cellLabel}>Amount</span>
                      {formatAmount(item.amount)}
                    </td>
                    <td>
                      <span className={styles.cellLabel}>Submitted</span>
                      {item.submitted}
                    </td>
                    <td>
                      <span className={styles.cellLabel}>Status</span>
                      {decision ? `${statusLabel(rowStatus)} · ${decision.category}` : statusLabel(rowStatus)}
                    </td>
                    <td>
                      <Button
                        size="sm"
                        variant="secondary"
                        aria-pressed={item.id === activeId}
                        onClick={() => reviewRow(item)}
                      >
                        {item.id === activeId ? 'Reviewing' : 'Review'}
                      </Button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      </div>

      <p key={announceSeq} className={styles.live} role="status" aria-live="polite" aria-atomic="true">{announcement}</p>
    </section>
  )
}
