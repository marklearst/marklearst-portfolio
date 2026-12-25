import type { ProjectRevealPair } from '@/data/project-reveals'

export function revealCaption(pair: ProjectRevealPair) {
  return `${pair.frontLabel} on the left. ${pair.behindLabel} on the right, with ${pair.behindDetail}.`
}

export function revealValueText(pair: ProjectRevealPair, peel: number) {
  const front = Math.round(peel)
  if (front <= 0) return pair.behindLabel
  if (front >= 100) return pair.frontLabel
  return `${front}% ${pair.frontLabel}, ${100 - front}% ${pair.behindLabel}`
}

export function revealButtonLabel(pair: ProjectRevealPair, peel: number) {
  return peel > 0 ? `Show ${pair.behindLabel}` : `Show ${pair.frontLabel}`
}

export function revealControlName(pair: ProjectRevealPair) {
  return `Seam between the ${pair.frontLabel} and the ${pair.behindLabel}`
}
