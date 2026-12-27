import { useId } from 'react'

import styles from './StatusText.module.css'

type StatusTone = 'backed' | 'partial' | 'missing' | 'neutral'
type StatusMark = 'shown' | 'partial' | 'missing' | 'unscored' | 'conversation'

function markFor(tone: StatusTone, label: string): StatusMark {
  if (tone === 'backed') return 'shown'
  if (tone === 'partial') return 'partial'
  if (tone === 'missing') return 'missing'
  if (label === 'Better covered in a conversation') return 'conversation'
  return 'unscored'
}

/*
 * One ring family for every requirement status, drawn on the site's 24px grid
 * with the same 2px round stroke as the icon set. Each mark differs by what sits
 * inside the ring, so the states stay distinct without a cross, warning sign,
 * or red "failed" cue.
 *
 * Shown is the heaviest mark: a solid disc (the ring's outer edge, r 10) with
 * the check knocked out through a mask, so the check shows whatever surface
 * sits behind the row instead of a painted-on stroke. Its fill steps down from
 * 100% to the half-filled Partly shown, the open Not shown ring, and the
 * dashed Not scored ring.
 */
function StatusIcon({ mark }: { mark: StatusMark }) {
  // useId() wraps its value in characters that are unsafe inside url(#...).
  const maskId = `status-shown-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  return (
    <svg
      className={styles.icon}
      data-mark={mark}
      aria-hidden='true'
      focusable='false'
      width='16'
      height='16'
      viewBox='0 0 24 24'
      fill='none'
      stroke='currentColor'
      strokeWidth={2}
      strokeLinecap='round'
      strokeLinejoin='round'
    >
      {mark === 'shown' ? (
        <>
          <mask id={maskId} maskUnits='userSpaceOnUse' x='0' y='0' width='24' height='24'>
            <circle cx='12' cy='12' r='10' fill='var(--color-neutral-0)' stroke='none' />
            <path d='m8.25 12.25 2.5 2.5 5-5.25' stroke='var(--color-neutral-1000)' strokeWidth={2.25} />
          </mask>
          <circle cx='12' cy='12' r='10' fill='currentColor' stroke='none' mask={`url(#${maskId})`} />
        </>
      ) : (
        <circle cx='12' cy='12' r='9' />
      )}
      {mark === 'partial' ? <path d='M12 7.5a4.5 4.5 0 0 1 0 9z' fill='currentColor' stroke='none' /> : null}
      {mark === 'unscored' ? <path d='M8.5 12h7' /> : null}
      {mark === 'conversation' ? (
        <>
          <circle cx='8.75' cy='12' r='0.5' fill='currentColor' />
          <circle cx='12' cy='12' r='0.5' fill='currentColor' />
          <circle cx='15.25' cy='12' r='0.5' fill='currentColor' />
        </>
      ) : null}
    </svg>
  )
}

export function StatusText({
  tone,
  children,
}: {
  tone: StatusTone
  children: string
}) {
  const mark = markFor(tone, children)
  return (
    <span className={styles.status} data-tone={tone} data-mark={mark}>
      <StatusIcon mark={mark} />
      <span>{children}</span>
    </span>
  )
}
