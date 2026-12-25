import assert from 'node:assert/strict'
import test from 'node:test'
import {
  CLOSED,
  OPEN,
  excerptRegion,
  interruptionLine,
  pointerVelocity,
  recordInterruption,
  recordPaintedFrame,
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

function timesNeverGoDown(samples) {
  for (let i = 1; i < samples.length; i += 1) {
    assert.ok(samples[i].t >= samples[i - 1].t, `time went from ${samples[i - 1].t} to ${samples[i].t}`)
  }
}

function marksMatchSamples(samples, marks) {
  const times = new Set(samples.map((sample) => sample.t))
  for (const mark of marks) assert.ok(times.has(mark), `mark ${mark} is not a recorded sample`)
}

test('a reverse between two frames stamps the mark on the last painted sample', () => {
  let samples = []
  let marks = []
  samples = recordPaintedFrame(samples, { t: 16, transition: 0.2, spring: 0.2 })
  samples = recordPaintedFrame(samples, { t: 32, transition: 0.45, spring: 0.4 })
  const interrupted = recordInterruption(samples, marks, { t: 32, transition: 0.45, spring: 0.4 })
  samples = recordPaintedFrame(interrupted.samples, { t: 48, transition: 0.3, spring: 0.42 })
  marks = interrupted.marks
  timesNeverGoDown(samples)
  marksMatchSamples(samples, marks)
  assert.equal(samples.length, 3)
  assert.deepEqual(marks, [32])
})

test('a grab stamps the mark on the frame that was painted when the sheet was caught', () => {
  let samples = recordPaintedFrame([], { t: 10, transition: 0.1, spring: 0.1 })
  samples = recordPaintedFrame(samples, { t: 26, transition: 0.3, spring: 0.28 })
  const grabbed = recordInterruption(samples, [], { t: 26, transition: 0.3, spring: 0.28 })
  timesNeverGoDown(grabbed.samples)
  marksMatchSamples(grabbed.samples, grabbed.marks)
  assert.equal(grabbed.samples.length, 2)
  assert.deepEqual(grabbed.marks, [26])
})

test('a throw keeps sample times moving forward and marks the release frame', () => {
  let samples = []
  let marks = []
  for (const t of [0, 16, 32, 48]) {
    samples = recordPaintedFrame(samples, { t, transition: 0.5, spring: t / 100 })
  }
  const released = recordInterruption(samples, marks, { t: 48, transition: 0.5, spring: 0.48 })
  samples = recordPaintedFrame(released.samples, { t: 64, transition: 0.5, spring: 0.7 })
  timesNeverGoDown(samples)
  marksMatchSamples(samples, released.marks)
  assert.deepEqual(released.marks, [48])
})

test('several reverses in one frame reuse the same painted sample', () => {
  let samples = recordPaintedFrame([], { t: 20, transition: 0.4, spring: 0.35 })
  let marks = []
  for (let i = 0; i < 3; i += 1) {
    const next = recordInterruption(samples, marks, { t: 20, transition: 0.4, spring: 0.35 })
    samples = next.samples
    marks = next.marks
  }
  timesNeverGoDown(samples)
  marksMatchSamples(samples, marks)
  assert.equal(samples.length, 1)
  assert.deepEqual(marks, [20, 20, 20])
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
