import assert from 'node:assert/strict'
import { test } from 'node:test'
import { inspectInput, inspectOnAnnouncement, inspectPrompt, inspectWhy } from './inspect-copy.ts'

test('the prompt uses the verb for the input in use', () => {
  assert.equal(inspectPrompt('touch'), 'Tap an element to see how it is styled.')
  assert.equal(inspectPrompt('mouse'), 'Point to an element to see how it is styled.')
  assert.equal(inspectPrompt('keyboard'), 'Tab to an element to see how it is styled.')
})

test('keyboard wins over a previous touch, and touch wins over mouse', () => {
  assert.equal(inspectInput(true, true), 'keyboard')
  assert.equal(inspectInput(false, true), 'touch')
  assert.equal(inspectInput(false, false), 'mouse')
})

test('the opening announcement names Escape and the current verb', () => {
  assert.equal(
    inspectOnAnnouncement('touch'),
    'Inspect on. Tap an element to see how it is styled. Escape stops inspecting.',
  )
})

test('the why line reads the live token count', () => {
  assert.equal(inspectWhy({ tokens: 164 }), 'Primitree, my token tool, checks all 164 of these named values on every deploy.')
  assert.equal(inspectWhy({ tokens: 12 }), 'Primitree, my token tool, checks all 12 of these named values on every deploy.')
})
