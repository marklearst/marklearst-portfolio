'use client'

import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Segmented, SegmentedOption } from '@/components/ui/Segmented'
import {
  DEFAULT_CHUNK_SIZE,
  SAMPLE_ITEMS,
  applyBulkDecision,
  applyDecision,
  clampChunkSize,
  decisionFromSuggestion,
  emptySnapshot,
  formatAmount,
  formatConfidence,
  itemStatus,
  needsPerson,
  partitionBulkAccept,
  statusLabel,
  streamChunks,
  streamDelayMs,
  waitForStream,
  suggestionFor,
  suggestionText,
  visibleItems,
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
import styles from './ReviewQueueDemo.module.css'

const STATUS_FILTERS: StatusFilter[] = ['all', 'open', 'needs-person', 'accepted', 'edited', 'dismissed']
const CATEGORIES = ['Office supplies', 'Travel', 'Meals', 'Shipping', 'Equipment', 'Uncategorized']

function reducedMotionActive() {
  if (typeof document === 'undefined') return false
  return document.documentElement.dataset.motion === 'reduced'
    || window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export default function ReviewQueueDemo() {
  const id = useId()
  const [speed, setSpeed] = useState<Speed>('default')
  const [confidence, setConfidence] = useState<ConfidenceMode>('mixed')
  const [failNext, setFailNext] = useState(false)
  const [chunkSize, setChunkSize] = useState(DEFAULT_CHUNK_SIZE)
  const [chunkDraft, setChunkDraft] = useState(String(DEFAULT_CHUNK_SIZE))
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
  const request = useRef(0)
  const announceGen = useRef(0)
  const retryRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const editSelectRef = useRef<HTMLSelectElement>(null)
  const editButtonRef = useRef<HTMLButtonElement>(null)
  const undoRef = useRef<HTMLButtonElement>(null)
  const editingRef = useRef(false)
  const failRef = useRef(false)
  const editStarted = useRef<{ confidence: ConfidenceMode; speed: Speed; chunkSize: number } | null>(null)

  const rows = useMemo(
    () => visibleItems(SAMPLE_ITEMS, query, status, snapshot.decisions, confidence, sortKey, sortDirection),
    [query, status, snapshot.decisions, confidence, sortKey, sortDirection],
  )
  const activeItem = SAMPLE_ITEMS.find((item) => item.id === activeId) ?? null
  const selectedVisible = selected.filter((itemId) => rows.some((row) => row.id === itemId))
  const allVisibleSelected = rows.length > 0 && rows.every((row) => selected.includes(row.id))

  function announce(message: string) {
    announceGen.current += 1
    setAnnouncement(message)
    setAnnounceSeq(announceGen.current)
  }

  useEffect(() => {
    editingRef.current = editing
  }, [editing])

  useEffect(() => {
    failRef.current = failNext
  }, [failNext])

  useEffect(() => {
    if (!activeItem || editingRef.current) return

    const ticket = ++request.current
    const startedAnnounce = announceGen.current
    const controller = new AbortController()
    const nextSuggestion = suggestionFor(activeItem, confidence)

    const run = async () => {
      try {
        await waitForStream(0, controller.signal)
        if (ticket !== request.current) return
        setSuggestion(nextSuggestion)
        setStreamed('')
        setPhase('loading')
        await waitForStream(streamDelayMs(speed, reducedMotionActive()) * 4, controller.signal)
        if (ticket !== request.current) return
        if (failRef.current) {
          setPhase('error')
          if (announceGen.current === startedAnnounce) {
            announce(`The suggestion for ${activeItem.merchant} failed. Retry, or turn the fail switch off.`)
          }
          return
        }

        const text = suggestionText(nextSuggestion)
        const chunks = streamChunks(text, chunkSize)
        const delay = streamDelayMs(speed, reducedMotionActive())
        if (delay === 0) {
          setStreamed(text)
        } else {
          setPhase('streaming')
          for (const chunk of chunks) {
            if (ticket !== request.current) return
            setStreamed(chunk)
            await waitForStream(delay, controller.signal)
          }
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
      const { accept, held } = partitionBulkAccept(selectedVisible, confidence, snapshot.decisions)
      if (accept.length === 0) {
        announce('Those rows need a person. Review them one at a time.')
        return
      }
      remember(
        applyBulkDecision(snapshot, accept, 'accepted', confidence),
        held.length
          ? `Accepted ${accept.length} selected ${accept.length === 1 ? 'row' : 'rows'}. ${held.length} still ${held.length === 1 ? 'needs' : 'need'} a person.`
          : `Accepted suggestions for ${accept.length} selected ${accept.length === 1 ? 'row' : 'rows'}.`,
      )
      setSelected((current) => current.filter((id) => !accept.includes(id)))
      return
    }
    remember(
      applyBulkDecision(snapshot, selectedVisible, 'dismissed', confidence),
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

      <div className={styles.conditions}>
        <Segmented aria-label="Suggestion speed" value={speed} onValueChange={setSpeed}>
          <SegmentedOption value="slow">Slow</SegmentedOption>
          <SegmentedOption value="default">Default</SegmentedOption>
          <SegmentedOption value="fast">Fast</SegmentedOption>
        </Segmented>
        <Segmented aria-label="Confidence level" value={confidence} onValueChange={setConfidence}>
          <SegmentedOption value="mixed">Mixed</SegmentedOption>
          <SegmentedOption value="high">High</SegmentedOption>
          <SegmentedOption value="low">Low</SegmentedOption>
        </Segmented>
        <label className={styles.failSwitch}>
          <input
            type="checkbox"
            checked={failNext}
            onChange={(event) => setFailNext(event.currentTarget.checked)}
          />
          Fail the next suggestion
        </label>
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
            <p className={styles.stream} aria-live="off">{streamed}</p>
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
                    {CATEGORIES.map((category) => <option key={category}>{category}</option>)}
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
                const rowStatus = itemStatus(item, snapshot.decisions, confidence)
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
                      <span className={styles.receipt}>{item.receiptLine}</span>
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

      <details className={styles.liveCode}>
        <summary>Change the stream chunk size</summary>
        <label className={styles.field}>
          <span>Characters per step</span>
          <input
            type="number"
            min={1}
            max={24}
            value={chunkDraft}
            onChange={(event) => setChunkDraft(event.currentTarget.value)}
            onBlur={commitChunkDraft}
          />
        </label>
        <p>This value is the same <code>chunkSize</code> the running demo uses. The next suggestion streams in steps of that length.</p>
      </details>

      <p key={announceSeq} className={styles.live} role="status" aria-live="polite" aria-atomic="true">{announcement}</p>
    </section>
  )
}
