'use client'

import { useEffect, useRef, useState, type CSSProperties } from 'react'
import {
  BRAND_COPY,
  BRAND_IDS,
  BRAND_TOKENS,
  buildDemoStyle,
  type BrandId,
} from '@/lib/brand-themes/tokens'
import { createSpring } from '@/lib/spring'
import { durationMs } from '@/lib/motion-tokens'
import {
  createHomeReviewSession,
  decideHomeReview,
  homeReviewItem,
  homeReviewSuggestion,
  restartHomeReview,
  settleHomeReviewStream,
  undoHomeReview,
  type HomeReviewSession,
} from '@/lib/home-review'
import { formatAmount, formatConfidence } from '@/lib/review-queue'
import styles from './ArtifactMicroPreview.module.css'

/** A small working piece of each artifact, so the card shows the thing instead of a thumbnail. */
export default function ArtifactMicroPreview({ slug }: { slug: string }) {
  if (slug === 'same-parts-three-brands') return <BrandSwitchPreview />
  if (slug === 'interruptible-motion') return <SpringDotPreview />
  if (slug === 'ai-review-queue') return <ReviewPillPreview />
  return <span className={styles.fallback} aria-hidden='true' />
}

function BrandSwitchPreview() {
  const [brand, setBrand] = useState<BrandId>(BRAND_IDS[0])
  const { vars } = buildDemoStyle(brand, null)
  const copy = BRAND_COPY[brand]
  return (
    <div className={styles.brands}>
      <div className={styles.brandChoices} role='group' aria-label='Preview a brand'>
        {BRAND_IDS.map(id => (
          <button
            key={id}
            type='button'
            aria-pressed={brand === id}
            aria-label={BRAND_COPY[id].name}
            onClick={() => setBrand(id)}
          >
            <span
              className={styles.swatch}
              aria-hidden='true'
              style={{ background: BRAND_TOKENS[id].accent.fill.$value, borderRadius: BRAND_TOKENS[id].radius.button.$value }}
            />
            <span className={styles.brandName}>{id === 'briarpan' ? 'Alder & Clay' : id === 'nightband' ? 'WRKM 91.7' : 'Northbound'}</span>
          </button>
        ))}
      </div>
      <div className={styles.brandCard} style={vars as CSSProperties} data-brand={brand}>
        <span className={styles.brandTitle}>{copy.bookingTitle}</span>
        <span className={styles.brandMeta}>{brand === 'sparside' ? '3px corners · boxed' : brand === 'briarpan' ? '999px pill · serif' : '0px sharp · dark'}</span>
        <span className={styles.brandAction}>{copy.actionLabel}</span>
      </div>
    </div>
  )
}

function SpringDotPreview() {
  const dot = useRef<HTMLSpanElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const spring = useRef<ReturnType<typeof createSpring> | null>(null)
  const target = useRef(0)
  const [atEnd, setAtEnd] = useState(false)
  const [turns, setTurns] = useState(0)

  useEffect(() => () => spring.current?.stop(), [])

  function travel() {
    const rail = track.current
    const knob = dot.current
    if (!rail || !knob) return 0
    return rail.clientWidth - knob.offsetWidth - 2 * (knob.offsetLeft - rail.clientLeft)
  }

  function send() {
    const knob = dot.current
    if (!knob) return
    const next = target.current === 0 ? 1 : 0
    const speed = spring.current?.read().velocity[0] ?? 0
    const reversed = Math.abs(speed) > 2 && Math.sign(speed) !== Math.sign(next === 1 ? 1 : -1)
    target.current = next
    setAtEnd(next === 1)
    if (reversed) setTurns(count => count + 1)
    if (!spring.current) {
      spring.current = createSpring(
        ([x]) => { knob.style.transform = `translateX(${x}px)` },
        () => durationMs('--semantic-duration-slow') || durationMs('--semantic-duration-reveal') || 600,
        0.12,
      )
      spring.current.set([0])
    }
    spring.current.to([next * travel()])
  }

  return (
    <div className={styles.spring}>
      <div ref={track} className={styles.rail} aria-hidden='true'>
        <span ref={dot} className={styles.knob}>
          <svg width='16' height='16' viewBox='0 0 12 16' fill='none' stroke='currentColor' strokeWidth='1.5' strokeLinecap='round' strokeLinejoin='round'>
            <path d='M4.5 4 1.5 8l3 4M7.5 4l3 4-3 4' />
          </svg>
        </span>
      </div>
      <button type='button' className={styles.springButton} onClick={send}>
        {atEnd ? 'Send it back' : 'Send it across'}
      </button>
      <span className={styles.hint}>{turns > 0 ? `Turned around ${turns === 1 ? 'once' : `${turns} times`}` : 'Tap again mid-flight to reverse it'}</span>
    </div>
  )
}

function ReviewPillPreview() {
  const [session, setSession] = useState<HomeReviewSession>(() => createHomeReviewSession())
  const item = homeReviewItem(session)
  const suggestion = homeReviewSuggestion(session)

  function decide(kind: 'accepted' | 'dismissed') {
    setSession(current => settleHomeReviewStream(decideHomeReview(current, kind).session))
  }

  return (
    <div className={styles.review}>
      {item && suggestion ? (
        <>
          <div className={styles.receipt}>
            <span className={styles.merchant}>{item.merchant}</span>
            <span className={styles.amount}>{formatAmount(item.amount)}</span>
          </div>
          <p className={styles.suggestion}>
            <span>{suggestion.category}</span>
            <span className={styles.confidence}>{formatConfidence(suggestion.confidence)}</span>
          </p>
          <div className={styles.reviewActions}>
            <button type='button' onClick={() => decide('accepted')}>Accept</button>
            <button type='button' onClick={() => decide('dismissed')}>Dismiss</button>
            {session.undoStack.length > 0 && (
              <button type='button' onClick={() => setSession(current => undoHomeReview(current).session)}>Undo</button>
            )}
          </div>
        </>
      ) : (
        <>
          <p className={styles.suggestion}><span>All three receipts reviewed</span></p>
          <div className={styles.reviewActions}>
            <button type='button' onClick={() => setSession(restartHomeReview())}>Start over</button>
            <button type='button' onClick={() => setSession(current => undoHomeReview(current).session)}>Undo</button>
          </div>
        </>
      )}
      <span className='sr-only' role='status'>{session.undoStack.length > 0 ? `${session.undoStack.length} decided` : ''}</span>
    </div>
  )
}
