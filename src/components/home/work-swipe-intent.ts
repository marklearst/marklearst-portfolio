/** The preview owns a swipe. Controls, text, and the seam grip keep their own pointer. */
export function previewOwnsPointer(target: EventTarget | null | undefined) {
  if (!target || typeof target !== 'object' || !('closest' in target) || typeof (target as Element).closest !== 'function') return false
  const element = target as Element
  if (element.closest('[data-seam-control]')) return false
  if (element.closest('button, input, select, textarea, [data-work-swipe-ignore]')) return false
  return Boolean(element.closest('[data-work-preview]'))
}

/** Input tolerances stay constant when presentation motion is slowed or reduced. */
export function swipeDestination(index: number, count: number, width: number, offset: number, velocity: number, age: number) {
  const projected = offset + (age < 60 ? velocity * 140 : 0)
  const direction = Math.abs(projected) > width / 5 ? (projected < 0 ? 1 : -1) : 0
  return Math.max(0, Math.min(count - 1, index + direction))
}
