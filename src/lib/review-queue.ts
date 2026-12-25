/** Deterministic sample data and review-queue rules. No network, no model. */

export type Speed = 'slow' | 'default' | 'fast'
export type ConfidenceMode = 'mixed' | 'high' | 'low'
export type SortKey = 'merchant' | 'amount' | 'submitted'
export type SortDirection = 'asc' | 'desc'
export type StatusFilter = 'all' | 'open' | 'accepted' | 'edited' | 'dismissed' | 'needs-person'
export type DecisionKind = 'accepted' | 'edited' | 'dismissed'
export type SuggestionPhase = 'idle' | 'loading' | 'streaming' | 'ready' | 'needs-person' | 'error'

export const NEEDS_PERSON_BELOW = 0.7
export const DEFAULT_CHUNK_SIZE = 8
export const MIN_CHUNK_SIZE = 1
export const MAX_CHUNK_SIZE = 24
export const REVIEW_CATEGORIES = ['Office supplies', 'Travel', 'Meals', 'Shipping', 'Equipment', 'Uncategorized'] as const

export const STREAM_DELAY_MS: Record<Speed, number> = {
  slow: 72,
  default: 42,
  fast: 16,
}

export type SampleItem = {
  id: string
  merchant: string
  amount: number
  submitted: string
  category: string
  receiptLine: string
}

export type Suggestion = {
  itemId: string
  category: string
  summary: string
  source: string
  confidence: number
}

export type Decision = {
  itemId: string
  kind: DecisionKind
  category: string
  note: string
}

export type QueueSnapshot = {
  decisions: Record<string, Decision>
}

export const SAMPLE_ITEMS: SampleItem[] = [
  {
    id: 'exp-104',
    merchant: 'Harbor Office Supply',
    amount: 86.4,
    submitted: '2026-03-02',
    category: 'Uncategorized',
    receiptLine: 'A4 paper, 5 reams; toner cartridge',
  },
  {
    id: 'exp-105',
    merchant: 'Northline Transit',
    amount: 12.5,
    submitted: '2026-03-03',
    category: 'Uncategorized',
    receiptLine: 'Day pass, zone 1-2',
  },
  {
    id: 'exp-106',
    merchant: 'Cedar Room Kitchen',
    amount: 64.18,
    submitted: '2026-03-03',
    category: 'Uncategorized',
    receiptLine: 'Team lunch, 4 covers',
  },
  {
    id: 'exp-107',
    merchant: 'Fieldnote Print Co',
    amount: 142,
    submitted: '2026-03-04',
    category: 'Uncategorized',
    receiptLine: 'Workshop handouts, 80 copies',
  },
  {
    id: 'exp-108',
    merchant: 'Brightline Hotel',
    amount: 218.9,
    submitted: '2026-03-05',
    category: 'Uncategorized',
    receiptLine: 'One night, city tax included',
  },
  {
    id: 'exp-109',
    merchant: 'Oak & Wire Cafe',
    amount: 9.75,
    submitted: '2026-03-05',
    category: 'Uncategorized',
    receiptLine: 'Coffee, two cups',
  },
  {
    id: 'exp-110',
    merchant: 'Parcel Bench',
    amount: 27.3,
    submitted: '2026-03-06',
    category: 'Uncategorized',
    receiptLine: 'Tracked shipping, documents',
  },
  {
    id: 'exp-111',
    merchant: 'Lumen Desk Lamps',
    amount: 54,
    submitted: '2026-03-06',
    category: 'Uncategorized',
    receiptLine: 'Replacement bulb, warm white',
  },
]

