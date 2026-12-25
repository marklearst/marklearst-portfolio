import assert from 'node:assert/strict'
import test from 'node:test'
import { clampPercent, peelFromGuide, peelFromRange, rangeFromPeel } from './seam.ts'
import { revealButtonLabel, revealCaption, revealControlName, revealValueText } from './project-reveal-copy.ts'
import { PROJECT_REVEALS } from '../../data/project-reveals.ts'
import { previewOwnsPointer } from './work-swipe-intent.ts'

const pair = PROJECT_REVEALS.skydio

test('range values reverse so the thumb tracks a left to right seam', () => {
  assert.equal(rangeFromPeel(0), 100)
  assert.equal(rangeFromPeel(84), 16)
  assert.equal(rangeFromPeel(100), 0)
  assert.equal(peelFromRange(16), 84)
  assert.equal(peelFromRange(0), 100)
  assert.equal(clampPercent(-4), 0)
  assert.equal(clampPercent(140), 100)
})

test('a grab reads the seam from the guide, including a mid-animation position', () => {
  const sheet = { left: 100, width: 400 }
  assert.equal(peelFromGuide(sheet, { left: 100, width: 0 }), 0)
  assert.equal(peelFromGuide(sheet, { left: 288, width: 24 }), 50)
  assert.equal(peelFromGuide(sheet, { left: 432, width: 24 }), 86)
  assert.equal(peelFromGuide({ left: 0, width: 0 }, { left: 10, width: 10 }), 0)
  assert.equal(peelFromGuide(sheet, { left: 40, width: 24 }), 0)
  assert.equal(peelFromGuide(sheet, { left: 520, width: 24 }), 100)
})

test('the resting seam keeps the widget intact and the copy never calls the catalog Orbit Mode', () => {
  assert.ok(pair)
  assert.ok(pair.rest > 80 && pair.rest < 92)
  assert.equal(revealCaption(pair), 'Orbit Mode story on the left. Architecture page on the right, with ACTION_CONFIGS open on waypoint-mission.')
  assert.equal(revealValueText(pair, 84), '84% Orbit Mode story, 16% Architecture page')
  assert.equal(revealValueText(pair, 0), 'Architecture page')
  assert.equal(revealButtonLabel(pair, 84), 'Show Architecture page')
  assert.equal(revealButtonLabel(pair, 0), 'Show Orbit Mode story')
  assert.equal(revealControlName(pair), 'Seam between the Orbit Mode story and the Architecture page')
  for (const text of [
    revealCaption(pair),
    revealValueText(pair, 0), revealValueText(pair, 84),
    revealButtonLabel(pair, 0), revealButtonLabel(pair, 84),
    revealControlName(pair),
  ]) {
    assert.equal(/orbit mode'?s config/i.test(text), false)
    assert.equal(text.includes('—'), false)
    assert.equal(text.includes('–'), false)
  }
})

function node(matches) {
  return {
    closest(selector) {
      return matches.includes(selector) ? this : null
    },
  }
}

test('a swipe starts on the preview and never on the seam control', () => {
  assert.equal(previewOwnsPointer(node(['[data-work-preview]'])), true)
  assert.equal(previewOwnsPointer(node(['[data-work-preview]', '[data-seam-control]'])), false)
  assert.equal(previewOwnsPointer(node(['[data-seam-control]'])), false)
  assert.equal(previewOwnsPointer(node([])), false)
  assert.equal(previewOwnsPointer(null), false)
})
