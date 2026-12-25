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
  assert.equal(rangeFromPeel(54), 46)
  assert.equal(rangeFromPeel(100), 0)
  assert.equal(peelFromRange(46), 54)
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
  const handle = plateBox(ORBIT_PARTS.handle)
  assert.equal(handle.y, 97)
  assert.equal(handle.w, 24)
  assert.ok(Math.abs(handle.x - 188.2) < 0.001)
  const status = platePercent(ORBIT_PARTS.status)
  assert.ok(status.x + 100 * 51 / ORBIT_CLIP.w < 54)
  assert.equal(ORBIT_CLIP.w / ORBIT_CLIP.h, 16 / 9)
})

test('reveal copy names the widget and the blueprint without Storybook or waypoint-mission', () => {
  assert.ok(pair)
  assert.equal(pair.rest, 54)
  assert.equal(PROJECT_PREVIEWS.skydio?.src, '/images/skydio-orbit-widget.jpg')
  assert.match(PROJECT_PREVIEWS.skydio?.alt ?? '', /1:59/)
  assert.equal(REVEAL_CAPTION, 'See what drives each part: the config file or the app\'s state.')
  assert.equal(revealValueText(54), '54% widget, 46% blueprint')
  assert.equal(revealValueText(0), 'Blueprint')
  assert.equal(revealButtonLabel(54), 'Show blueprint')
  assert.equal(revealButtonLabel(0), 'Show widget')
  assert.equal(REVEAL_CONTROL_NAME, 'Seam between the widget and the blueprint')
  for (const text of [REVEAL_CAPTION, REVEAL_BLUEPRINT_TEXT, revealValueText(54), revealButtonLabel(0), REVEAL_CONTROL_NAME, PROJECT_PREVIEWS.skydio?.alt ?? '']) {
    assert.equal(text.includes('waypoint-mission'), false)
    assert.equal(text.includes('Storybook'), false)
    assert.equal(text.includes('—'), false)
    assert.equal(text.includes('–'), false)
  }
  assert.match(REVEAL_BLUEPRINT_TEXT, /displayName/)
  assert.match(REVEAL_BLUEPRINT_TEXT, /orbit-slider/)
  assert.match(REVEAL_BLUEPRINT_TEXT, /state: orbitProgress/)
  assert.equal(REVEAL_BLUEPRINT_TEXT.includes('80'), false)
  assert.match(REVEAL_BLUEPRINT_TEXT, /config: displayName/)
  assert.match(REVEAL_BLUEPRINT_TEXT, /state: time/)
  assert.match(REVEAL_BLUEPRINT_TEXT, /\btime\b/)
  assert.equal(REVEAL_BLUEPRINT_TEXT.includes('expanded'), false)
  assert.equal(REVEAL_CAPTION.includes('Drag'), false)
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
