/** The review flow on /artifacts/ai-review-queue: which receipts are in the queue, why one is held, and what each key does. */

import {
  NEEDS_PERSON_BELOW,
  SAMPLE_ITEMS,
  needsPerson,
  type ConfidenceMode,
  type Decision,
  type SampleItem,
  type Suggestion,
} from './review-queue'
import { WORST_CASE_ITEMS, demoSuggestionFor, type ReviewQueueData } from './review-queue-demo'

/**
 * Four receipts is enough to show the whole flow in under a minute:
 * two the suggestion gets right, and two a person has to look at.
 */
export const FLOW_ITEM_IDS = ['exp-104', 'exp-107', 'exp-105', 'exp-108'] as const

export function flowItems(data: ReviewQueueData): SampleItem[] {
  if (data === 'worst') return [...WORST_CASE_ITEMS]
  return FLOW_ITEM_IDS.map((id) => {
    const item = SAMPLE_ITEMS.find((entry) => entry.id === id)
    if (!item) throw new Error(`Missing flow receipt ${id}`)
    return item
  })
}

/** Sample policy notes pinned beside each receipt. Invented, like the receipts. */
const POLICY: Record<string, string> = {
  'exp-104': 'Paper, toner, and desk stock go under Office supplies.',
  'exp-107': 'Printed materials for a workshop can be Office supplies or an event cost.',
  'exp-105': 'Local transit for work goes under Travel.',
  'exp-108': 'A hotel stay goes under Travel only when the trip is on file.',
  'worst-long-merchant': 'Batch fees follow the purchase they belong to.',
  'worst-missing-receipt': 'A category needs a receipt line behind it.',
  'worst-zero': 'A row with no charge does not need a category.',
  'worst-refund': 'A refund goes back to the category of the original purchase.',
  'worst-large': 'Purchases over $5,000 need a second look before they are filed.',
  'worst-long-note': 'Paper, toner, and desk stock go under Office supplies.',
}

export function policyFor(item: SampleItem): string {
  return POLICY[item.id] ?? 'File each expense under the category its receipt line supports.'
}

export type HoldReason = 'missing-receipt' | 'low-confidence' | 'policy'

export type Hold = {
  reason: HoldReason
  title: string
  detail: string
  check: string
}

/**
 * Why one-click Accept is held back, or null when the suggestion is clear.
 * A missing receipt line and a policy conflict hold Accept even when the
 * confidence setting pushes the score up.
 */
export function holdFor(item: SampleItem, suggestion: Suggestion): Hold | null {
  if (!item.receiptLine.trim()) {
    return {
      reason: 'missing-receipt',
      title: 'Accept is held: no receipt line',
      detail: 'There is nothing on this receipt to check the category against, so the suggestion is a guess.',
      check: 'Pick the category yourself with Edit, or dismiss the suggestion.',
    }
  }
  if (item.id === 'exp-108') {
    return {
      reason: 'policy',
      title: 'Accept is held: policy check',
      detail: `The suggestion is ${suggestion.category}, but a hotel stay only counts as travel when the trip is on file. This sample receipt has no trip attached.`,
      check: 'Confirm Travel if you know the trip, pick another category, or dismiss it.',
    }
  }
  if (item.id === 'worst-large') {
    return {
      reason: 'policy',
      title: 'Accept is held: policy check',
      detail: 'Purchases over $5,000 need a second look, whatever the confidence score says.',
      check: 'Check the amount and the receipt line, then confirm or change the category.',
    }
  }
  if (needsPerson(suggestion.confidence)) {
    return {
      reason: 'low-confidence',
      title: `Accept is held: confidence ${Math.round(suggestion.confidence * 100)}%`,
      detail: `The score is under ${Math.round(NEEDS_PERSON_BELOW * 100)}%, so the suggestion is not sure enough to take in one click.`,
      check: 'Read the highlighted receipt line, then confirm the suggested category or pick the right one.',
    }
  }
  return null
}

export type PillStatus = 'ready' | 'needs-review' | 'accepted' | 'edited' | 'dismissed'

export const PILL_LABEL: Record<PillStatus, string> = {
  ready: 'Ready',
  'needs-review': 'Needs review',
  accepted: 'Accepted',
  edited: 'Edited',
  dismissed: 'Dismissed',
}

export function pillFor(
  item: SampleItem,
  decisions: Record<string, Decision>,
  mode: ConfidenceMode,
): PillStatus {
  const decision = decisions[item.id]
  if (decision) return decision.kind
  return holdFor(item, demoSuggestionFor(item, mode)) ? 'needs-review' : 'ready'
}

export function reviewedCount(items: readonly SampleItem[], decisions: Record<string, Decision>): number {
  return items.filter((item) => decisions[item.id]).length
}

export function queueComplete(items: readonly SampleItem[], decisions: Record<string, Decision>): boolean {
  return items.length > 0 && reviewedCount(items, decisions) === items.length
}

/** The next receipt after `fromId` with no decision, wrapping around. Null when every receipt is decided. */
export function nextUndecided(
  items: readonly SampleItem[],
  decisions: Record<string, Decision>,
  fromId: string,
): string | null {
  const start = Math.max(0, items.findIndex((item) => item.id === fromId))
  for (let step = 1; step <= items.length; step += 1) {
    const item = items[(start + step) % items.length]
    if (item && !decisions[item.id]) return item.id
  }
  return null
}

export function stepIndex(length: number, index: number, delta: 1 | -1): number {
  if (length === 0) return 0
  return (index + delta + length) % length
}

export type Shortcut = 'next' | 'prev' | 'accept' | 'edit' | 'dismiss' | 'undo'

export function shortcutFor(key: string, mods: { metaKey?: boolean; ctrlKey?: boolean; altKey?: boolean }): Shortcut | null {
  if (mods.metaKey || mods.ctrlKey || mods.altKey) return null
  switch (key.toLowerCase()) {
    case 'j':
    case 'arrowdown':
      return 'next'
    case 'k':
    case 'arrowup':
      return 'prev'
    case 'a':
      return 'accept'
    case 'e':
      return 'edit'
    case 'd':
      return 'dismiss'
    case 'z':
      return 'undo'
    default:
      return null
  }
}

/** Typing in a field must never trigger a shortcut. */
export function isTypingTarget(target: { tagName?: string; isContentEditable?: boolean; type?: string } | null): boolean {
  if (!target) return false
  const tag = (target.tagName ?? '').toUpperCase()
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true
  if (target.isContentEditable) return true
  if (tag === 'INPUT') {
    const type = (target.type ?? 'text').toLowerCase()
    return !['checkbox', 'radio', 'button', 'submit', 'reset', 'range'].includes(type)
  }
  return false
}

export type OutcomeSummary = {
  accepted: number
  edited: number
  dismissed: number
  total: number
}

export function summarize(items: readonly SampleItem[], decisions: Record<string, Decision>): OutcomeSummary {
  const summary: OutcomeSummary = { accepted: 0, edited: 0, dismissed: 0, total: items.length }
  for (const item of items) {
    const decision = decisions[item.id]
    if (decision) summary[decision.kind] += 1
  }
  return summary
}
