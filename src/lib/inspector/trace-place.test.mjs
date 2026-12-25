import assert from 'node:assert/strict'
import { test } from 'node:test'
import { covered, placeTraceCard } from './trace-place.ts'

const card = { width: 320, height: 240 }

test('a phone card sits on the opposite edge from the inspected element', () => {
  const topTarget = placeTraceCard({
    target: { x: 20, y: 90, width: 350, height: 80 },
    card,
    view: { width: 390, height: 844 },
    header: 72,
    gap: 12,
    narrow: true,
  })
  assert.equal(topTarget.above, false)

  const bottomTarget = placeTraceCard({
    target: { x: 20, y: 700, width: 350, height: 80 },
    card,
    view: { width: 390, height: 844 },
    header: 72,
    gap: 12,
    narrow: true,
  })
  assert.equal(bottomTarget.above, true)
})

test('a desktop card prefers a side that does not cover the element', () => {
  const place = placeTraceCard({
    target: { x: 72, y: 400, width: 480, height: 120 },
    card,
    view: { width: 1440, height: 900 },
    header: 80,
    gap: 16,
    narrow: false,
  })
  assert.equal(place.above, false)
  assert.ok(place.left !== undefined && place.top !== undefined)
  assert.equal(covered(
    { x: 72, y: 400, width: 480, height: 120 },
    { x: place.left, y: place.top, width: card.width, height: card.height },
  ), 0)
})
