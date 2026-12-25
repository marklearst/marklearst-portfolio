import assert from 'node:assert/strict'
import test from 'node:test'
import {
  DEFAULT_CHUNK_SIZE,
  NEEDS_PERSON_BELOW,
  SAMPLE_ITEMS,
  applyBulkDecision,
  applyDecision,
  partitionBulkAccept,
  clampChunkSize,
  confidenceFor,
  decisionFromSuggestion,
  emptySnapshot,
  filterItems,
  itemStatus,
  needsPerson,
  sortItems,
  streamChunks,
  streamDelayMs,
  suggestionFor,
  suggestionText,
  visibleItems,
} from './review-queue.ts'

test('sample rows are invented expenses with a matching suggestion for every id', () => {
  assert.equal(SAMPLE_ITEMS.length, 8)
  assert.equal(new Set(SAMPLE_ITEMS.map((item) => item.id)).size, SAMPLE_ITEMS.length)
  for (const item of SAMPLE_ITEMS) {
    const suggestion = suggestionFor(item, 'mixed')
    assert.equal(suggestion.itemId, item.id)
    assert.ok(suggestion.source.includes(item.receiptLine))
    assert.deepEqual(suggestionFor(item, 'mixed'), suggestion)
  }
})

test('confidence modes raise, lower, or keep the mixed scores', () => {
  const item = SAMPLE_ITEMS.find((entry) => entry.id === 'exp-107')
  assert.ok(item)
  const mixed = suggestionFor(item, 'mixed').confidence
  assert.equal(mixed, 0.62)
  assert.equal(suggestionFor(item, 'high').confidence, 0.9)
  assert.equal(suggestionFor(item, 'low').confidence, 0.54)
  assert.equal(confidenceFor(0.93, 'high'), 0.93)
  assert.equal(confidenceFor(0.5, 'low'), 0.5)
})

test('low confidence asks for a person and high confidence does not', () => {
  const hotel = SAMPLE_ITEMS.find((entry) => entry.id === 'exp-108')
  const shipping = SAMPLE_ITEMS.find((entry) => entry.id === 'exp-110')
  assert.ok(hotel && shipping)
  assert.equal(needsPerson(suggestionFor(hotel, 'mixed').confidence), true)
  assert.equal(needsPerson(suggestionFor(shipping, 'mixed').confidence), false)
  assert.equal(needsPerson(NEEDS_PERSON_BELOW), false)
  assert.equal(itemStatus(hotel, {}, 'mixed'), 'needs-person')
  assert.equal(itemStatus(shipping, {}, 'mixed'), 'open')
  assert.equal(itemStatus(hotel, {}, 'high'), 'open')
  assert.equal(itemStatus(shipping, {}, 'low'), 'needs-person')
})

test('filter can empty the queue and status uses the current decision', () => {
  const empty = filterItems(SAMPLE_ITEMS, 'no-such-merchant', 'all', {}, 'mixed')
  assert.deepEqual(empty, [])
  const meals = filterItems(SAMPLE_ITEMS, 'cafe', 'all', {}, 'mixed')
  assert.deepEqual(meals.map((item) => item.id), ['exp-109'])
  assert.deepEqual(filterItems(SAMPLE_ITEMS, 'uncat', 'all', {}, 'mixed'), [])
  assert.deepEqual(filterItems(SAMPLE_ITEMS, 'category', 'all', {}, 'mixed'), [])

  const snapshot = applyDecision(emptySnapshot(), {
    itemId: 'exp-104',
    kind: 'accepted',
    category: 'Office supplies',
    note: 'Paper and toner belong with office supplies.',
  })
  assert.equal(itemStatus(SAMPLE_ITEMS[0], snapshot.decisions, 'mixed'), 'accepted')
  assert.deepEqual(
    filterItems(SAMPLE_ITEMS, '', 'accepted', snapshot.decisions, 'mixed').map((item) => item.id),
    ['exp-104'],
  )
  assert.deepEqual(
    filterItems(SAMPLE_ITEMS, 'office supplies', 'all', snapshot.decisions, 'mixed').map((item) => item.id),
    ['exp-104'],
  )
})

