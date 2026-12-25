import assert from 'node:assert/strict'
import test from 'node:test'
import { SAMPLE_ITEMS, needsPerson, suggestionFor } from './review-queue.ts'
import {
  DEFAULT_REVIEW_QUEUE_SETTINGS,
  WORST_CASE_ITEMS,
  demoItems,
  demoSuggestionFor,
  parseReviewQueueSearch,
  serializeReviewQueueSearch,
} from './review-queue-demo.ts'

test('worst-case rows cover the layout cases and stay off the Home sample set', () => {
  assert.equal(demoItems('normal'), SAMPLE_ITEMS)
  assert.equal(WORST_CASE_ITEMS.length, 6)
  assert.ok(WORST_CASE_ITEMS.some((item) => item.merchant.length > 40 && !item.merchant.includes(' ')))
  assert.ok(WORST_CASE_ITEMS.some((item) => item.receiptLine === ''))
  assert.ok(WORST_CASE_ITEMS.some((item) => item.amount === 0))
  assert.ok(WORST_CASE_ITEMS.some((item) => item.amount < 0))
  assert.ok(WORST_CASE_ITEMS.some((item) => item.amount >= 1_000_000))
  assert.ok(WORST_CASE_ITEMS.some((item) => item.receiptLine.length > 80))
  const homeIds = new Set(SAMPLE_ITEMS.map((item) => item.id))
  for (const item of WORST_CASE_ITEMS) {
    assert.equal(homeIds.has(item.id), false)
  }
})

test('a missing receipt line never produces a confident suggestion', () => {
  const missing = WORST_CASE_ITEMS.find((item) => item.id === 'worst-missing-receipt')
  assert.ok(missing)
  for (const mode of ['mixed', 'high', 'low']) {
    const suggestion = demoSuggestionFor(missing, mode)
    assert.equal(needsPerson(suggestion.confidence), true)
    assert.ok(suggestion.confidence < 0.7)
    assert.match(suggestion.source, /No receipt line/)
  }
})

test('Home sample suggestions stay the same when the article helpers load', () => {
  for (const item of SAMPLE_ITEMS) {
    assert.deepEqual(demoSuggestionFor(item, 'mixed'), suggestionFor(item, 'mixed'))
  }
})

test('URL settings keep only non-defaults and ignore junk', () => {
  assert.deepEqual(parseReviewQueueSearch({}), DEFAULT_REVIEW_QUEUE_SETTINGS)
  assert.deepEqual(
    parseReviewQueueSearch({
      speed: 'warp',
      confidence: 'maybe',
      fail: 'yes',
      chunk: 'nope',
      data: 'huge',
      q: 'typed text',
      decision: 'accepted',
    }),
    DEFAULT_REVIEW_QUEUE_SETTINGS,
  )
  const parsed = parseReviewQueueSearch({
    speed: 'slow',
    confidence: 'low',
    fail: '1',
    chunk: '12',
    data: 'worst',
  })
  assert.deepEqual(parsed, {
    speed: 'slow',
    confidence: 'low',
    fail: true,
    chunk: 12,
    data: 'worst',
  })
  assert.equal(serializeReviewQueueSearch(DEFAULT_REVIEW_QUEUE_SETTINGS), '')
  assert.equal(
    serializeReviewQueueSearch(parsed),
    'speed=slow&confidence=low&fail=1&chunk=12&data=worst',
  )
  assert.equal(parseReviewQueueSearch({ chunk: '99' }).chunk, 8)
  assert.equal(parseReviewQueueSearch({ chunk: '-9' }).chunk, 8)
  assert.equal(parseReviewQueueSearch({ chunk: '2.5' }).chunk, 8)
  assert.equal(parseReviewQueueSearch({ chunk: '1' }).chunk, 1)
  assert.equal(parseReviewQueueSearch({ chunk: '24' }).chunk, 24)
  assert.equal(parseReviewQueueSearch({ chunk: '0' }).chunk, 8)
})
