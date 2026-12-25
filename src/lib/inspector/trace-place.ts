export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

export interface TracePlaceInput {
  target: Rect
  card: { width: number; height: number }
  view: { width: number; height: number }
  header: number
  gap: number
  narrow: boolean
}

export interface TracePlace {
  left?: number
  top?: number
  above: boolean
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max))

/** How much of `rect` lies under `cover`, from 0 to 1. */
export function covered(rect: Rect, cover: Rect): number {
  const width = Math.min(rect.x + rect.width, cover.x + cover.width) - Math.max(rect.x, cover.x)
  const height = Math.min(rect.y + rect.height, cover.y + cover.height) - Math.max(rect.y, cover.y)
  const area = rect.width * rect.height
  return area > 0 && width > 0 && height > 0 ? (width * height) / area : 0
}

function cardRect(place: TracePlace, card: { width: number; height: number }, view: { width: number; height: number }, gap: number, header: number): Rect {
  if (place.above) {
    return { x: view.width - gap - card.width, y: header + gap, width: card.width, height: card.height }
  }
  if (place.left !== undefined && place.top !== undefined) {
    return { x: place.left, y: place.top, width: card.width, height: card.height }
  }
  return { x: view.width - gap - card.width, y: view.height - gap - card.height, width: card.width, height: card.height }
}

/**
 * Places the trace card so it stays off the element being inspected.
 * Narrow screens use the opposite edge. Wide screens sit beside the element
 * when there is room, otherwise above or below.
 */
export function placeTraceCard({ target, card, view, header, gap, narrow }: TracePlaceInput): TracePlace {
  if (narrow) {
    const bottom: TracePlace = { above: false }
    const top: TracePlace = { above: true }
    const bottomCover = covered(target, cardRect(bottom, card, view, gap, header))
    const topCover = covered(target, cardRect(top, card, view, gap, header))
    if (topCover < bottomCover) return top
    if (bottomCover < topCover) return bottom
    return target.y + Math.min(target.height, view.height) / 2 > view.height / 2 ? top : bottom
  }

  const spaceRight = view.width - (target.x + target.width)
  const spaceLeft = target.x
  const beside = Math.max(spaceRight, spaceLeft) >= card.width + 2 * gap
  const x = beside
    ? (spaceRight >= spaceLeft ? target.x + target.width + gap : target.x - card.width - gap)
    : target.x
  const y = beside
    ? target.y
    : (target.y + target.height + card.height + gap <= view.height ? target.y + target.height + gap : target.y - card.height - gap)
  const placed: TracePlace = {
    above: false,
    left: clamp(x, gap, view.width - card.width - gap),
    top: clamp(y, header + gap, view.height - card.height - gap),
  }
  if (covered(target, cardRect(placed, card, view, gap, header)) === 0) return placed

  const fallbacks: TracePlace[] = [
    { above: false, left: clamp(target.x + target.width + gap, gap, view.width - card.width - gap), top: clamp(target.y, header + gap, view.height - card.height - gap) },
    { above: false, left: clamp(target.x - card.width - gap, gap, view.width - card.width - gap), top: clamp(target.y, header + gap, view.height - card.height - gap) },
    { above: false, left: clamp(target.x, gap, view.width - card.width - gap), top: clamp(target.y + target.height + gap, header + gap, view.height - card.height - gap) },
    { above: false, left: clamp(target.x, gap, view.width - card.width - gap), top: clamp(target.y - card.height - gap, header + gap, view.height - card.height - gap) },
  ]
  return fallbacks.reduce((best, next) =>
    covered(target, cardRect(next, card, view, gap, header)) < covered(target, cardRect(best, card, view, gap, header)) ? next : best,
  )
}