const MIXED_SUGGESTIONS: Record<string, Omit<Suggestion, 'itemId'>> = {
  'exp-104': {
    category: 'Office supplies',
    summary: 'Paper and toner belong with office supplies.',
    source: 'Receipt line: A4 paper, 5 reams; toner cartridge',
    confidence: 0.91,
  },
  'exp-105': {
    category: 'Travel',
    summary: 'A transit day pass is local travel.',
    source: 'Receipt line: Day pass, zone 1-2',
    confidence: 0.88,
  },
  'exp-106': {
    category: 'Meals',
    summary: 'A team lunch is a meal, not an office supply.',
    source: 'Receipt line: Team lunch, 4 covers',
    confidence: 0.84,
  },
  'exp-107': {
    category: 'Office supplies',
    summary: 'Printed handouts could be supplies or an event cost.',
    source: 'Receipt line: Workshop handouts, 80 copies',
    confidence: 0.62,
  },
  'exp-108': {
    category: 'Travel',
    summary: 'A hotel night is travel. Confirm the trip before accepting.',
    source: 'Receipt line: One night, city tax included',
    confidence: 0.58,
  },
  'exp-109': {
    category: 'Meals',
    summary: 'Coffee is a meal. The amount is small.',
    source: 'Receipt line: Coffee, two cups',
    confidence: 0.79,
  },
  'exp-110': {
    category: 'Shipping',
    summary: 'Tracked document shipping is a postage cost.',
    source: 'Receipt line: Tracked shipping, documents',
    confidence: 0.93,
  },
  'exp-111': {
    category: 'Office supplies',
    summary: 'A desk lamp bulb is a supply. Check it is not a personal item.',
    source: 'Receipt line: Replacement bulb, warm white',
    confidence: 0.66,
  },
}

export function clampChunkSize(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_CHUNK_SIZE
  return Math.min(MAX_CHUNK_SIZE, Math.max(MIN_CHUNK_SIZE, Math.round(value)))
}

// excerpt:speed-start
export function streamDelayMs(speed: Speed, reducedMotion: boolean): number {
  if (reducedMotion) return 0
  return STREAM_DELAY_MS[speed]
}
// excerpt:speed-end

export function waitForStream(ms: number, signal: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => resolve(), ms)
    signal.addEventListener('abort', () => {
      clearTimeout(timer)
      reject(new DOMException('Aborted', 'AbortError'))
    }, { once: true })
  })
}

export function suggestionText(suggestion: Suggestion): string {
  return `${suggestion.category}. ${suggestion.summary}`
}

export function streamChunks(text: string, chunkSize: number): string[] {
  const size = clampChunkSize(chunkSize)
  if (!text) return ['']
  const chunks: string[] = []
  for (let index = size; index < text.length; index += size) {
    chunks.push(text.slice(0, index))
  }
  chunks.push(text)
  return chunks
}

/** True when the page or the visitor asked for less motion. */
export function reviewPrefersReducedMotion(): boolean {
  if (typeof document === 'undefined') return false
  return document.documentElement.dataset.motion === 'reduced'
    || window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** Reveal suggestion text in the same steps the full queue uses. */
export async function streamSuggestionChunks(
  text: string,
  chunkSize: number,
  delayMs: number,
  signal: AbortSignal,
  onChunk: (chunk: string) => void,
): Promise<void> {
  if (delayMs <= 0) {
    onChunk(text)
    return
  }
  for (const chunk of streamChunks(text, chunkSize)) {
    if (signal.aborted) throw new DOMException('Aborted', 'AbortError')
    onChunk(chunk)
    await waitForStream(delayMs, signal)
  }
}

// excerpt:confidence-start
export function confidenceFor(base: number, mode: ConfidenceMode): number {
  if (mode === 'high') return Math.max(base, 0.9)
  if (mode === 'low') return Math.min(base, 0.54)
  return base
}

export function needsPerson(confidence: number): boolean {
  return confidence < NEEDS_PERSON_BELOW
}
// excerpt:confidence-end

export function suggestionFor(item: SampleItem, mode: ConfidenceMode): Suggestion {
  const base = MIXED_SUGGESTIONS[item.id]
  if (!base) {
    throw new Error(`No sample suggestion for ${item.id}`)
  }
  return {
    itemId: item.id,
    ...base,
    confidence: confidenceFor(base.confidence, mode),
  }
}

export function formatAmount(amount: number): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount)
}

export function formatConfidence(confidence: number): string {
  return `${Math.round(confidence * 100)}%`
}

export function itemStatus(
  item: SampleItem,
  decisions: Record<string, Decision>,
  mode: ConfidenceMode,
): StatusFilter {
  const decision = decisions[item.id]
  if (decision) return decision.kind
  if (needsPerson(suggestionFor(item, mode).confidence)) return 'needs-person'
  return 'open'
}

