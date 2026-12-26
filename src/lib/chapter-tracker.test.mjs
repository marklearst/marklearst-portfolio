import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  computeActiveSection,
  computeDockProgress,
  computeTransitionDirection,
  createInterruptibleJump,
  shortenChapterLabel,
} from './chapter-tracker.ts'

test('computeActiveSection picks the last section past the trigger line', () => {
  const landingOffsets = [140, 140, 140, 140]
  assert.equal(computeActiveSection({ tops: [220, 900, 1600, 2300], landingOffsets, line: 240 }), 0)
  assert.equal(computeActiveSection({ tops: [-400, 210, 920, 1650], landingOffsets, line: 240 }), 1)
  assert.equal(computeActiveSection({ tops: [-1200, -500, 120, 800], landingOffsets, line: 240 }), 2)
  assert.equal(computeActiveSection({ tops: [-1800, -1100, -400, 180], landingOffsets, line: 240 }), 3)
})

test('computeActiveSection activates the final section when scrolled to the bottom', () => {
  assert.equal(
    computeActiveSection({ tops: [-900, -200, 420], landingOffsets: [120, 120, 120], line: 220, atBottom: true }),
    2,
  )
})

test('computeDockProgress ramps smoothly from 0 to 1 right before the header', () => {
  assert.equal(computeDockProgress(180, 80, 48, 12), 0)
  assert.equal(computeDockProgress(92, 80, 48, 12), 0)
  assert.equal(computeDockProgress(68, 80, 48, 12), 0.5)
  assert.equal(computeDockProgress(44, 80, 48, 12), 1)
  assert.equal(computeDockProgress(-200, 80, 48, 12), 1)
})

test('computeTransitionDirection follows forward and backward section transitions', () => {
  assert.equal(computeTransitionDirection(0, 1), 1)
  assert.equal(computeTransitionDirection(1, 3), 1)
  assert.equal(computeTransitionDirection(3, 1), -1)
  assert.equal(computeTransitionDirection(2, 0), -1)
  assert.equal(computeTransitionDirection(2, 2), 1)
})

test('shortenChapterLabel preserves short titles and trims long titles on word boundaries', () => {
  assert.equal(shortenChapterLabel('This site runs on it'), 'This site runs on it')
  assert.equal(
    shortenChapterLabel('Renames, generated files, and the config', 28),
    'Renames, generated files…',
  )
})

test('createInterruptibleJump locks target until arrival and cancels immediately on user scroll', () => {
  const jump = createInterruptibleJump()
  jump.start(3, 2400, 1000)

  // Mid-flight: stays locked to target index 3 even while passing through section 1
  assert.equal(jump.resolve(1, 900, 1200), 3)

  // Manual user scroll interrupts immediately
  jump.cancel()
  assert.equal(jump.state().targetIndex, null)
  assert.equal(jump.resolve(1, 900, 1250), 1)

  // Re-click to section 2: arrives cleanly within 16px and unlocks
  jump.start(2, 1600, 2000)
  assert.equal(jump.resolve(0, 400, 2100), 2)
  assert.equal(jump.resolve(2, 1592, 2450), 2)
  assert.equal(jump.state().targetIndex, null)
})

test('createInterruptibleJump releases automatically after timeout so rapid jumps never stick', () => {
  const jump = createInterruptibleJump()
  jump.start(3, 3000, 100)
  assert.equal(jump.resolve(1, 1200, 1200, 950), 1)
  assert.equal(jump.state().targetIndex, null)
})

test('ChapterNav renders vertical tick cluster, transitioning active title, and chapter menu without red outline box', () => {
  const tsx = readFileSync(new URL('../components/navigation/ChapterNav.tsx', import.meta.url), 'utf8')
  const css = readFileSync(new URL('../components/navigation/ChapterNav.module.css', import.meta.url), 'utf8')
  assert.ok(tsx.includes('AnimatePresence'), 'expected AnimatePresence for active chapter title crossfade')
  assert.ok(tsx.includes('aria-expanded={menuOpen}'), 'expected right-side chapter menu trigger with aria-expanded')
  assert.ok(tsx.includes("event.key === 'Escape'"), 'expected Escape key dismissal for chapter menu')
  assert.ok(!css.includes('.indicator {'), 'old red-outline indicator box should be removed')
})
