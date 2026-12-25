import assert from 'node:assert/strict'
import test from 'node:test'
import {
  HOME_REVIEW_IDS,
  applyHomeReviewChunk,
  beginHomeReviewEdit,
  canDecideHomeReview,
  completeHomeReviewStream,
  createHomeReviewSession,
  decideHomeReview,
  homeReviewDecisionLines,
  homeReviewItem,
  homeReviewItems,
  homeReviewSuggestion,
  receiptLines,
  restartHomeReview,
  setHomeReviewEdit,
  settleHomeReviewStream,
  suggestionRevealed,
  undoHomeReview,
  beginHomeReviewReason,
} from './home-review.ts'
import { needsPerson, suggestionFor } from './review-queue.ts'

test('home review uses three sample receipts, including one that needs a person', () => {
  const items = homeReviewItems()
  assert.deepEqual(items.map((item) => item.id), [...HOME_REVIEW_IDS])
  const session = createHomeReviewSession()
  const first = homeReviewItem(session)
  const suggestion = homeReviewSuggestion(session)
  assert.equal(first?.id, 'exp-104')
  assert.equal(session.phase, 'ready')
  assert.equal(session.streamed, suggestion.summary)
  assert.deepEqual(receiptLines(first.receiptLine), ['A4 paper, 5 reams', 'toner cartridge'])
  assert.equal(needsPerson(suggestionFor(items[1], 'mixed').confidence), true)
  assert.equal(needsPerson(suggestion.confidence), false)
})

test('accept moves to the next receipt and starts its stream', () => {
  const start = createHomeReviewSession()
  const { session, announcement } = decideHomeReview(start, 'accepted')
  assert.match(announcement, /Accepted Office supplies for Harbor Office Supply/)
  assert.equal(session.index, 1)
  assert.equal(session.phase, 'reading')
  assert.equal(session.streamed, '')
  assert.equal(suggestionRevealed(session), false)
  assert.equal(session.snapshot.decisions['exp-104'].kind, 'accepted')
  assert.equal(canDecideHomeReview(session), false)
  const revealed = beginHomeReviewReason(session)
  assert.equal(revealed.phase, 'streaming')
  assert.equal(suggestionRevealed(revealed), true)
})

test('edit saves a changed category, then dismiss records the third receipt', () => {
  let session = createHomeReviewSession()
  session = decideHomeReview(session, 'accepted').session
  session = completeHomeReviewStream(applyHomeReviewChunk(beginHomeReviewReason(session), 'Printed')).session
  assert.equal(session.phase, 'needs-person')
  session = beginHomeReviewEdit(session)
  session = setHomeReviewEdit(session, { category: 'Equipment', note: 'Workshop printing is equipment here.' })
  const edited = decideHomeReview(session, 'edited', {
    category: session.editCategory,
    note: session.editNote,
  })
  assert.match(edited.announcement, /Saved an edited category for Fieldnote Print Co/)
  assert.equal(edited.session.snapshot.decisions['exp-107'].kind, 'edited')
  assert.equal(edited.session.snapshot.decisions['exp-107'].category, 'Equipment')
  session = completeHomeReviewStream(beginHomeReviewReason(edited.session)).session
  const dismissed = decideHomeReview(session, 'dismissed')
  assert.match(dismissed.announcement, /Dismissed the suggestion for Parcel Bench/)
  assert.equal(dismissed.session.phase, 'done')
  assert.equal(dismissed.session.snapshot.decisions['exp-110'].kind, 'dismissed')
})

test('undo walks back across receipts, including after the review is finished', () => {
  let session = createHomeReviewSession()
  session = decideHomeReview(session, 'accepted').session
  session = completeHomeReviewStream(beginHomeReviewReason(session)).session
  session = decideHomeReview(session, 'dismissed').session
  session = completeHomeReviewStream(beginHomeReviewReason(session)).session
  session = decideHomeReview(session, 'accepted').session
  assert.equal(session.phase, 'done')

  let undone = undoHomeReview(session)
  assert.equal(undone.announcement, 'Undid the last decision.')
  assert.equal(undone.session.phase, 'ready')
  assert.equal(homeReviewItem(undone.session)?.id, 'exp-110')
  assert.equal(undone.session.snapshot.decisions['exp-110'], undefined)

  undone = undoHomeReview(undone.session)
  assert.equal(homeReviewItem(undone.session)?.id, 'exp-107')
  undone = undoHomeReview(undone.session)
  assert.equal(homeReviewItem(undone.session)?.id, 'exp-104')
  assert.equal(undone.session.snapshot.decisions['exp-104'], undefined)
  assert.equal(undoHomeReview(undone.session).announcement, '')
})

test('finish lists each decision and start again restores the first complete receipt', () => {
  let session = createHomeReviewSession()
  session = decideHomeReview(session, 'accepted').session
  session = completeHomeReviewStream(beginHomeReviewReason(session)).session
  session = beginHomeReviewEdit(session)
  session = decideHomeReview(session, 'edited', { category: 'Meals', note: 'Handouts for a meal event.' }).session
  session = completeHomeReviewStream(beginHomeReviewReason(session)).session
  session = decideHomeReview(session, 'dismissed').session
  const lines = homeReviewDecisionLines(session)
  assert.deepEqual(lines.map((line) => line.decision?.kind), ['accepted', 'edited', 'dismissed'])
  session = restartHomeReview()
  assert.equal(session.phase, 'ready')
  assert.equal(homeReviewItem(session)?.id, 'exp-104')
  assert.equal(Object.keys(session.snapshot.decisions).length, 0)
  assert.equal(session.undoStack.length, 0)
})

test('leaving mid-stream shows the full suggestion and does not keep streaming', () => {
  let session = decideHomeReview(createHomeReviewSession(), 'accepted').session
  session = applyHomeReviewChunk(beginHomeReviewReason(session), 'Printed handouts')
  assert.equal(session.phase, 'streaming')
  session = settleHomeReviewStream(session)
  const suggestion = homeReviewSuggestion(session)
  assert.equal(session.phase, 'needs-person')
  assert.equal(session.streamed, suggestion.summary)
  assert.equal(settleHomeReviewStream(session), session)
})
