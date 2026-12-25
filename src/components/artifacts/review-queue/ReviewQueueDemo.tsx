'use client'

import { useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { CheckIcon, CopyIcon } from '@/components/ui/Icon'
import { IconSwap } from '@/components/ui/IconSwap'
import { Segmented, SegmentedOption } from '@/components/ui/Segmented'
import DisclosureSummary from '@/components/ui/DisclosureSummary'
import {
  DEFAULT_CHUNK_SIZE,
  REVIEW_CATEGORIES,
  applyDecision,
  clampChunkSize,
  decisionFromSuggestion,
  emptySnapshot,
  formatAmount,
  formatConfidence,
  reviewPrefersReducedMotion,
  STREAM_DELAY_MS,
  streamDelayMs,
  streamSuggestionChunks,
  waitForStream,
  type ConfidenceMode,
  type Decision,
  type QueueSnapshot,
  type Speed,
} from '@/lib/review-queue'
import {
  demoSuggestionFor,
  receiptLabel,
  serializeReviewQueueSearch,
  type ReviewQueueData,
} from '@/lib/review-queue-demo'
import {
  PILL_LABEL,
  flowItems,
  holdFor,
  isTypingTarget,
  nextUndecided,
  pillFor,
  policyFor,
  queueComplete,
  reviewedCount,
  shortcutFor,
  stepIndex,
  summarize,
} from '@/lib/review-queue-flow'
import { REVIEW_QUEUE_EXCERPTS, type ReviewQueueExcerpt } from '@/lib/review-queue-excerpts'
import type { CodeLines } from './highlight'
import { useReviewQueueBoot } from './ReviewQueueBoot'
import styles from './ReviewQueueDemo.module.css'

const EXCERPT_LABEL: Record<ReviewQueueExcerpt, string> = {
  speed: 'Delay for the current speed',
  chunk: 'Chunk call for the current size',
  confidence: 'Confidence and the needs-a-person rule',
  fail: 'Failure branch for the fail switch',
}

const SHORTCUTS: [string, string][] = [
  ['J / K', 'Next / previous'],
  ['A', 'Accept'],
  ['E', 'Edit'],
  ['D', 'Dismiss'],
  ['Z', 'Undo'],
]

type ReviewQueueDemoProps = {
  excerpts: Record<ReviewQueueExcerpt, string>
  highlighted: Record<ReviewQueueExcerpt, CodeLines>
}

type LastDecision = { itemId: string; kind: Decision['kind']; category: string }

export default function ReviewQueueDemo({ excerpts, highlighted }: ReviewQueueDemoProps) {
  const boot = useReviewQueueBoot()
  const id = useId()
  const [speed, setSpeed] = useState<Speed>(boot.speed)
  const [confidence, setConfidence] = useState<ConfidenceMode>(boot.confidence)
  const [failNext, setFailNext] = useState(boot.fail)
  const [chunkSize, setChunkSize] = useState(boot.chunk)
  const [chunkDraft, setChunkDraft] = useState(String(boot.chunk))
  const [data, setData] = useState<ReviewQueueData>(boot.data)
  const items = flowItems(data)
  const [activeId, setActiveId] = useState<string>(items[0]?.id ?? '')
  const [snapshot, setSnapshot] = useState<QueueSnapshot>(emptySnapshot)
  const [undoStack, setUndoStack] = useState<{ snapshot: QueueSnapshot; activeId: string }[]>([])
  const [lastDecision, setLastDecision] = useState<LastDecision | null>(null)
  const [phase, setPhase] = useState<'loading' | 'streaming' | 'ready' | 'error'>('ready')
  const [streamed, setStreamed] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const [editNote, setEditNote] = useState('')
  const [showSummary, setShowSummary] = useState(false)
  const [announcement, setAnnouncement] = useState('')
  const [announceSeq, setAnnounceSeq] = useState(0)
  const [reviewTicket, setReviewTicket] = useState(0)
  const [lastControl, setLastControl] = useState<ReviewQueueExcerpt>('speed')
  const [reducedMotion, setReducedMotion] = useState(false)
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle')
  const [linkState, setLinkState] = useState<'idle' | 'copied' | 'failed'>('idle')
  const request = useRef(0)
  const failRef = useRef(boot.fail)
  const interacted = useRef(false)
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const linkTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const editFirstRef = useRef<HTMLButtonElement>(null)
  const editButtonRef = useRef<HTMLButtonElement>(null)
  const confirmRef = useRef<HTMLButtonElement>(null)
  const paneRef = useRef<HTMLDivElement>(null)
  const startOverRef = useRef<HTMLButtonElement>(null)
  const queueRefs = useRef<Record<string, HTMLButtonElement | null>>({})

  const decisions = snapshot.decisions
  const activeIndex = Math.max(0, items.findIndex((item) => item.id === activeId))
  const activeItem = items[activeIndex] ?? items[0]
  const suggestion = activeItem ? demoSuggestionFor(activeItem, confidence) : null
  const hold = activeItem && suggestion ? holdFor(activeItem, suggestion) : null
  const currentDecision = activeItem ? decisions[activeItem.id] : undefined
  const reviewed = reviewedCount(items, decisions)
  const complete = queueComplete(items, decisions)
  const summaryVisible = complete && showSummary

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
    setAnnouncement(message)
    setAnnounceSeq((seq) => seq + 1)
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

  // Stream the reason in after the visitor moves to another receipt or changes a scenario.
  // On arrival the first suggestion is already there in full, so nothing waits on a stream.
  useEffect(() => {
    if (!activeItem || !suggestion) return
    if (!interacted.current && reviewTicket === 0 && !failRef.current) {
      setPhase('ready')
      setStreamed(null)
      return
    }
    const ticket = ++request.current
    const controller = new AbortController()
    const text = suggestion.summary
    const run = async () => {
      try {
        setStreamed('')
        setPhase('loading')
        await waitForStream(streamDelayMs(speed, reviewPrefersReducedMotion()) * 3, controller.signal)
        if (ticket !== request.current) return
        // excerpt:fail-start
        if (failRef.current) {
          setPhase('error')
          announce(`The suggestion for ${activeItem.merchant} failed. Retry, or turn the fail switch off.`)
          return
        }
        // excerpt:fail-end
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
        setPhase('ready')
        setStreamed(null)
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return
        throw error
      }
    }
    void run()
    return () => controller.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeItem?.id, confidence, speed, chunkSize, reviewTicket])

  useEffect(() => {
    if (editing) editFirstRef.current?.focus()
  }, [editing])

  useEffect(() => {
    if (summaryVisible) startOverRef.current?.focus({ preventScroll: true })
  }, [summaryVisible])

  function openReceipt(nextId: string, focusQueue = false) {
    interacted.current = true
    setActiveId(nextId)
    setEditing(false)
    setShowSummary(false)
    setReviewTicket((ticket) => ticket + 1)
    if (focusQueue) queueMicrotask(() => queueRefs.current[nextId]?.focus({ preventScroll: true }))
  }

  function move(delta: 1 | -1, focusQueue = false) {
    const next = items[stepIndex(items.length, activeIndex, delta)]
    if (!next) return
    openReceipt(next.id, focusQueue)
    announce(`Receipt ${items.indexOf(next) + 1} of ${items.length}: ${next.merchant}.`)
  }

  function decide(kind: Decision['kind'], category?: string) {
    if (!suggestion || !activeItem || phase === 'error') return
    const decision = decisionFromSuggestion(
      suggestion,
      kind,
      kind === 'edited' ? { category: category ?? suggestion.category, note: editNote || suggestion.summary } : undefined,
    )
    setUndoStack((stack) => [...stack, { snapshot, activeId: activeItem.id }])
    const nextSnapshot = applyDecision(snapshot, decision)
    setSnapshot(nextSnapshot)
    setLastDecision({ itemId: activeItem.id, kind, category: decision.category })
    setEditing(false)
    const verb = kind === 'accepted' ? 'Accepted' : kind === 'edited' ? 'Saved' : 'Dismissed'
    const what = kind === 'dismissed' ? `the suggestion for ${activeItem.merchant}` : `${decision.category} for ${activeItem.merchant}`
    if (queueComplete(items, nextSnapshot.decisions)) {
      setShowSummary(true)
      announce(`${verb} ${what}. All ${items.length} receipts are reviewed.`)
      return
    }
    const next = nextUndecided(items, nextSnapshot.decisions, activeItem.id)
    if (next) {
      interacted.current = true
      setActiveId(next)
      setReviewTicket((ticket) => ticket + 1)
    }
    announce(`${verb} ${what}. Press Z to undo.`)
  }

  function accept() {
    if (!activeItem || !suggestion) return
    if (phase !== 'ready') return
    if (currentDecision) {
      announce(`${activeItem.merchant} is already ${PILL_LABEL[currentDecision.kind].toLowerCase()}. Undo or edit it to change it.`)
      return
    }
    if (hold) {
      announce(`${hold.title}. ${hold.check}`)
      queueMicrotask(() => confirmRef.current?.focus({ preventScroll: true }))
      return
    }
    decide('accepted')
  }

  function beginEdit() {
    if (!suggestion || !activeItem || phase === 'error') return
    setEditNote(currentDecision?.note || suggestion.summary)
    setEditing(true)
  }

  function undo() {
    const previous = undoStack.at(-1)
    if (!previous) return
    setUndoStack((stack) => stack.slice(0, -1))
    setSnapshot(previous.snapshot)
    setLastDecision(null)
    setShowSummary(false)
    setEditing(false)
    interacted.current = true
    setActiveId(previous.activeId)
    setReviewTicket((ticket) => ticket + 1)
    announce('Undid the last decision.')
  }

  function startOver() {
    request.current += 1
    interacted.current = false
    setSnapshot(emptySnapshot())
    setUndoStack([])
    setLastDecision(null)
    setEditing(false)
    setShowSummary(false)
    setPhase('ready')
    setStreamed(null)
    setActiveId(items[0]?.id ?? '')
    announce('Started the sample queue over.')
    queueMicrotask(() => paneRef.current?.focus({ preventScroll: true }))
  }

  const keyHandler = useRef<(event: KeyboardEvent) => void>(() => {})
  useEffect(() => {
   keyHandler.current = (event: KeyboardEvent) => {
    if (event.defaultPrevented) return
    const target = event.target as HTMLElement | null
    if (!target) return
    // Leave keys alone while focus is somewhere else on the page, unless nothing has focus.
    const section = paneRef.current?.closest('section')
    const idle = target === document.body || target === document.documentElement
    if (!idle && section && !section.contains(target)) return
    if (isTypingTarget(target)) return
    const shortcut = shortcutFor(event.key, event)
    if (!shortcut) return
    const inQueue = Boolean(target.closest('[data-queue-list]'))
    if ((shortcut === 'next' || shortcut === 'prev') && inQueue && event.key.startsWith('Arrow')) return
    if (event.key.startsWith('Arrow') && target.closest('[role="radiogroup"]')) return
    event.preventDefault()
    if (shortcut === 'next') return move(1, inQueue)
    if (shortcut === 'prev') return move(-1, inQueue)
    if (shortcut === 'undo') return undo()
    if (summaryVisible) return
    if (shortcut === 'accept') return accept()
    if (shortcut === 'edit') return beginEdit()
    if (shortcut === 'dismiss') {
      if (phase !== 'ready') return
      decide('dismissed')
    }
   }
  })

  useEffect(() => {
    const listener = (event: KeyboardEvent) => keyHandler.current(event)
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [])

  function onQueueKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    const next = items[stepIndex(items.length, index, event.key === 'ArrowDown' ? 1 : -1)]
    if (next) openReceipt(next.id, true)
  }

  function commitChunkDraft() {
    const next = clampChunkSize(Number(chunkDraft))
    setChunkSize(next)
    setChunkDraft(String(next))
    setLastControl('chunk')
    interacted.current = true
    setReviewTicket((ticket) => ticket + 1)
  }

  function resetScenarios() {
    setSpeed('default')
    setConfidence('mixed')
    setFailNext(false)
    failRef.current = false
    setChunkSize(DEFAULT_CHUNK_SIZE)
    setChunkDraft(String(DEFAULT_CHUNK_SIZE))
    if (data !== 'normal') setData('normal')
    setLastControl('speed')
    startOver()
  }

  function changeData(next: ReviewQueueData) {
    if (next === data) return
    setData(next)
    const nextItems = flowItems(next)
    interacted.current = true
    setSnapshot(emptySnapshot())
    setUndoStack([])
    setLastDecision(null)
    setEditing(false)
    setShowSummary(false)
    setActiveId(nextItems[0]?.id ?? '')
    setReviewTicket((ticket) => ticket + 1)
    announce(next === 'worst' ? 'Showing the worst-case invented rows.' : 'Showing the normal invented rows.')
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

  const busy = phase === 'loading' || phase === 'streaming'
  const reasonText = streamed ?? suggestion?.summary ?? ''
  const outcome = summarize(items, decisions)
  const lastItem = lastDecision ? items.find((item) => item.id === lastDecision.itemId) : undefined
  const receiptLine = activeItem ? receiptLabel(activeItem) : ''
  const missingReceipt = Boolean(activeItem && !activeItem.receiptLine.trim())

  return (
    <section
      className={styles.demo}
      aria-labelledby={`${id}-title`}
      data-phase={phase}
    >
      <header className={styles.header}>
        <div className={styles.heading}>
          <h2 id={`${id}-title`} className={styles.title}>Expense review</h2>
          <p className={styles.lede}>
            Each receipt comes with a suggested category and the receipt line behind it. Accept it, edit it, or dismiss it.
          </p>
        </div>
        <p className={styles.sample}>Sample data. Simulated AI.</p>
      </header>

      <div className={styles.progress}>
        <p className={styles.progressText}>
          <strong>{reviewed} of {items.length} reviewed</strong>
          {!summaryVisible && activeItem && <span> · Receipt {activeIndex + 1} of {items.length}</span>}
        </p>
        <div className={styles.steps} aria-hidden="true">
          {items.map((item) => (
            <span
              key={item.id}
              className={styles.step}
              data-done={decisions[item.id] ? decisions[item.id].kind : undefined}
              data-current={!summaryVisible && item.id === activeItem?.id ? true : undefined}
            />
          ))}
        </div>
      </div>

      <div className={styles.workspace}>
        <nav className={styles.queue} aria-label="Receipts in this queue">
          <ul className={styles.queueList} data-queue-list>
            {items.map((item, index) => {
              const pill = pillFor(item, decisions, confidence)
              const decision = decisions[item.id]
              const current = !summaryVisible && item.id === activeItem?.id
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    ref={(node) => { queueRefs.current[item.id] = node }}
                    className={styles.queueItem}
                    aria-current={current ? 'true' : undefined}
                    onClick={() => openReceipt(item.id)}
                    onKeyDown={(event) => onQueueKeyDown(event, index)}
                  >
                    <span className={styles.queueTop}>
                      <span className={styles.queueMerchant}>{item.merchant}</span>
                      <span className={styles.queueAmount}>{formatAmount(item.amount)}</span>
                    </span>
                    <span className={styles.queueBottom}>
                      <span className={styles.queueLine}>{receiptLabel(item)}</span>
                      <span className={styles.pill} data-status={pill}>
                        {PILL_LABEL[pill]}{decision && decision.kind !== 'dismissed' ? ` · ${decision.category}` : ''}
                      </span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </nav>

        <div ref={paneRef} className={styles.pane} tabIndex={-1} aria-busy={busy}>
          {summaryVisible ? (
            <div className={styles.summary}>
              <p className={styles.eyebrow}>Queue finished</p>
              <h3 className={styles.paneTitle}>All {items.length} receipts reviewed</h3>
              <dl className={styles.totals}>
                <div><dt>Accepted</dt><dd>{outcome.accepted}</dd></div>
                <div><dt>Edited</dt><dd>{outcome.edited}</dd></div>
                <div><dt>Dismissed</dt><dd>{outcome.dismissed}</dd></div>
              </dl>
              <ul className={styles.outcomeList}>
                {items.map((item) => {
                  const decision = decisions[item.id]
                  if (!decision) return null
                  return (
                    <li key={item.id}>
                      <span className={styles.outcomeMerchant}>{item.merchant}</span>
                      <span className={styles.pill} data-status={decision.kind}>
                        {PILL_LABEL[decision.kind]}{decision.kind !== 'dismissed' ? ` · ${decision.category}` : ''}
                      </span>
                    </li>
                  )
                })}
              </ul>
              <div className={styles.actions}>
                <Button ref={startOverRef} onClick={startOver}>Start over</Button>
                <Button variant="ghost" disabled={undoStack.length === 0} onClick={undo}>Undo last decision</Button>
              </div>
            </div>
          ) : activeItem && suggestion ? (
            <>
              <div className={styles.receipt} aria-label={`Receipt from ${activeItem.merchant}`}>
                <div className={styles.receiptHead}>
                  <div>
                    <p className={styles.eyebrow}>Receipt {activeIndex + 1} of {items.length}</p>
                    <h3 className={styles.paneTitle}>{activeItem.merchant}</h3>
                  </div>
                  <p className={styles.amount}>{formatAmount(activeItem.amount)}</p>
                </div>
                <p className={styles.receiptMeta}>Submitted {activeItem.submitted}</p>
                <p className={styles.evidence} data-missing={missingReceipt || undefined}>
                  <span className={styles.evidenceLabel}>Receipt line</span>
                  <mark className={styles.mark}>{missingReceipt ? 'No receipt line on this receipt' : receiptLine}</mark>
                </p>
                <p className={styles.policy}>
                  <span className={styles.evidenceLabel}>Policy</span>
                  {policyFor(activeItem)}
                </p>
              </div>

              <div className={styles.suggestion}>
                <div className={styles.suggestionHead}>
                  <p className={styles.eyebrow}>AI suggestion</p>
                  <span className={styles.confidence} data-low={hold ? true : undefined}>
                    Confidence {formatConfidence(suggestion.confidence)}
                  </span>
                </div>
                {phase === 'error' ? (
                  <div className={styles.error}>
                    <p>The simulated suggestion failed. Nothing was saved.</p>
                    <div className={styles.actions}>
                      <Button size="sm" onClick={() => { interacted.current = true; setReviewTicket((t) => t + 1) }}>Retry</Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          failRef.current = false
                          setFailNext(false)
                          interacted.current = true
                          setReviewTicket((t) => t + 1)
                        }}
                      >
                        Turn fail off
                      </Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <p className={styles.proposed}>
                      <span className={styles.evidenceLabel}>Proposed category</span>
                      <span className={styles.category}>{busy && phase === 'loading' ? 'Reading the receipt…' : suggestion.category}</span>
                    </p>
                    <p className={styles.reason}>
                      <span className={styles.streamSizer} aria-hidden="true">{suggestion.summary}</span>
                      <span className={styles.streamText}>{phase === 'loading' ? '' : reasonText}</span>
                    </p>
                  </>
                )}
              </div>

              {currentDecision && (
                <p className={styles.decisionNote}>
                  You marked this receipt <strong>{PILL_LABEL[currentDecision.kind]}</strong>
                  {currentDecision.kind !== 'dismissed' ? <> as <strong>{currentDecision.category}</strong></> : null}.
                  Pick another receipt, or undo to change it.
                </p>
              )}

              {hold && !currentDecision && phase !== 'error' && (
                <div className={styles.hold} role="note">
                  <p className={styles.holdTitle}>{hold.title}</p>
                  <p className={styles.holdDetail}>{hold.detail}</p>
                  <p className={styles.holdCheck}><strong>What to check:</strong> {hold.check}</p>
                </div>
              )}

              {editing && phase !== 'error' ? (
                <div className={styles.edit}>
                  <p className={styles.editLabel} id={`${id}-edit`}>
                    {hold ? 'Confirm or change the category. Picking one saves it.' : 'Pick the right category. Picking one saves it.'}
                  </p>
                  <div className={styles.chips} role="group" aria-labelledby={`${id}-edit`}>
                    {REVIEW_CATEGORIES.map((category, index) => (
                      <button
                        key={category}
                        type="button"
                        ref={index === 0 ? editFirstRef : undefined}
                        className={styles.chip}
                        data-suggested={category === suggestion.category || undefined}
                        onClick={() => {
                          if (hold && category === suggestion.category && !currentDecision) decide('accepted')
                          else decide('edited', category)
                        }}
                      >
                        {category}
                        {category === suggestion.category && <span className={styles.chipTag}>Suggested</span>}
                      </button>
                    ))}
                  </div>
                  <label className={styles.noteField}>
                    <span>Note (optional)</span>
                    <input
                      type="text"
                      value={editNote}
                      onChange={(event) => setEditNote(event.currentTarget.value)}
                    />
                  </label>
                  <div className={styles.actions}>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setEditing(false)
                        queueMicrotask(() => editButtonRef.current?.focus())
                      }}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <div className={styles.actions}>
                  {hold && !currentDecision ? (
                    <>
                      <Button
                        ref={confirmRef}
                        disabled={phase !== 'ready'}
                        onClick={beginEdit}
                      >
                        Review category
                      </Button>
                      <Button
                        variant="secondary"
                        disabled
                        aria-describedby={`${id}-held`}
                        className={styles.heldButton}
                      >
                        Accept held
                      </Button>
                      <span id={`${id}-held`} className={styles.srOnly}>{hold.title}</span>
                    </>
                  ) : (
                    <Button disabled={phase !== 'ready' || Boolean(currentDecision)} onClick={accept}>Accept</Button>
                  )}
                  {!(hold && !currentDecision) && (
                    <Button ref={editButtonRef} variant="secondary" disabled={phase !== 'ready'} onClick={beginEdit}>Edit</Button>
                  )}
                  <Button variant="ghost" disabled={phase !== 'ready'} onClick={() => decide('dismissed')}>Dismiss</Button>
                  <Button variant="ghost" disabled={undoStack.length === 0} onClick={undo}>Undo</Button>
                </div>
              )}

              {lastDecision && lastItem && undoStack.length > 0 && (
                <div className={styles.undoBar}>
                  <span>
                    {lastDecision.kind === 'accepted' && `Accepted ${lastDecision.category} for ${lastItem.merchant}.`}
                    {lastDecision.kind === 'edited' && `Saved ${lastDecision.category} for ${lastItem.merchant}.`}
                    {lastDecision.kind === 'dismissed' && `Dismissed the suggestion for ${lastItem.merchant}.`}
                  </span>
                  <button type="button" className={styles.undoLink} onClick={undo}>Undo <kbd>Z</kbd></button>
                </div>
              )}
            </>
          ) : null}
        </div>
      </div>

      {complete && !summaryVisible && (
        <div className={styles.actions}>
          <Button size="sm" variant="secondary" onClick={() => setShowSummary(true)}>See summary</Button>
        </div>
      )}

      <ul className={styles.shortcuts} aria-label="Keyboard shortcuts">
        {SHORTCUTS.map(([key, label]) => (
          <li key={key}><kbd>{key}</kbd> {label}</li>
        ))}
      </ul>

      <details className={styles.drawer}>
        <DisclosureSummary>Test scenarios &amp; live code</DisclosureSummary>
        <div className={styles.drawerBody}>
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
              <Segmented
                aria-labelledby={`${id}-rows`}
                value={data}
                onValueChange={changeData}
              >
                <SegmentedOption value="normal">Normal</SegmentedOption>
                <SegmentedOption value="worst">Worst case</SegmentedOption>
              </Segmented>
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
                    failRef.current = event.currentTarget.checked
                    setLastControl('fail')
                  }}
                />
                Fail the next suggestion
              </label>
              <Button size="sm" variant="secondary" onClick={resetScenarios}>Reset</Button>
              <Button size="sm" variant="ghost" onClick={() => void copyLink()}>
                {linkState === 'copied' ? 'Copied' : linkState === 'failed' ? 'Copy failed' : 'Copy link'}
              </Button>
            </div>
          </div>

          <div className={styles.sourceStack}>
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
      </details>

      <p key={announceSeq} className={styles.live} role="status" aria-live="polite" aria-atomic="true">{announcement}</p>
    </section>
  )
}

