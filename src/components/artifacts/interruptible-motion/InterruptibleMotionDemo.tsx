'use client'

import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { CodeExcerpt } from '@/components/artifacts/interactive/CodeExcerpt'
import { Button } from '@/components/ui/Button'
import { LiveStatus } from '@/components/ui/LiveStatus'
import { Segmented, SegmentedOption } from '@/components/ui/Segmented'
import { Slider } from '@/components/ui/Slider'
import {
  OPEN,
  interruptionLine,
  pointerVelocity,
  releaseTarget,
  resist,
  withLiveSpringValues,
} from '@/lib/interruptible-motion'
import { durationMs, numberToken } from '@/lib/motion-tokens'
import { createSpring, type Spring } from '@/lib/spring'
import styles from './InterruptibleMotionDemo.module.css'

type Speed = 'default' | 'slow'
type Sample = { t: number; transition: number; spring: number }

// raw: how much of the speed history the graph keeps. A reading window, not a motion duration.
const GRAPH_MS = 900
// raw: one display frame for Step. Input timing, independent of the motion tokens.
const FRAME_MS = 1000 / 60
const TOKEN_NAME = 'semantic.duration.handoff'
const GRAPH_WIDTH = 320
const GRAPH_HEIGHT = 96

function reducedMotionActive() {
  return document.documentElement.dataset.motion === 'reduced'
    || window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function siteSpeed(): Speed {
  return document.documentElement.dataset.motion === 'slow' ? 'slow' : 'default'
}

function tokenDuration(speed: Speed) {
  if (reducedMotionActive()) return 0
  const live = durationMs('--duration-handoff')
  if (speed === 'slow' && document.documentElement.dataset.motion !== 'slow') return Math.round(live * 4)
  return live
}

function readTranslateY(element: HTMLElement | null) {
  if (!element) return 0
  const value = getComputedStyle(element).transform
  if (!value || value === 'none') return 0
  return new DOMMatrixReadOnly(value).m42
}

export default function InterruptibleMotionDemo({
  springSource,
  releaseSource,
}: {
  springSource: string
  releaseSource: string
}) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [paused, setPaused] = useState(false)
  const [speed, setSpeed] = useState<Speed>('default')
  const [duration, setDuration] = useState(280)
  const [bounce, setBounce] = useState(0.2)
  const [reduced, setReduced] = useState(false)
  const [tokenMs, setTokenMs] = useState(280)
  const [report, setReport] = useState('Press Open, then press it again before the sheets arrive.')

  const transitionRef = useRef<HTMLDivElement>(null)
  const springSheetRef = useRef<HTMLDivElement>(null)
  const handleRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const transitionPathRef = useRef<SVGPolylineElement>(null)
  const springPathRef = useRef<SVGPolylineElement>(null)
  const marksRef = useRef<SVGGElement>(null)

  const openRef = useRef(false)
  const pausedRef = useRef(false)
  const durationRef = useRef(280)
  const bounceRef = useRef(0.2)
  const reducedRef = useRef(false)
  const travelRef = useRef(1)
  const springRef = useRef<Spring | null>(null)
  const samples = useRef<Sample[]>([])
  const marks = useRef<number[]>([])
  const lastY = useRef({ transition: 0, spring: 0, time: 0 })
  const drag = useRef<{
    pointer: number
    startY: number
    startPos: number
    samples: { time: number; y: number }[]
  } | null>(null)
  const pendingRelease = useRef<{ target: number; velocity: number } | null>(null)
  const frame = useRef(0)
  const durationLocked = useRef(false)

  useEffect(() => {
    openRef.current = open
    pausedRef.current = paused
    durationRef.current = duration
    bounceRef.current = bounce
    reducedRef.current = reduced
  }, [open, paused, duration, bounce, reduced])

  function sheetDurationMs() {
    return reducedRef.current ? 0 : durationRef.current
  }

  function bounceNow() {
    return bounceRef.current
  }

  function peek() {
    const root = getComputedStyle(document.documentElement)
    const large = Number.parseFloat(root.getPropertyValue('--space-12'))
    const small = Number.parseFloat(root.getPropertyValue('--space-3'))
    return (Number.isFinite(large) ? large : 0) + (Number.isFinite(small) ? small : 0)
  }

  function travel() {
    const stage = stageRef.current
    if (!stage) return travelRef.current
    const next = Math.max(stage.clientHeight - peek(), 1)
    travelRef.current = next
    return next
  }

  function writeSpring(y: number) {
    const sheet = springSheetRef.current
    if (!sheet) return
    sheet.style.transform = `translateY(${y}px)`
  }

  function springY() {
    return springRef.current?.read().position[0] ?? travel()
  }

  function syncHandle() {
    const progress = 1 - springY() / travel()
    const value = Math.round(Math.min(1, Math.max(0, progress)) * 100)
    handleRef.current?.setAttribute('aria-valuenow', String(value))
    handleRef.current?.setAttribute('aria-valuetext', `${value} percent open`)
  }

  function markInterruption() {
    const now = performance.now()
    const dt = Math.max((now - lastY.current.time) / 1000, 1 / 120)
    const transitionSpeed = (readTranslateY(transitionRef.current) - lastY.current.transition) / dt
    const springState = springRef.current?.read()
    const springSpeed = springState?.velocity[0] ?? (springY() - lastY.current.spring) / dt
    if (Math.abs(transitionSpeed) < 8 && Math.abs(springSpeed) < 8) return
    marks.current = [...marks.current, now].slice(-12)
    setReport(interruptionLine(transitionSpeed, springSpeed))
  }

  function pauseTransition() {
    transitionRef.current?.getAnimations().forEach((animation) => animation.pause())
  }

  function playTransition() {
    transitionRef.current?.getAnimations().forEach((animation) => animation.play())
  }

  function mountSpring() {
    // excerpt:spring-start
    const spring = createSpring(
      ([y]) => writeSpring(y),
      () => sheetDurationMs(),
      () => bounceNow(),
    )
    // excerpt:spring-end
    return spring
  }

  function land(position: number, velocity: number, pixelSpeed: number) {
    // excerpt:release-start
    const end = releaseTarget({ position, velocity })
    const target = end === OPEN ? 0 : travel()
    springRef.current?.to([target], [-pixelSpeed])
    // excerpt:release-end
    return end
  }

  function applyOpen(next: boolean, interrupt: boolean) {
    if (interrupt) markInterruption()
    setOpen(next)
    openRef.current = next
    pendingRelease.current = null
    const target = next ? 0 : travel()
    if (reducedRef.current) {
      springRef.current?.set([target])
      syncHandle()
      return
    }
    if (pausedRef.current) {
      springRef.current?.stop()
      springRef.current?.to([target])
      springRef.current?.stop()
      pauseTransition()
      return
    }
    springRef.current?.to([target])
  }

  function drawGraph(now: number) {
    const transitionPath = transitionPathRef.current
    const springPath = springPathRef.current
    const markGroup = marksRef.current
    if (!transitionPath || !springPath || !markGroup) return
    const peak = Math.max(
      200,
      ...samples.current.map((sample) => Math.max(Math.abs(sample.transition), Math.abs(sample.spring))),
    )
    const x = (time: number) => ((time - (now - GRAPH_MS)) / GRAPH_MS) * GRAPH_WIDTH
    const y = (value: number) => GRAPH_HEIGHT / 2 - (value / peak) * (GRAPH_HEIGHT / 2 - 6)
    const line = (pick: (sample: Sample) => number) =>
      samples.current.map((sample) => `${x(sample.t).toFixed(1)},${y(pick(sample)).toFixed(1)}`).join(' ')
    transitionPath.setAttribute('points', line((sample) => sample.transition))
    springPath.setAttribute('points', line((sample) => sample.spring))
    markGroup.replaceChildren(
      ...marks.current
        .filter((time) => now - time < GRAPH_MS)
        .map((time) => {
          const node = document.createElementNS('http://www.w3.org/2000/svg', 'line')
          node.setAttribute('x1', String(x(time)))
          node.setAttribute('x2', String(x(time)))
          node.setAttribute('y1', '0')
          node.setAttribute('y2', String(GRAPH_HEIGHT))
          node.setAttribute('class', styles.mark)
          return node
        }),
    )
  }

  function finishDrag(event: PointerEvent, cancelled: boolean) {
    const current = drag.current
    if (!current || current.pointer !== event.pointerId) return
    drag.current = null
    if (handleRef.current?.hasPointerCapture(event.pointerId)) {
      handleRef.current.releasePointerCapture(event.pointerId)
    }
    const position = 1 - springY() / travel()
    if (cancelled) {
      applyOpen(position >= 0.5, false)
      syncHandle()
      return
    }
    const pixelSpeed = pointerVelocity(current.samples)
    const velocity = -pixelSpeed / travel()
    if (pausedRef.current) {
      const end = releaseTarget({ position, velocity })
      pendingRelease.current = { target: end === OPEN ? 0 : travel(), velocity: -pixelSpeed }
      setOpen(end === OPEN)
      openRef.current = end === OPEN
      syncHandle()
      return
    }
    if (reducedRef.current) {
      const end = releaseTarget({ position, velocity })
      applyOpen(end === OPEN, false)
      return
    }
    const end = land(position, velocity, pixelSpeed)
    setOpen(end === OPEN)
    openRef.current = end === OPEN
    syncHandle()
  }

  useEffect(() => {
    const sync = () => {
      const nextReduced = reducedMotionActive()
      const nextSpeed = siteSpeed()
      setReduced(nextReduced)
      reducedRef.current = nextReduced
      setSpeed(nextSpeed)
      const nextToken = tokenDuration(nextSpeed)
      const shown = nextToken || durationMs('--duration-handoff') || 280
      setTokenMs(shown)
      if (!durationLocked.current) {
        setDuration(nextReduced ? 0 : shown)
        durationRef.current = nextReduced ? 0 : shown
      }
      const land = numberToken('--spring-land')
      if (land) {
        setBounce(land)
        bounceRef.current = land
      }
    }
    sync()
    const motion = new MutationObserver(sync)
    motion.observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion'] })
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    media.addEventListener('change', sync)
    return () => {
      motion.disconnect()
      media.removeEventListener('change', sync)
    }
  }, [])

  useEffect(() => {
    travel()
    writeSpring(travel())
    const spring = mountSpring()
    spring.set([travel()])
    springRef.current = spring
    lastY.current = { transition: travel(), spring: travel(), time: performance.now() }

    const onResize = () => {
      const previous = travelRef.current
      const next = travel()
      if (previous === next) return
      const current = spring.read().position[0] ?? previous
      const progress = 1 - current / previous
      spring.set([(1 - progress) * next])
    }
    window.addEventListener('resize', onResize)

    const tick = (now: number) => {
      if (pausedRef.current && !drag.current) {
        frame.current = requestAnimationFrame(tick)
        return
      }
      const transitionY = readTranslateY(transitionRef.current)
      const currentSpring = spring.read().position[0] ?? travel()
      const dt = Math.max((now - lastY.current.time) / 1000, 1 / 240)
      samples.current = [...samples.current, {
        t: now,
        transition: (transitionY - lastY.current.transition) / dt,
        spring: (spring.read().velocity[0] || (currentSpring - lastY.current.spring) / dt),
      }].filter((item) => now - item.t < GRAPH_MS)
      lastY.current = { transition: transitionY, spring: currentSpring, time: now }
      drawGraph(now)
      frame.current = requestAnimationFrame(tick)
    }
    frame.current = requestAnimationFrame(tick)

    const onMove = (event: PointerEvent) => {
      const current = drag.current
      if (!current || current.pointer !== event.pointerId) return
      const raw = current.startPos + (event.clientY - current.startY)
      const y = (1 - resist(1 - raw / travel())) * travel()
      spring.set([y])
      current.samples.push({ time: event.timeStamp, y: event.clientY })
      if (current.samples.length > 5) current.samples.shift()
    }
    const onUp = (event: PointerEvent) => finishDrag(event, event.type === 'pointercancel')
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)

    return () => {
      spring.stop()
      cancelAnimationFrame(frame.current)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }
  }, [])

  useEffect(() => {
    if (!paused) {
      if (pendingRelease.current) {
        const pending = pendingRelease.current
        pendingRelease.current = null
        springRef.current?.to([pending.target], [pending.velocity])
      } else if (!drag.current && !reducedRef.current) {
        springRef.current?.to([openRef.current ? 0 : travel()])
      }
      playTransition()
      return
    }
    springRef.current?.stop()
    pauseTransition()
  }, [paused])

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape' || !openRef.current) return
      const sheet = springSheetRef.current
      if (!sheet || !sheet.contains(document.activeElement)) return
      event.preventDefault()
      applyOpen(false, true)
      document.getElementById(`${id}-toggle`)?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [id])

  function toggle() {
    applyOpen(!openRef.current, samples.current.length > 2)
  }

  function reset() {
    drag.current = null
    pendingRelease.current = null
    samples.current = []
    marks.current = []
    durationLocked.current = false
    setPaused(false)
    pausedRef.current = false
    setOpen(false)
    openRef.current = false
    const next = tokenDuration(speed)
    setDuration(next)
    durationRef.current = next
    springRef.current?.set([travel()])
    handleRef.current?.setAttribute('aria-valuenow', '0')
    setReport('Press Open, then press it again before the sheets arrive.')
    handleRef.current?.blur()
  }

  function stepFrame() {
    if (!pausedRef.current) return
    springRef.current?.advance(FRAME_MS)
    transitionRef.current?.getAnimations().forEach((animation) => {
      animation.currentTime = Number(animation.currentTime ?? 0) + FRAME_MS
    })
    syncHandle()
  }

  function onHandleKey(event: KeyboardEvent<HTMLDivElement>) {
    const current = 1 - springY() / travel()
    let next = current
    if (event.key === 'ArrowUp' || event.key === 'ArrowRight') next = Math.min(1, current + 0.1)
    else if (event.key === 'ArrowDown' || event.key === 'ArrowLeft') next = Math.max(0, current - 0.1)
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = 1
    else return
    event.preventDefault()
    applyOpen(next >= 0.5, true)
  }

  function pointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0 || drag.current) return
    const handle = handleRef.current
    if (!handle) return
    event.preventDefault()
    handle.setPointerCapture(event.pointerId)
    springRef.current?.stop()
    markInterruption()
    drag.current = {
      pointer: event.pointerId,
      startY: event.clientY,
      startPos: springY(),
      samples: [{ time: event.timeStamp, y: event.clientY }],
    }
  }

  return (
    <section className={styles.demo} aria-labelledby={`${id}-title`}>
      <header className={styles.header}>
        <h2 id={`${id}-title`} className={styles.title}>Two sheets, one press</h2>
        <p className={styles.lede}>Open and close both. Grab the spring sheet while it is still moving.</p>
      </header>

      {reduced && (
        <p className={styles.reduced}>Reduced motion is on. Both sheets arrive at once. Dragging still follows your finger.</p>
      )}

      <div className={styles.pair}>
        <figure className={styles.panel}>
          <figcaption className={styles.caption}>CSS transition</figcaption>
          <div className={styles.stage} data-sheet-stage='transition'>
            <div
              ref={transitionRef}
              className={styles.transitionSheet}
              data-open={open || undefined}
              style={{ ['--sheet-duration' as string]: `${reduced ? 0 : duration}ms` }}
            >
              <p className={styles.sheetCopy}>A transition starts its curve again from rest.</p>
            </div>
          </div>
        </figure>

        <figure className={styles.panel}>
          <figcaption className={styles.caption}>Spring</figcaption>
          <div className={styles.stage} ref={stageRef} data-sheet-stage='spring'>
            <div
              ref={springSheetRef}
              className={styles.springSheet}
              role='group'
              aria-label='Spring sheet'
            >
              <div
                ref={handleRef}
                className={styles.handle}
                role='slider'
                tabIndex={open ? 0 : -1}
                aria-label='Spring sheet position'
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={open ? 100 : 0}
                aria-valuetext={open ? 'Open' : 'Closed'}
                aria-orientation='vertical'
                onKeyDown={onHandleKey}
                onPointerDown={pointerDown}
              >
                <span className={styles.grip} aria-hidden='true' />
                Grab
              </div>
              <p className={styles.sheetCopy} inert={!open || undefined}>The spring keeps the speed it had.</p>
            </div>
          </div>
        </figure>
      </div>

      <div className={styles.actions}>
        <Button id={`${id}-toggle`} variant='primary' onClick={toggle}>
          {open ? 'Close' : 'Open'}
        </Button>
        <Button variant='secondary' aria-pressed={paused} onClick={() => setPaused((value) => !value)}>
          {paused ? 'Resume' : 'Pause'}
        </Button>
        <Button variant='secondary' onClick={stepFrame} disabled={!paused}>
          Step one frame
        </Button>
        <Button variant='ghost' onClick={reset}>Reset</Button>
      </div>

      <div className={styles.graphBlock}>
        <p className={styles.caption} id={`${id}-graph`}>Speed over time</p>
        <svg
          className={styles.graph}
          viewBox={`0 0 ${GRAPH_WIDTH} ${GRAPH_HEIGHT}`}
          role='img'
          aria-labelledby={`${id}-graph`}
          aria-describedby={`${id}-graph-text`}
        >
          <line className={styles.axis} x1='0' y1='48' x2='320' y2='48' />
          <polyline ref={transitionPathRef} className={styles.transitionLine} fill='none' />
          <polyline ref={springPathRef} className={styles.springLine} fill='none' />
          <g ref={marksRef} />
        </svg>
        <p className={styles.legend}>
          <span>Transition, dashed</span>
          <span>Spring, solid</span>
        </p>
        <LiveStatus>
          <span id={`${id}-graph-text`}>{report}</span>
        </LiveStatus>
      </div>

      <div className={styles.controls}>
        <label className={styles.field}>
          <span>Duration, {Math.round(duration)} ms</span>
          <span className={styles.tokenName}>{TOKEN_NAME}</span>
          <Slider
            min={0}
            max={1600}
            step={10}
            value={duration}
            aria-valuetext={`${Math.round(duration)} milliseconds, default from ${TOKEN_NAME} at ${Math.round(tokenMs)} milliseconds`}
            onValueChange={(value) => {
              durationLocked.current = true
              durationRef.current = value
              setDuration(value)
            }}
          />
        </label>
        <label className={styles.field}>
          <span>Bounce, {bounce.toFixed(2)}</span>
          <Slider
            min={0}
            max={0.4}
            step={0.01}
            value={bounce}
            aria-valuetext={`${bounce.toFixed(2)} bounce`}
            onValueChange={(value) => {
              bounceRef.current = value
              setBounce(value)
            }}
          />
        </label>
        <div className={styles.speed}>
          <span id={`${id}-speed`}>Speed</span>
          <Segmented
            aria-labelledby={`${id}-speed`}
            value={speed}
            onValueChange={(value) => {
              setSpeed(value)
              const next = tokenDuration(value)
              durationLocked.current = false
              setDuration(next)
              setTokenMs(next || tokenMs)
            }}
          >
            <SegmentedOption value='default'>Default</SegmentedOption>
            <SegmentedOption value='slow'>Slow</SegmentedOption>
          </Segmented>
        </div>
      </div>

      <div className={styles.code}>
        <CodeExcerpt title='Show the spring call' language='ts' code={withLiveSpringValues(springSource, reduced ? 0 : duration, bounce)} />
        <CodeExcerpt title='Show the release logic' language='ts' code={releaseSource} />
      </div>
    </section>
  )
}