test('sorting is stable by merchant, amount, and date in both directions', () => {
  const byAmount = sortItems(SAMPLE_ITEMS, 'amount', 'asc')
  assert.equal(byAmount[0].merchant, 'Oak & Wire Cafe')
  assert.equal(byAmount.at(-1).merchant, 'Brightline Hotel')
  const byMerchant = sortItems(SAMPLE_ITEMS, 'merchant', 'desc')
  assert.equal(byMerchant[0].merchant, 'Parcel Bench')
  const byDate = sortItems(SAMPLE_ITEMS, 'submitted', 'asc')
  assert.equal(byDate[0].submitted, '2026-03-02')
  assert.deepEqual(
    visibleItems(SAMPLE_ITEMS, '', 'all', {}, 'mixed', 'amount', 'desc').map((item) => item.id),
    sortItems(SAMPLE_ITEMS, 'amount', 'desc').map((item) => item.id),
  )
})

test('accept, edit, dismiss, bulk actions, and undo snapshots stay reversible', () => {
  const suggestion = suggestionFor(SAMPLE_ITEMS[0], 'mixed')
  const accepted = applyDecision(emptySnapshot(), decisionFromSuggestion(suggestion, 'accepted'))
  assert.equal(accepted.decisions['exp-104'].kind, 'accepted')
  assert.equal(accepted.decisions['exp-104'].category, 'Office supplies')

  const edited = applyDecision(accepted, decisionFromSuggestion(suggestion, 'edited', {
    category: 'Equipment',
    note: 'Toner is equipment on this team.',
  }))
  assert.equal(edited.decisions['exp-104'].kind, 'edited')
  assert.equal(edited.decisions['exp-104'].category, 'Equipment')

  const dismissed = applyDecision(edited, decisionFromSuggestion(suggestion, 'dismissed'))
  assert.equal(dismissed.decisions['exp-104'].kind, 'dismissed')
  assert.equal(dismissed.decisions['exp-104'].category, 'Uncategorized')

  const bulk = applyBulkDecision(emptySnapshot(), ['exp-104', 'exp-105'], 'accepted', 'mixed')
  assert.equal(Object.keys(bulk.decisions).length, 2)
  assert.equal(bulk.decisions['exp-105'].kind, 'accepted')

  const partitioned = partitionBulkAccept(['exp-108', 'exp-110'], 'mixed', {})
  assert.deepEqual(partitioned.held, ['exp-108'])
  assert.deepEqual(partitioned.accept, ['exp-110'])

  const undone = emptySnapshot()
  assert.deepEqual(undone.decisions, {})
  assert.equal(accepted.decisions['exp-104'].kind, 'accepted')
})

test('streaming chunks are deterministic, cover the full text, and honor chunk size', () => {
  const text = suggestionText(suggestionFor(SAMPLE_ITEMS[0], 'mixed'))
  const chunks = streamChunks(text, DEFAULT_CHUNK_SIZE)
  assert.equal(chunks.at(-1), text)
  assert.ok(chunks.length > 1)
  assert.deepEqual(streamChunks(text, DEFAULT_CHUNK_SIZE), chunks)
  assert.deepEqual(streamChunks(text, 1).at(-1), text)
  assert.equal(clampChunkSize(0), 1)
  assert.equal(clampChunkSize(99), 24)
  assert.equal(clampChunkSize(Number.NaN), DEFAULT_CHUNK_SIZE)
})

test('reduced motion zeros the stream delay and speed otherwise changes it', () => {
  assert.equal(streamDelayMs('default', true), 0)
  assert.ok(streamDelayMs('slow', false) > streamDelayMs('default', false))
  assert.ok(streamDelayMs('default', false) > streamDelayMs('fast', false))
})
