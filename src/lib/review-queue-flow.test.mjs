import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { SAMPLE_ITEMS, applyDecision, decisionFromSuggestion, emptySnapshot } from './review-queue.ts'
import { WORST_CASE_ITEMS, demoSuggestionFor } from './review-queue-demo.ts'
import {
  FLOW_ITEM_IDS,
  flowItems,
  holdFor,
  isTypingTarget,
  nextUndecided,
  pillFor,
  queueComplete,
  reviewedCount,
  shortcutFor,
  stepIndex,
  summarize,
} from './review-queue-flow.ts'

const ROOT = process.cwd()
const DEMO = fs.readFileSync(path.join(ROOT, 'src/components/artifacts/review-queue/ReviewQueueDemo.tsx'), 'utf8')

test('the queue opens on four receipts, starting with one that is ready', () => {
  const items = flowItems('normal')
  assert.equal(items.length, 4)
  assert.deepEqual(items.map((item) => item.id), [...FLOW_ITEM_IDS])
  for (const item of items) assert.ok(SAMPLE_ITEMS.includes(item))
  assert.equal(pillFor(items[0], {}, 'mixed'), 'ready')
  assert.equal(pillFor(items[1], {}, 'mixed'), 'needs-review')
})

test('worst-case rows stay reachable from the scenario switch', () => {
  assert.equal(flowItems('worst').length, WORST_CASE_ITEMS.length)
})

test('low confidence, a missing receipt line, and a policy conflict each hold Accept with a reason', () => {
  const items = flowItems('normal')
  const fieldnote = items[1]
  const low = holdFor(fieldnote, demoSuggestionFor(fieldnote, 'mixed'))
  assert.equal(low?.reason, 'low-confidence')
  assert.match(low.title, /Accept is held/)
  assert.match(low.title, /62%/)
  assert.ok(low.check.length > 0)

  const hotel = items[3]
  assert.equal(holdFor(hotel, demoSuggestionFor(hotel, 'mixed'))?.reason, 'policy')
  // A policy conflict still holds Accept when the confidence setting raises the score.
  assert.equal(holdFor(hotel, demoSuggestionFor(hotel, 'high'))?.reason, 'policy')

  const missing = WORST_CASE_ITEMS.find((item) => item.id === 'worst-missing-receipt')
  assert.equal(holdFor(missing, demoSuggestionFor(missing, 'high'))?.reason, 'missing-receipt')

  const harbor = items[0]
  assert.equal(holdFor(harbor, demoSuggestionFor(harbor, 'mixed')), null)
})

test('low confidence mode holds every undecided receipt, and pills follow decisions', () => {
  const items = flowItems('normal')
  for (const item of items) assert.equal(pillFor(item, {}, 'low'), 'needs-review')
  let snapshot = emptySnapshot()
  const suggestion = demoSuggestionFor(items[0], 'mixed')
  snapshot = applyDecision(snapshot, decisionFromSuggestion(suggestion, 'accepted'))
  snapshot = applyDecision(snapshot, decisionFromSuggestion(demoSuggestionFor(items[1], 'mixed'), 'edited', { category: 'Travel', note: '' }))
  snapshot = applyDecision(snapshot, decisionFromSuggestion(demoSuggestionFor(items[2], 'mixed'), 'dismissed'))
  assert.equal(pillFor(items[0], snapshot.decisions, 'mixed'), 'accepted')
  assert.equal(pillFor(items[1], snapshot.decisions, 'mixed'), 'edited')
  assert.equal(pillFor(items[2], snapshot.decisions, 'mixed'), 'dismissed')
  assert.equal(reviewedCount(items, snapshot.decisions), 3)
  assert.equal(queueComplete(items, snapshot.decisions), false)
  assert.equal(nextUndecided(items, snapshot.decisions, items[2].id), items[3].id)
  snapshot = applyDecision(snapshot, decisionFromSuggestion(demoSuggestionFor(items[3], 'mixed'), 'accepted'))
  assert.equal(queueComplete(items, snapshot.decisions), true)
  assert.equal(nextUndecided(items, snapshot.decisions, items[0].id), null)
  assert.deepEqual(summarize(items, snapshot.decisions), { accepted: 2, edited: 1, dismissed: 1, total: 4 })
})

test('next undecided wraps around and J/K wrap at the ends', () => {
  const items = flowItems('normal')
  const decisions = { [items[0].id]: { itemId: items[0].id, kind: 'accepted', category: 'Office supplies', note: '' } }
  assert.equal(nextUndecided(items, decisions, items[3].id), items[1].id)
  assert.equal(stepIndex(4, 3, 1), 0)
  assert.equal(stepIndex(4, 0, -1), 3)
})

test('keyboard shortcuts map J K A E D Z and ignore modified keys', () => {
  assert.equal(shortcutFor('j', {}), 'next')
  assert.equal(shortcutFor('K', {}), 'prev')
  assert.equal(shortcutFor('ArrowDown', {}), 'next')
  assert.equal(shortcutFor('a', {}), 'accept')
  assert.equal(shortcutFor('E', {}), 'edit')
  assert.equal(shortcutFor('d', {}), 'dismiss')
  assert.equal(shortcutFor('z', {}), 'undo')
  assert.equal(shortcutFor('z', { metaKey: true }), null)
  assert.equal(shortcutFor('a', { ctrlKey: true }), null)
  assert.equal(shortcutFor('x', {}), null)
})

test('typing in a field never triggers a shortcut', () => {
  assert.equal(isTypingTarget({ tagName: 'INPUT', type: 'text' }), true)
  assert.equal(isTypingTarget({ tagName: 'INPUT', type: 'number' }), true)
  assert.equal(isTypingTarget({ tagName: 'INPUT', type: 'search' }), true)
  assert.equal(isTypingTarget({ tagName: 'TEXTAREA' }), true)
  assert.equal(isTypingTarget({ tagName: 'SELECT' }), true)
  assert.equal(isTypingTarget({ tagName: 'DIV', isContentEditable: true }), true)
  assert.equal(isTypingTarget({ tagName: 'INPUT', type: 'checkbox' }), false)
  assert.equal(isTypingTarget({ tagName: 'INPUT', type: 'radio' }), false)
  assert.equal(isTypingTarget({ tagName: 'BUTTON' }), false)
  assert.equal(isTypingTarget(null), false)
})

test('the page arrives with the first receipt open and the scenarios folded away', () => {
  assert.match(DEMO, /items\[0\]\?\.id/)
  assert.match(DEMO, /<details className=\{styles\.drawer\}>/)
  assert.doesNotMatch(DEMO, /<details[^>]*\sopen/)
  assert.match(DEMO, /Test scenarios &amp; live code/)
  assert.match(DEMO, /Start over/)
  assert.match(DEMO, /reviewed/)
  assert.doesNotMatch(DEMO, /Select a row to stream/)
  assert.doesNotMatch(DEMO, /createRequire/)
})
