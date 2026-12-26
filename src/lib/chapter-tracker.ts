/** Pure helpers for the sticky case-study section tracker. */

export interface ActiveSectionInput {
  /** Each section's current getBoundingClientRect().top value in viewport px. */
  tops: readonly number[]
  /** Each section's scroll landing offset (scroll-padding-top + scroll-margin-top). */
  landingOffsets: readonly number[]
  /** Viewport trigger line (usually headerBottom + trackerHeight + viewport * 0.16). */
  line: number
  /** True when the document is scrolled to the bottom, so the last section activates cleanly. */
  atBottom?: boolean
}

/** Pick the active section index from current viewport geometry. */
export function computeActiveSection({ tops, landingOffsets, line, atBottom = false }: ActiveSectionInput): number {
  if (tops.length === 0) return 0
  if (atBottom) return tops.length - 1
  let index = 0
  for (let i = 1; i < tops.length; i += 1) {
    const landing = (landingOffsets[i] ?? 0) + 1
    if ((tops[i] ?? Infinity) > Math.max(line, landing)) break
    index = i
  }
  return index
}

/**
 * Scroll-ramped dock progress in [0, 1].
 * Begins ramping slightly before the inline slot hits the header bottom (leadPx)
 * so docking and backdrop blur ease in smoothly with no pop-in.
 */
export function computeDockProgress(slotTop: number, headerBottom: number, rampPx = 48, leadPx = 12): number {
  if (rampPx <= 0) return slotTop <= headerBottom ? 1 : 0
  const start = headerBottom + leadPx
  const raw = (start - slotTop) / rampPx
  if (raw <= 0) return 0
  if (raw >= 1) return 1
  return Number(raw.toFixed(4))
}

/**
 * Directional sign (+1 moving forward through sections, -1 moving back)
 * used to drive subtle vertical crossfade choreography on the active chapter title.
 */
export function computeTransitionDirection(previousIndex: number, nextIndex: number): 1 | -1 {
  return nextIndex >= previousIndex ? 1 : -1
}

/**
 * Shorten verbose section titles for compact horizontal tracker pills while
 * keeping natural word boundaries. Full title stays in aria-label / title.
 */
export function shortenChapterLabel(label: string, maxChars = 28): string {
  const clean = label.trim().replace(/\s+/g, ' ')
  if (clean.length <= maxChars) return clean
  const slice = clean.slice(0, maxChars - 1)
  const lastSpace = slice.lastIndexOf(' ')
  const cut = lastSpace >= Math.floor(maxChars * 0.55) ? slice.slice(0, lastSpace) : slice
  return `${cut.replace(/[,:;\-–—]+$/, '').trim()}…`
}

export interface JumpState {
  /** Index locked during a click-to-jump smooth scroll, or null when following live scroll. */
  targetIndex: number | null
  /** Expected scrollY at arrival. */
  targetScrollY: number | null
  /** Timestamp (ms) when the jump began. */
  startedAt: number
}

export interface InterruptibleJumpController {
  start: (index: number, targetScrollY: number, now?: number) => JumpState
  cancel: () => JumpState
  resolve: (liveIndex: number, currentScrollY: number, now?: number, maxDurationMs?: number) => number
  state: () => JumpState
}

/**
 * State machine for click-to-jump smooth scrolling:
 * - Locks the active indicator to the clicked section immediately (no intermediate flicker).
 * - Releases automatically once the scroll reaches the target (within 16px) or exceeds maxDurationMs.
 * - Releases immediately if the user interrupts with wheel, touch, pointer, or keyboard scroll.
 */
export function createInterruptibleJump(): InterruptibleJumpController {
  let current: JumpState = { targetIndex: null, targetScrollY: null, startedAt: 0 }

  return {
    start(index, targetScrollY, now = Date.now()) {
      current = { targetIndex: index, targetScrollY, startedAt: now }
      return { ...current }
    },
    cancel() {
      current = { targetIndex: null, targetScrollY: null, startedAt: 0 }
      return { ...current }
    },
    resolve(liveIndex, currentScrollY, now = Date.now(), maxDurationMs = 950) {
      if (current.targetIndex === null || current.targetScrollY === null) return liveIndex
      const closeEnough = Math.abs(currentScrollY - current.targetScrollY) <= 16
      const timedOut = now - current.startedAt >= maxDurationMs
      if (closeEnough || timedOut) {
        current = { targetIndex: null, targetScrollY: null, startedAt: 0 }
        return liveIndex
      }
      return current.targetIndex
    },
    state() {
      return { ...current }
    },
  }
}

/** Choreography timings (in seconds) aligned to the site's motion token scale. */
export const CHAPTER_MOTION = {
  tickSpring: { type: 'spring' as const, stiffness: 460, damping: 34, mass: 0.9 },
  titleEnter: { duration: 0.2, ease: [0.22, 1, 0.36, 1] as const },
  titleExit: { duration: 0.11, ease: [0.4, 0, 1, 1] as const },
  menuTransition: { duration: 0.14, ease: [0.22, 1, 0.36, 1] as const },
  instant: { duration: 0 },
} as const
