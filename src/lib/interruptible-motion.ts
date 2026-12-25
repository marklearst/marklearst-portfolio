// Release, resistance, and the words for one interruption. The demo reads these
// so a throw, a slow drag, and a grab past the end all follow the same rules.

/** Closed is 0. Open is 1. Position is how far the sheet has travelled. */
export const CLOSED = 0
export const OPEN = 1

/** Below this, in sheet-lengths per second, a release counts as slow. */
export const SLOW_SPEED = 0.65
/** How far ahead a throw is carried, in seconds. */
export const THROW_LOOKAHEAD = 0.2
/** Soft limit past either end, as a fraction of the travel. */
export const RUBBER_LIMIT = 0.28

export type SheetEnd = typeof CLOSED | typeof OPEN

export interface ReleaseInput {
  /** 0 closed, 1 open. May sit past either end after a drag. */
  position: number
  /** Sheet-lengths per second. Positive opens. */
  velocity: number
}

/**
 * Where a released sheet should go.
 * A slow drag goes to the nearest end. A throw is carried forward at its
 * release speed. Past an end, that end wins unless the throw is heading back.
 */
export function releaseTarget({ position, velocity }: ReleaseInput): SheetEnd {
  if (position <= CLOSED && velocity <= SLOW_SPEED) return CLOSED
  if (position >= OPEN && velocity >= -SLOW_SPEED) return OPEN

  if (Math.abs(velocity) < SLOW_SPEED) {
    return position >= 0.5 ? OPEN : CLOSED
  }

  const heading = position + velocity * THROW_LOOKAHEAD
  return heading >= 0.5 ? OPEN : CLOSED
}

/** Follows the pointer 1:1 inside the ends, and resists past them. */
export function resist(position: number, limit = RUBBER_LIMIT): number {
  if (position < CLOSED) return CLOSED - rubber(CLOSED - position, limit)
  if (position > OPEN) return OPEN + rubber(position - OPEN, limit)
  return position
}

function rubber(delta: number, limit: number) {
  return (1 - 1 / (delta / limit + 1)) * limit
}

/** Pointer samples to pixels per second, using the last few moves. */
export function pointerVelocity(samples: readonly { time: number; y: number }[]): number {
  if (samples.length < 2) return 0
  const first = samples[0]
  const last = samples[samples.length - 1]
  const elapsed = last.time - first.time
  if (elapsed <= 0) return 0
  return ((last.y - first.y) / elapsed) * 1000
}

export function interruptionLine(transitionSpeed: number, springSpeed: number): string {
  const transition = Math.abs(transitionSpeed) < 8
    ? 'speed fell to 0'
    : `speed was ${Math.round(Math.abs(transitionSpeed))} px/s`
  const spring = Math.abs(springSpeed) < 8
    ? 'speed fell to 0'
    : `kept ${Math.round(Math.abs(springSpeed))} px/s`
  return `Transition: ${transition}. Spring: ${spring}.`
}

export function excerptRegion(source: string, name: string): string {
  const start = `excerpt:${name}-start`
  const end = `excerpt:${name}-end`
  const from = source.indexOf(start)
  const to = source.indexOf(end)
  if (from < 0 || to < 0 || to <= from) {
    throw new Error(`Missing excerpt region ${name}`)
  }
  const body = source.slice(from + start.length, to)
  const lines = body.replace(/^[^\n]*\n/, '').replace(/\n[^\n]*$/, '').split('\n')
  const indent = Math.min(...lines.filter((line) => line.trim()).map((line) => line.match(/^ */)?.[0].length ?? 0))
  return lines.map((line) => line.slice(indent)).join('\n').trimEnd()
}

export function withLiveSpringValues(source: string, durationMs: number, bounce: number): string {
  return source
    .replace(/sheetDurationMs\(\)/g, String(Math.round(durationMs)))
    .replace(/\bbounceNow\(\)/g, bounce.toFixed(2).replace(/0+$/, '').replace(/\.$/, ''))
}
