import assert from 'node:assert/strict'
import test from 'node:test'
import { getHomeGlucoseSamples } from './home-glucose.ts'
import { HAILSTORM_STATES, HAILSTORM_VARIANTS, hailstormPaint } from './hailstorm-home.ts'

test('home glucose samples match the case study reports', () => {
  const [complete, missing, empty] = getHomeGlucoseSamples()
  assert.equal(complete.timeInRange, 85.6)
  assert.equal(complete.gmi, 6.5)
  assert.equal(complete.meetsCGMStandard, true)
  assert.equal(missing.activePercent, 66.7)
  assert.equal(missing.meetsCGMStandard, false)
  assert.equal(missing.valid, true)
  assert.equal(empty.valid, false)
  assert.equal(empty.timeInRange, null)
})

test('hailstorm paints every variant and state from published tokens', () => {
  for (const variant of HAILSTORM_VARIANTS) {
    for (const state of HAILSTORM_STATES) {
      const result = hailstormPaint(variant.id, state.id)
      assert.ok(result.labelRatio >= 1)
      assert.equal(Boolean(result.ring), state.id === 'focus')
    }
  }
  assert.equal(Number(hailstormPaint('primary', 'rest').labelRatio.toFixed(2)), 4.29)
})
