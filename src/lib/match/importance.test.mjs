import test from 'node:test'
import assert from 'node:assert/strict'
import { buildMatchSurface } from './a2ui.ts'
import { applyImportance, createImportanceQueue } from './importance.ts'
import { runDeterministicMatch } from './run.ts'
import { SAMPLE_JOB } from './sample.ts'

function otherImportance(current) {
  return current === 'core' ? 'nice-to-have' : 'core'
}

test('importance edits made before the previous one commits keep both changes', () => {
  const original = runDeterministicMatch(SAMPLE_JOB)
  const [first, second] = original.requirements.filter((row) => !row.aside && !row.conversation)
  assert.ok(first && second, 'sample job has at least two scored requirements')
  const firstChoice = otherImportance(first.importance)
  const secondChoice = otherImportance(second.importance)

  const queue = createImportanceQueue()
  queue.replace(original)

  // Both handlers run against the same committed result, as they do while the
  // first transition is still pending.
  const editA = queue.edit(original, first.text, firstChoice)
  const editB = queue.edit(original, second.text, secondChoice)

  const importanceOf = (result, text) =>
    result.requirements.find((row) => row.text === text)?.importance
  assert.equal(importanceOf(editB.result, first.text), firstChoice)
  assert.equal(importanceOf(editB.result, second.text), secondChoice)

  const both = applyImportance(applyImportance(original, first.text, firstChoice), second.text, secondChoice)
  assert.deepEqual(editB.result.requirements, both.requirements)
  assert.deepEqual(editB.result.score, both.score)
  assert.deepEqual(editB.surface, buildMatchSurface(both))
  assert.equal(editB.status, `Updated ${second.text} to ${secondChoice}. Main result ${both.score?.percent ?? 0}%.`)

  // The earlier transition may still commit first; it only carries the first edit.
  assert.equal(importanceOf(editA.result, first.text), firstChoice)
  assert.equal(queue.isCurrent(editA.generation) && queue.isCurrent(editB.generation), true)

  // Reset importance restores the original reading and drops edits still pending.
  queue.replace(original)
  assert.equal(queue.isCurrent(editA.generation), false)
  assert.equal(queue.isCurrent(editB.generation), false)
  const afterReset = queue.edit(original, second.text, secondChoice)
  assert.equal(importanceOf(afterReset.result, first.text), first.importance)
  assert.equal(importanceOf(afterReset.result, second.text), secondChoice)
  assert.equal(queue.isCurrent(afterReset.generation), true)
})

test('a new run does not inherit importance edits queued for the previous result', () => {
  const original = runDeterministicMatch(SAMPLE_JOB)
  const target = original.requirements.find((row) => !row.aside && !row.conversation)
  assert.ok(target)
  const queue = createImportanceQueue()
  queue.replace(original)
  const stale = queue.edit(original, target.text, otherImportance(target.importance))

  queue.replace(null)
  queue.replace(original)
  assert.equal(queue.isCurrent(stale.generation), false)
  const fresh = queue.edit(original, target.text, otherImportance(target.importance))
  assert.deepEqual(fresh.result.requirements, stale.result.requirements)
})
