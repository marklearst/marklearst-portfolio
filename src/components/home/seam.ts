/** Shared seam math for the hero X-ray and the Home project reveal. */

export function clampPercent(value: number) {
  return Math.max(0, Math.min(100, value))
}

/** The native range is reversed so its thumb follows a left-to-right seam. */
export function peelFromRange(value: number) {
  return 100 - value
}

export function rangeFromPeel(peel: number) {
  return Math.round(100 - peel)
}

export function peelFromGuide(
  sheet: { left: number; width: number },
  guide: { left: number; width: number },
) {
  if (!sheet.width) return 0
  return clampPercent(100 * (guide.left + guide.width / 2 - sheet.left) / sheet.width)
}

export function seamOwnsTarget(target: EventTarget | null | undefined) {
  return Boolean(target && typeof target === 'object' && 'closest' in target
    && typeof (target as Element).closest === 'function'
    && (target as Element).closest('[data-seam-control]'))
}
