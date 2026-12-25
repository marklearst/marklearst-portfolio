import assert from 'node:assert/strict'
import test from 'node:test'
import {
  CLOSED,
  OPEN,
  excerptRegion,
  interruptionLine,
  pointerVelocity,
  releaseTarget,
  resist,
  withLiveSpringValues,
} from './interruptible-motion.ts'

test('a slow drag released near the middle goes to the nearest end', () => {
  assert.equal(releaseTarget({ position: 0.46, velocity: 0.1 }), CLOSED)
  assert.equal(releaseTarget({ position: 0.54, velocity: -0.1 }), OPEN)
  assert.equal(releaseTarget({ position: 0.5, velocity: 0 }), OPEN)
})

test('a fast throw against the current position still picks the end it was heading for', () => {
  assert.equal(releaseTarget({ position: 0.82, velocity: -4 }), CLOSED)
  assert.equal(releaseTarget({ position: 0.18, velocity: 4 }), OPEN)
})

test('past either end, a release goes to that end unless the throw is heading back', () => {
  assert.equal(releaseTarget({ position: -0.12, velocity: -0.2 }), CLOSED)
  assert.equal(releaseTarget({ position: 1.14, velocity: 0.3 }), OPEN)
  assert.equal(releaseTarget({ position: 1.08, velocity: -4 }), CLOSED)
  assert.equal(releaseTarget({ position: -0.08, velocity: 4 }), OPEN)
})

test('resistance stays 1:1 inside the ends and softens past them', () => {
  assert.equal(resist(0.4), 0.4)
  const pastOpen = resist(1.4)
  assert.ok(pastOpen > 1 && pastOpen < 1.4, `past open settled at ${pastOpen}`)
  const pastClosed = resist(-0.4)
  assert.ok(pastClosed < 0 && pastClosed > -0.4, `past closed settled at ${pastClosed}`)
})

test('pointer velocity uses the last samples, in pixels per second', () => {
  const speed = pointerVelocity([
    { time: 0, y: 0 },
    { time: 50, y: 40 },
  ])
  assert.equal(speed, 800)
})

test('a drag held still for 100 ms or more counts as slow, even if the last samples were fast', () => {
  const samples = [
    { time: 0, y: 0 },
    { time: 40, y: 48 },
  ]
  assert.equal(pointerVelocity(samples, 40), 1200)
  assert.equal(pointerVelocity(samples, 140), 0)
  assert.equal(releaseTarget({ position: 0.7, velocity: pointerVelocity(samples, 140) / 200 }), OPEN)
})

test('the interruption line compares speed just before and just after, with up and down', () => {
  assert.equal(
    interruptionLine(
      { transition: -650, spring: -800 },
      { transition: 2600, spring: -420 },
    ),
    'Transition: 650 px/s up, then 2600 px/s down one frame later. Spring: 800 px/s up, then slowed.',
  )
  assert.equal(
    interruptionLine(
      { transition: -650, spring: -800 },
      { transition: 2600, spring: 180 },
    ),
    'Transition: 650 px/s up, then 2600 px/s down one frame later. Spring: 800 px/s up, then slowed and turned.',
  )
})

test('excerpt regions come from the source markers', () => {
  const source = [
    'before',
    '// excerpt:demo-start',
    '  const value = 1',
    '// excerpt:demo-end',
    'after',
  ].join('\n')
  assert.equal(excerptRegion(source, 'demo'), 'const value = 1')
})

test('live duration and bounce replace the running calls in the excerpt', () => {
  const shown = withLiveSpringValues('createSpring(write, () => sheetDurationMs(), () => bounceNow())', 280, 0.2)
  assert.equal(shown, 'createSpring(write, () => 280, () => 0.2)')
})