export function filterItems(
  items: readonly SampleItem[],
  query: string,
  status: StatusFilter,
  decisions: Record<string, Decision>,
  mode: ConfidenceMode,
): SampleItem[] {
  const needle = query.trim().toLowerCase()
  return items.filter((item) => {
    const decided = decisions[item.id]?.category.toLowerCase() ?? ''
    const matchesQuery = !needle
      || item.merchant.toLowerCase().includes(needle)
      || item.receiptLine.toLowerCase().includes(needle)
      || decided.includes(needle)
    if (!matchesQuery) return false
    if (status === 'all') return true
    return itemStatus(item, decisions, mode) === status
  })
}

export function sortItems(
  items: readonly SampleItem[],
  key: SortKey,
  direction: SortDirection,
): SampleItem[] {
  const sorted = [...items].sort((left, right) => {
    const order = key === 'amount'
      ? left.amount - right.amount
      : left[key].localeCompare(right[key])
    return direction === 'asc' ? order : -order
  })
  return sorted
}

export function visibleItems(
  items: readonly SampleItem[],
  query: string,
  status: StatusFilter,
  decisions: Record<string, Decision>,
  mode: ConfidenceMode,
  key: SortKey,
  direction: SortDirection,
): SampleItem[] {
  return sortItems(filterItems(items, query, status, decisions, mode), key, direction)
}

export function emptySnapshot(): QueueSnapshot {
  return { decisions: {} }
}

export function applyDecision(snapshot: QueueSnapshot, decision: Decision): QueueSnapshot {
  return {
    decisions: {
      ...snapshot.decisions,
      [decision.itemId]: decision,
    },
  }
}

export function partitionBulkAccept(
  itemIds: readonly string[],
  mode: ConfidenceMode,
  decisions: Record<string, Decision>,
  items: readonly SampleItem[] = SAMPLE_ITEMS,
): { accept: string[]; held: string[] } {
  const accept: string[] = []
  const held: string[] = []
  for (const itemId of itemIds) {
    const item = items.find((entry) => entry.id === itemId)
    if (!item) continue
    if (!decisions[itemId] && needsPerson(suggestionFor(item, mode).confidence)) held.push(itemId)
    else accept.push(itemId)
  }
  return { accept, held }
}

export function applyBulkDecision(
  snapshot: QueueSnapshot,
  itemIds: readonly string[],
  kind: Extract<DecisionKind, 'accepted' | 'dismissed'>,
  mode: ConfidenceMode,
  items: readonly SampleItem[] = SAMPLE_ITEMS,
): QueueSnapshot {
  const next = { ...snapshot.decisions }
  for (const itemId of itemIds) {
    const item = items.find((entry) => entry.id === itemId)
    if (!item) continue
    const suggestion = suggestionFor(item, mode)
    next[itemId] = {
      itemId,
      kind,
      category: kind === 'accepted' ? suggestion.category : item.category,
      note: kind === 'accepted' ? suggestion.summary : '',
    }
  }
  return { decisions: next }
}

export function decisionFromSuggestion(
  suggestion: Suggestion,
  kind: DecisionKind,
  edited?: { category: string; note: string },
): Decision {
  if (kind === 'edited') {
    return {
      itemId: suggestion.itemId,
      kind,
      category: edited?.category.trim() || suggestion.category,
      note: edited?.note.trim() || suggestion.summary,
    }
  }
  if (kind === 'dismissed') {
    return {
      itemId: suggestion.itemId,
      kind,
      category: 'Uncategorized',
      note: '',
    }
  }
  return {
    itemId: suggestion.itemId,
    kind: 'accepted',
    category: suggestion.category,
    note: suggestion.summary,
  }
}

export function statusLabel(status: StatusFilter): string {
  switch (status) {
    case 'all':
      return 'All'
    case 'open':
      return 'Open'
    case 'accepted':
      return 'Accepted'
    case 'edited':
      return 'Edited'
    case 'dismissed':
      return 'Dismissed'
    case 'needs-person':
      return 'Needs a person'
  }
}
