/** Article-only queue data, URL settings, and suggestion rules. Home does not import this. */

import {
  DEFAULT_CHUNK_SIZE,
  MAX_CHUNK_SIZE,
  MIN_CHUNK_SIZE,
  SAMPLE_ITEMS,
  confidenceFor,
  needsPerson,
  sortItems,
  suggestionFor,
  type ConfidenceMode,
  type Decision,
  type QueueSnapshot,
  type SampleItem,
  type SortDirection,
  type SortKey,
  type Speed,
  type StatusFilter,
  type Suggestion,
} from './review-queue'

export type ReviewQueueData = 'normal' | 'worst'

export type ReviewQueueSettings = {
  speed: Speed
  confidence: ConfidenceMode
  fail: boolean
  chunk: number
  data: ReviewQueueData
}

export const DEFAULT_REVIEW_QUEUE_SETTINGS: ReviewQueueSettings = {
  speed: 'default',
  confidence: 'mixed',
  fail: false,
  chunk: DEFAULT_CHUNK_SIZE,
  data: 'normal',
}

const SPEEDS: Speed[] = ['slow', 'default', 'fast']
const CONFIDENCE: ConfidenceMode[] = ['mixed', 'high', 'low']

/** Invented rows that stress the layout. Not used on Home. */
export const WORST_CASE_ITEMS: SampleItem[] = [
  {
    id: 'worst-long-merchant',
    merchant: 'NORTHLINEEXPENSECLEARINGHOUSEBATCHWITHOUTANYSPACESINTHENAMEXXXX',
    amount: 42.1,
    submitted: '2026-03-07',
    category: 'Uncategorized',
    receiptLine: 'Batch fee, merchant name has no spaces',
  },
  {
    id: 'worst-missing-receipt',
    merchant: 'Blank Receipt Desk',
    amount: 18,
    submitted: '2026-03-07',
    category: 'Uncategorized',
    receiptLine: '',
  },
  {
    id: 'worst-zero',
    merchant: 'Zero Amount Sample',
    amount: 0,
    submitted: '2026-03-08',
    category: 'Uncategorized',
    receiptLine: 'No charge, sample line only',
  },
  {
    id: 'worst-refund',
    merchant: 'Harbor Office Supply',
    amount: -24.5,
    submitted: '2026-03-08',
    category: 'Uncategorized',
    receiptLine: 'Returned toner cartridge',
  },
  {
    id: 'worst-large',
    merchant: 'Campus Build Out',
    amount: 1_250_000,
    submitted: '2026-03-09',
    category: 'Uncategorized',
    receiptLine: 'Lab benches and install',
  },
  {
    id: 'worst-long-note',
    merchant: 'Long Note Print',
    amount: 33.2,
    submitted: '2026-03-09',
    category: 'Uncategorized',
    receiptLine: 'Workshop handouts, spare toner, replacement badges, visitor lanyards, and a second carton of labels for the archive shelves, plus the leftover packing slip from the March reprint.',
  },
]

const WORST_SUGGESTIONS: Record<string, Omit<Suggestion, 'itemId'>> = {
  'worst-long-merchant': {
    category: 'Office supplies',
    summary: 'A batch fee with no spaces in the merchant name still needs the receipt line checked.',
    source: 'Receipt line: Batch fee, merchant name has no spaces',
    confidence: 0.81,
  },
  'worst-missing-receipt': {
    category: 'Uncategorized',
    summary: 'This invented row has no receipt line, so the category is a guess.',
    source: 'No receipt line on this invented row.',
    confidence: 0.41,
  },
  'worst-zero': {
    category: 'Uncategorized',
    summary: 'The amount is zero. Check whether this row belongs in the queue at all.',
    source: 'Receipt line: No charge, sample line only',
    confidence: 0.52,
  },
  'worst-refund': {
    category: 'Office supplies',
    summary: 'A returned toner cartridge is a refund against office supplies.',
    source: 'Receipt line: Returned toner cartridge',
    confidence: 0.86,
  },
  'worst-large': {
    category: 'Equipment',
    summary: 'Lab benches and install look like equipment. Confirm the amount before accepting.',
    source: 'Receipt line: Lab benches and install',
    confidence: 0.64,
  },
  'worst-long-note': {
    category: 'Office supplies',
    summary: 'The receipt line is long: workshop handouts, spare toner, replacement badges, visitor lanyards, and a second carton of labels for the archive shelves, plus the leftover packing slip from the March reprint.',
    source: 'Receipt line: Workshop handouts, spare toner, replacement badges, visitor lanyards, and a second carton of labels for the archive shelves, plus the leftover packing slip from the March reprint.',
    confidence: 0.73,
  },
}

export function demoItems(data: ReviewQueueData): readonly SampleItem[] {
  return data === 'worst' ? WORST_CASE_ITEMS : SAMPLE_ITEMS
}

function firstValue(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0]
  return value
}

