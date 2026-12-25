'use client'

import { useEffect, useEffectEvent, useRef, useState } from 'react'
import {
  DEFAULT_CHUNK_SIZE,
  formatConfidence,
  needsPerson,
  reviewPrefersReducedMotion,
  streamDelayMs,
  streamSuggestionChunks,
  suggestionText,
  waitForStream,
} from '@/lib/review-queue'
import {
  applyHomeReviewChunk,
  beginHomeReviewEdit,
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

export default function HomeReviewDemo({ active }: { active: boolean }) {
  const [session, setSession] = useState<HomeReviewSession>(createHomeReviewSession)
  const [announcement, setAnnouncement] = useState('')
  const [announceSeq, setAnnounceSeq] = useState(0)
  const request = useRef(0)
  const cardRef = useRef<HTMLDivElement>(null)
  const editSelectRef = useRef<HTMLSelectElement>(null)
  const editButtonRef = useRef<HTMLButtonElement>(null)
  const undoRef = useRef<HTMLButtonElement>(null)
  const startAgainRef = useRef<HTMLButtonElement>(null)
  const wasEditing = useRef(false)
  const readSession = useEffectEvent(() => session)

  // Leaving the tab stops a stream. Adjust during render so coming back does not start it again.
  if (!active && session.phase === 'streaming') {
    setSession(settleHomeReviewStream(session))
  }

  function announce(message: string) {
    if (!message) return
    setAnnouncement(message)
    setAnnounceSeq((value) => value + 1)
  }

  useEffect(() => {
    if (!active || session.phase !== 'streaming') return

    const ticket = ++request.current
    const controller = new AbortController()
    const item = homeReviewItem(readSession())
    const suggestion = homeReviewSuggestion(readSession())
    if (!item || !suggestion) return

    const run = async () => {
      try {
        const delay = streamDelayMs('default', reviewPrefersReducedMotion())
        await waitForStream(delay * 4, controller.signal)
        if (ticket !== request.current) return
        const text = suggestionText(suggestion)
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
              ? `Suggestion ready for ${readyItem.merchant}. Confidence ${formatConfidence(current.confidence)}. A person should decide.`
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

  function decide(kind: 'accepted' | 'edited' | 'dismissed') {
    const next = decideHomeReview(
      session,
      kind,
      kind === 'edited' ? { category: session.editCategory, note: session.editNote } : undefined,
    )
    if (!next.announcement) return
    setSession(next.session)
    announce(next.announcement)
    queueMicrotask(() => {
      if (next.session.phase === 'done') startAgainRef.current?.focus()
      else cardRef.current?.focus()
    })
  }

  function undo() {
    const next = undoHomeReview(session)
    if (!next.announcement) return
    request.current += 1
    setSession(next.session)
    announce(next.announcement)
    queueMicrotask(() => cardRef.current?.focus())
  }

  return (
    <>
      <HomeReviewCard
        session={session}
        cardRef={cardRef}
        editSelectRef={editSelectRef}
        editButtonRef={editButtonRef}
        undoRef={undoRef}
        startAgainRef={startAgainRef}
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
          setSession(restartHomeReview())
          announce('The first sample suggestion is ready.')
          queueMicrotask(() => cardRef.current?.focus())
        }}
      />
      <p key={announceSeq} className={styles.live} role='status' aria-live='polite' aria-atomic='true'>
        {announcement}
      </p>
    </>
  )
}
