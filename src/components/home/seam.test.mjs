import assert from 'node:assert/strict'
import test from 'node:test'
import { clampPercent, peelFromGuide, peelFromRange, rangeFromPeel } from './seam.ts'
import { REVEAL_BLUEPRINT_TEXT, REVEAL_CAPTION, REVEAL_CONTROL_NAME, revealButtonLabel, revealValueText } from './project-reveal-copy.ts'
import { PROJECT_REVEALS } from '../../data/project-reveals.ts'
import { PROJECT_PREVIEWS } from '../../data/project-previews.ts'
import { ORBIT_CLIP, ORBIT_PARTS, plateBox, platePercent } from './skydio-orbit-plate.ts'
import { previewOwnsPointer } from './work-swipe-intent.ts'

const pair = PROJECT_REVEALS.skydio

test('range values reverse so the thumb tracks a left to right seam', () => {
  assert.equal(rangeFromPeel(0), 100)
  assert.equal(rangeFromPeel(70), 30)
  assert.equal(rangeFromPeel(100), 0)
  assert.equal(peelFromRange(30), 70)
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

test('plate boxes come from the measured story viewport and the close-up clip', () => {
  assert.deepEqual(plateBox(ORBIT_PARTS.widget), { x: 40, y: 46, w: 240, h: 88 })
  assert.deepEqual(plateBox(ORBIT_PARTS.handle), { x: 188, y: 97, w: 24, h: 24 })
  const status = platePercent(ORBIT_PARTS.status)
  assert.ok(status.x + status.w < 70)
  assert.equal(ORBIT_CLIP.w / ORBIT_CLIP.h, 16 / 9)
})

test('reveal copy names the widget and the blueprint without Storybook or waypoint-mission', () => {
  assert.ok(pair)
  assert.equal(pair.rest, 70)
  assert.equal(PROJECT_PREVIEWS.skydio?.src, '/images/skydio-orbit-widget.jpg')
  assert.match(PROJECT_PREVIEWS.skydio?.alt ?? '', /1:59/)
  assert.equal(REVEAL_CAPTION, 'The live widget, and whether each part comes from its config file or the app\'s state.')
  assert.equal(revealValueText(70), '70% widget, 30% blueprint')
  assert.equal(revealValueText(0), 'Blueprint')
  assert.equal(revealButtonLabel(70), 'Show blueprint')
  assert.equal(revealButtonLabel(0), 'Show widget')
  assert.equal(REVEAL_CONTROL_NAME, 'Seam between the widget and the blueprint')
  for (const text of [REVEAL_CAPTION, REVEAL_BLUEPRINT_TEXT, revealValueText(70), revealButtonLabel(0), REVEAL_CONTROL_NAME, PROJECT_PREVIEWS.skydio?.alt ?? '']) {
    assert.equal(text.includes('waypoint-mission'), false)
    assert.equal(text.includes('Storybook'), false)
    assert.equal(text.includes('—'), false)
    assert.equal(text.includes('–'), false)
  }
  assert.match(REVEAL_BLUEPRINT_TEXT, /displayName/)
  assert.match(REVEAL_BLUEPRINT_TEXT, /orbit-slider/)
  assert.match(REVEAL_BLUEPRINT_TEXT, /orbitProgress 80/)
  assert.match(REVEAL_BLUEPRINT_TEXT, /\btime\b/)
  assert.match(REVEAL_BLUEPRINT_TEXT, /expanded/)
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