function asSearch(
  input: URLSearchParams | Record<string, string | string[] | undefined>,
): { get(name: string): string | null } {
  if (input instanceof URLSearchParams) return input
  return {
    get(name: string) {
      return firstValue(input[name]) ?? null
    },
  }
}

export function parseReviewQueueSearch(
  input: URLSearchParams | Record<string, string | string[] | undefined>,
): ReviewQueueSettings {
  const search = asSearch(input)
  const speed = search.get('speed')
  const confidence = search.get('confidence')
  const fail = search.get('fail')
  const chunk = search.get('chunk')
  const data = search.get('data')
  const chunkNumber = chunk != null && /^\d+$/.test(chunk) ? Number(chunk) : Number.NaN
  const chunkInRange = chunkNumber >= MIN_CHUNK_SIZE && chunkNumber <= MAX_CHUNK_SIZE

  return {
    speed: SPEEDS.includes(speed as Speed) ? (speed as Speed) : 'default',
    confidence: CONFIDENCE.includes(confidence as ConfidenceMode) ? (confidence as ConfidenceMode) : 'mixed',
    fail: fail === '1',
    chunk: chunkInRange ? chunkNumber : DEFAULT_CHUNK_SIZE,
    data: data === 'worst' ? 'worst' : 'normal',
  }
}

export function serializeReviewQueueSearch(settings: ReviewQueueSettings): string {
  const params = new URLSearchParams()
  if (settings.speed !== 'default') params.set('speed', settings.speed)
  if (settings.confidence !== 'mixed') params.set('confidence', settings.confidence)
  if (settings.fail) params.set('fail', '1')
  if (settings.chunk !== DEFAULT_CHUNK_SIZE) params.set('chunk', String(settings.chunk))
  if (settings.data !== 'normal') params.set('data', settings.data)
  return params.toString()
}

export function demoSuggestionFor(item: SampleItem, mode: ConfidenceMode): Suggestion {
  const worst = WORST_SUGGESTIONS[item.id]
  if (!worst) return suggestionFor(item, mode)

  const missingReceipt = !item.receiptLine.trim()
  const mixed = missingReceipt ? Math.min(worst.confidence, 0.54) : worst.confidence
  const confidence = missingReceipt
    ? Math.min(confidenceFor(mixed, mode), 0.54)
    : confidenceFor(mixed, mode)

  return {
    itemId: item.id,
    ...worst,
    source: missingReceipt ? 'No receipt line on this invented row.' : worst.source,
    confidence,
  }
}

export function demoItemStatus(
  item: SampleItem,
  decisions: Record<string, Decision>,
  mode: ConfidenceMode,
): StatusFilter {
  const decision = decisions[item.id]
  if (decision) return decision.kind
  if (needsPerson(demoSuggestionFor(item, mode).confidence)) return 'needs-person'
  return 'open'
}

export function demoVisibleItems(
  items: readonly SampleItem[],
  query: string,
  status: StatusFilter,
  decisions: Record<string, Decision>,
  mode: ConfidenceMode,
  key: SortKey,
  direction: SortDirection,
): SampleItem[] {
  const needle = query.trim().toLowerCase()
  const filtered = items.filter((item) => {
    const decided = decisions[item.id]?.category.toLowerCase() ?? ''
    const receipt = item.receiptLine.toLowerCase()
    const matchesQuery = !needle
      || item.merchant.toLowerCase().includes(needle)
      || receipt.includes(needle)
      || decided.includes(needle)
    if (!matchesQuery) return false
    if (status === 'all') return true
    return demoItemStatus(item, decisions, mode) === status
  })
  return sortItems(filtered, key, direction)
}

export function demoPartitionBulkAccept(
  itemIds: readonly string[],
  mode: ConfidenceMode,
  decisions: Record<string, Decision>,
  items: readonly SampleItem[],
): { accept: string[]; held: string[] } {
  const accept: string[] = []
  const held: string[] = []
  for (const itemId of itemIds) {
    const item = items.find((entry) => entry.id === itemId)
    if (!item) continue
    if (!decisions[itemId] && needsPerson(demoSuggestionFor(item, mode).confidence)) held.push(itemId)
    else accept.push(itemId)
  }
  return { accept, held }
}

export function demoApplyBulkDecision(
  snapshot: QueueSnapshot,
  itemIds: readonly string[],
  kind: 'accepted' | 'dismissed',
  mode: ConfidenceMode,
  items: readonly SampleItem[],
): QueueSnapshot {
  const next = { ...snapshot.decisions }
  for (const itemId of itemIds) {
    const item = items.find((entry) => entry.id === itemId)
    if (!item) continue
    const suggestion = demoSuggestionFor(item, mode)
    next[itemId] = {
      itemId,
      kind,
      category: kind === 'accepted' ? suggestion.category : item.category,
      note: kind === 'accepted' ? suggestion.summary : '',
    }
  }
  return { decisions: next }
}

export function receiptLabel(item: SampleItem): string {
  return item.receiptLine.trim() ? item.receiptLine : 'No receipt line'
}
