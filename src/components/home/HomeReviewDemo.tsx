'use client'

import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { durationMs, easing } from '@/lib/motion-tokens'
import {
  DEFAULT_CHUNK_SIZE,
  formatConfidence,
  needsPerson,
  reviewPrefersReducedMotion,
  streamDelayMs,
  streamSuggestionChunks,
  waitForStream,
} from '@/lib/review-queue'
import {
  applyHomeReviewChunk,
  beginHomeReviewEdit,
  beginHomeReviewReason,
  cancelHomeReviewEdit,
  completeHomeReviewStream,
  createHomeReviewSession,
  decideHomeReview,
  homeReviewItem,
  homeReviewSuggestion,
  restartHomeReview,
  setHomeReviewEdit,
  settleHomeReviewStream,
  undoHomeReview,
  type HomeReviewSession,
} from '@/lib/home-review'
import HomeReviewCard from './HomeReviewCard'
import styles from './HomeReviewCard.module.css'

type Flight = {
  node: HTMLElement
  animation: Animation
}

function place(node: HTMLElement, rect: DOMRect) {
  node.style.left = `${rect.left}px`
  node.style.top = `${rect.top}px`
  node.style.width = `${rect.width}px`
  node.style.height = `${rect.height}px`
}

export default function HomeReviewDemo({ active }: { active: boolean }) {
  const [session, setSession] = useState<HomeReviewSession>(createHomeReviewSession)
  const [announcement, setAnnouncement] = useState('')
  const request = useRef(0)
  const cardRef = useRef<HTMLDivElement>(null)
  const receiptRef = useRef<HTMLElement>(null)
  const editSelectRef = useRef<HTMLSelectElement>(null)
  const editButtonRef = useRef<HTMLButtonElement>(null)
  const undoRef = useRef<HTMLButtonElement>(null)
  const startAgainRef = useRef<HTMLButtonElement>(null)
  const slotRefs = useRef<Record<string, HTMLLIElement | null>>({})
  const flight = useRef<Flight | null>(null)
  const wasEditing = useRef(false)
  const readSession = useEffectEvent(() => session)

  // Leaving the tab stops a stream. Adjust during render so coming back does not start it again.
  if (!active && (session.phase === 'streaming' || session.phase === 'reading')) {
    setSession(settleHomeReviewStream(session))
  }

  function announce(message: string) {
    if (!message) return
    setAnnouncement((current) => {
      if (current === message) {
        queueMicrotask(() => setAnnouncement(message))
        return ''
      }
      return message
    })
  }

  function visibleFlightTarget(id: string) {
    const slot = slotRefs.current[id]
    if (slot && slot.getClientRects().length > 0 && slot.offsetWidth > 2 && slot.offsetHeight > 2) {
      return slot
    }
    const counter = cardRef.current?.querySelector('[data-review-counter]')
    if (counter instanceof HTMLElement) return counter
    const receipt = cardRef.current?.querySelector(`[data-receipt="${id}"]`)
    return receipt instanceof HTMLElement ? receipt : null
  }

  function currentFlightRect() {
    return flight.current?.node.getBoundingClientRect() ?? null
  }

  function stopFlight() {
    const rect = currentFlightRect()
    flight.current?.animation.cancel()
    flight.current?.node.remove()
    flight.current = null
    return rect
  }

  function fly(source: HTMLElement, from: DOMRect, to: DOMRect, fadeOut: boolean) {
    const duration = durationMs('--duration-handoff')
    if (!duration || reviewPrefersReducedMotion()) return
    stopFlight()
    const node = source.cloneNode(true) as HTMLElement
    node.classList.add(styles.flight)
    node.setAttribute('aria-hidden', 'true')
    node.removeAttribute('data-receipt')
    place(node, from)
    document.body.appendChild(node)
    const dx = to.left - from.left
    const dy = to.top - from.top
    const sx = to.width / Math.max(from.width, 1)
    const sy = to.height / Math.max(from.height, 1)
    const animation = node.animate(
      [
        { transform: 'translate(0, 0) scale(1, 1)', opacity: fadeOut ? 1 : 0.35 },
        { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, opacity: fadeOut ? 0.2 : 1 },
      ],
      { duration, easing: easing('--semantic-easing-enter'), fill: 'both' },
    )
    flight.current = { node, animation }
    void animation.finished.then(() => {
      if (flight.current?.animation === animation) {
        node.remove()
        flight.current = null
      }
    }, () => {})
  }

  function arrive(node: HTMLElement | null) {
    const duration = durationMs('--duration-handoff')
    if (!node || !duration || reviewPrefersReducedMotion()) return
    node.animate(
      [
        { opacity: 0.35, transform: 'translateY(0) scale(1, 1)' },
        { opacity: 1, transform: 'translateY(0) scale(1, 1)' },
      ],
      { duration, easing: easing('--semantic-easing-enter') },
    )
  }

  useEffect(() => {
    if (!active || (session.phase !== 'reading' && session.phase !== 'streaming')) return

    const ticket = ++request.current
    const controller = new AbortController()
    const suggestion = homeReviewSuggestion(readSession())
    if (!suggestion) return

    const run = async () => {
      try {
        const reduced = reviewPrefersReducedMotion()
        const delay = streamDelayMs('default', reduced)
        if (readSession().phase === 'reading') {
          await waitForStream(delay * 4, controller.signal)
          if (ticket !== request.current) return
          if (reduced) {
            setSession((current) => completeHomeReviewStream(beginHomeReviewReason(current)).session)
            const item = homeReviewItem(readSession())
            if (item) {
              announce(
                needsPerson(suggestion.confidence)
                  ? `Suggestion ready for ${item.merchant}. Low confidence ${formatConfidence(suggestion.confidence)}. A person should decide.`
                  : `Suggestion ready for ${item.merchant}. ${suggestion.category}, confidence ${formatConfidence(suggestion.confidence)}.`,
              )
            }
            return
          }
          setSession((current) => beginHomeReviewReason(current))
          return
        }
        if (ticket !== request.current) return
        const text = suggestion.summary
        if (delay === 0) {
          setSession((current) => applyHomeReviewChunk(current, text))
        } else {
          await streamSuggestionChunks(text, DEFAULT_CHUNK_SIZE, delay, controller.signal, (chunk) => {
            if (ticket !== request.current) return
            setSession((current) => applyHomeReviewChunk(current, chunk))
          })
        }
        if (ticket !== request.current) return
        const current = homeReviewSuggestion(readSession())
        const readyItem = homeReviewItem(readSession())
        setSession((value) => completeHomeReviewStream(value).session)
        if (current && readyItem) {
          announce(
            needsPerson(current.confidence)
              ? `Suggestion ready for ${readyItem.merchant}. Low confidence ${formatConfidence(current.confidence)}. A person should decide.`
              : `Suggestion ready for ${readyItem.merchant}. ${current.category}, confidence ${formatConfidence(current.confidence)}.`,
          )
        }
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return
        throw error
      }
    }

    void run()
    return () => {
      request.current += 1
      controller.abort()
    }
  }, [active, session.phase, session.index])

  useEffect(() => {
    if (session.editing) editSelectRef.current?.focus()
    else if (wasEditing.current) editButtonRef.current?.focus()
    wasEditing.current = session.editing
  }, [session.editing])

  useEffect(() => () => {
    flight.current?.animation.cancel()
    flight.current?.node.remove()
    flight.current = null
  }, [])

  function decide(kind: 'accepted' | 'edited' | 'dismissed') {
    const item = homeReviewItem(session)
    const source = receiptRef.current
    const interrupted = stopFlight()
    const from = interrupted ?? source?.getBoundingClientRect()
    const next = decideHomeReview(
      session,
      kind,
      kind === 'edited' ? { category: session.editCategory, note: session.editNote } : undefined,
    )
    if (!next.announcement || !item || !source || !from) return
    const snapshot = source.cloneNode(true) as HTMLElement
    setSession(next.session)
    announce(next.announcement)
    queueMicrotask(() => {
      const slot = visibleFlightTarget(item.id)
      if (slot) fly(snapshot, from, slot.getBoundingClientRect(), true)
      arrive(receiptRef.current)
      if (next.session.phase === 'done') startAgainRef.current?.focus()
      else cardRef.current?.focus()
    })
  }

  function undo() {
    const previous = session.undoStack.at(-1)
    const item = previous ? homeReviewItem({ ...session, index: previous.index, phase: previous.phase === 'done' ? 'ready' : previous.phase }) : null
    const interrupted = stopFlight()
    const slot = item ? visibleFlightTarget(item.id) : null
    const from = interrupted ?? (slot ? slot.getBoundingClientRect() : undefined)
    const next = undoHomeReview(session)
    if (!next.announcement) return
    request.current += 1
    setSession(next.session)
    announce(next.announcement)
    queueMicrotask(() => {
      const receipt = receiptRef.current
      if (from && receipt) fly(receipt, from, receipt.getBoundingClientRect(), false)
      else arrive(receipt)
      cardRef.current?.focus()
    })
  }

  return (
    <>
      <HomeReviewCard
        session={session}
        cardRef={cardRef}
        receiptRef={receiptRef}
        editSelectRef={editSelectRef}
        editButtonRef={editButtonRef}
        undoRef={undoRef}
        startAgainRef={startAgainRef}
        slotRef={(id, node) => { slotRefs.current[id] = node }}
        onAccept={() => decide('accepted')}
        onEdit={() => setSession((current) => beginHomeReviewEdit(current))}
        onDismiss={() => decide('dismissed')}
        onUndo={undo}
        onSaveEdit={() => decide('edited')}
        onCancelEdit={() => {
          setSession((current) => cancelHomeReviewEdit(current))
        }}
        onEditCategory={(value) => setSession((current) => setHomeReviewEdit(current, { category: value }))}
        onEditNote={(value) => setSession((current) => setHomeReviewEdit(current, { note: value }))}
        onStartAgain={() => {
          request.current += 1
          stopFlight()
          setSession(restartHomeReview())
          announce('The first sample suggestion is ready.')
          queueMicrotask(() => cardRef.current?.focus())
        }}
      />
      <p className={styles.live} role='status' aria-live='polite' aria-atomic='true'>
        {announcement}
      </p>
    </>
  )
}
