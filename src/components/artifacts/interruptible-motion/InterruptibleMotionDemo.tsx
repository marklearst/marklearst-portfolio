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
import { SAMPLE_ITEMS, formatAmount } from '@/lib/review-queue'
import { createSpring, type Spring } from '@/lib/spring'
import styles from './InterruptibleMotionDemo.module.css'

type Speed = 'default' | 'slow'
type Sample = { t: number; transition: number; spring: number }

// raw: one display frame for Step. Input timing, independent of the motion tokens.
const FRAME_MS = 1000 / 60
const TOKEN_NAME = 'semantic.duration.handoff'
const RECEIPTS = SAMPLE_ITEMS.slice(0, 4)
const DETAIL = SAMPLE_ITEMS[0]
const LINES = DETAIL.receiptLine.split(';').map((line) => line.trim())
const POLICY = 'Meals over $50 need a receipt line.'

/** Monotone cubic through the recorded points, so the spring turn stays round and never overshoots a sample. */
function monotonePoints(points: { x: number; y: number }[], steps = 8) {
  if (points.length === 0) return ''
  if (points.length === 1) return `${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}`
  const n = points.length
  const dx = new Array<number>(n - 1)
  const slope = new Array<number>(n - 1)
  for (let i = 0; i < n - 1; i += 1) {
    dx[i] = points[i + 1].x - points[i].x
    slope[i] = dx[i] === 0 ? 0 : (points[i + 1].y - points[i].y) / dx[i]
  }
  const tangent = new Array<number>(n)
  tangent[0] = slope[0]
  tangent[n - 1] = slope[n - 2]
  for (let i = 1; i < n - 1; i += 1) {
    tangent[i] = slope[i - 1] * slope[i] <= 0 ? 0 : (slope[i - 1] + slope[i]) / 2
  }
  for (let i = 0; i < n - 1; i += 1) {
    if (slope[i] === 0) {
      tangent[i] = 0
      tangent[i + 1] = 0
      continue
    }
    const a = tangent[i] / slope[i]
    const b = tangent[i + 1] / slope[i]
    const sum = a * a + b * b
    if (sum > 9) {
      const scale = 3 / Math.sqrt(sum)
      tangent[i] = scale * a * slope[i]
      tangent[i + 1] = scale * b * slope[i]
    }
  }
  const drawn: string[] = []
  for (let i = 0; i < n - 1; i += 1) {
    const h = dx[i]
    for (let step = 0; step < steps; step += 1) {
      const u = step / steps
      const u2 = u * u
      const u3 = u2 * u
      const y = (2 * u3 - 3 * u2 + 1) * points[i].y
        + (u3 - 2 * u2 + u) * h * tangent[i]
        + (-2 * u3 + 3 * u2) * points[i + 1].y
        + (u3 - u2) * h * tangent[i + 1]
      drawn.push(`${(points[i].x + u * h).toFixed(1)},${y.toFixed(1)}`)
    }
  }
  const last = points[n - 1]
  drawn.push(`${last.x.toFixed(1)},${last.y.toFixed(1)}`)
  return drawn.join(' ')
}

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

function spacePx(name: string) {
  const value = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name))
  return Number.isFinite(value) ? value : 0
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
  const [caught, setCaught] = useState(false)
  const [report, setReport] = useState('Press Reverse it halfway.')

  const transitionRef = useRef<HTMLDivElement>(null)
  const springSheetRef = useRef<HTMLDivElement>(null)
  const handleRef = useRef<HTMLButtonElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const transitionStageRef = useRef<HTMLDivElement>(null)
  const graphRef = useRef<SVGSVGElement>(null)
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
  const recording = useRef(false)
  const frozenEnd = useRef(0)
  const lastY = useRef({ transition: 0, spring: 0, time: 0 })
  const history = useRef<{ t: number; transition: number; spring: number }[]>([])
  const drag = useRef<{
    pointer: number
    startY: number
    startPos: number
    samples: { time: number; y: number }[]
  } | null>(null)
  const pendingRelease = useRef<{ target: number; velocity: number } | null>(null)
  const frame = useRef(0)
  const durationLocked = useRef(false)
  const bounceLocked = useRef(false)
  const activeDuration = useRef(280)
  const activeBounce = useRef(0.2)
  const reverseTimer = useRef(0)
  const pendingReport = useRef<{ transition: number; spring: number } | null>(null)
  const dragged = useRef(false)
  const driving = useRef(false)
  const lastTick = useRef(0)
  const lastAnim = useRef<Animation | null>(null)
  const lastAnimTime = useRef(0)

  useEffect(() => {
    openRef.current = open
    pausedRef.current = paused
    durationRef.current = duration
    bounceRef.current = bounce
    reducedRef.current = reduced
  }, [open, paused, duration, bounce, reduced])

  function sheetDurationMs() {
    if (reducedRef.current) return 0
    const value = activeDuration.current
    return value > 0 && value < 80 ? 80 : value
  }

  function bounceNow() {
    return activeBounce.current
  }

  function travel() {
    const sheet = springSheetRef.current
    const stage = stageRef.current
    if (!sheet || !stage) return travelRef.current
    const peek = spacePx('--space-8')
    const extra = spacePx('--space-12') * 2
    const next = Math.max(sheet.offsetHeight - peek - extra, 1)
    travelRef.current = next
    return next
  }

  function progressOf(y: number) {
    return Math.min(1.15, Math.max(0, 1 - y / travel()))
  }

  function paintProgress(transitionY: number, springY: number) {
    const transitionOpen = progressOf(transitionY)
    const springOpen = progressOf(springY)
    transitionStageRef.current?.style.setProperty('--sheet-open', String(transitionOpen))
    stageRef.current?.style.setProperty('--sheet-open', String(springOpen))
    transitionStageRef.current?.toggleAttribute('data-show-detail', openRef.current && transitionOpen > 0.42)
    stageRef.current?.toggleAttribute('data-show-detail', (openRef.current || Boolean(drag.current)) && springOpen > 0.42)
  }

  function writeSpring(y: number) {
    const sheet = springSheetRef.current
    if (!sheet) return
    sheet.style.transform = `translateY(${y}px)`
    paintProgress(readTranslateY(transitionRef.current), y)
  }

  function springY() {
    return springRef.current?.read().position[0] ?? travel()
  }

  function speedsNow() {
    const previous = history.current.at(-2)
    const current = history.current.at(-1)
    if (!previous || !current || current.t <= previous.t) {
      return { transition: 0, spring: springRef.current?.read().velocity[0] ?? 0 }
    }
    const dt = (current.t - previous.t) / 1000
    return {
      transition: (current.transition - previous.transition) / dt,
      spring: springRef.current?.read().velocity[0] ?? (current.spring - previous.spring) / dt,
    }
  }

  function beginTrace() {
    if (recording.current) return
    samples.current = []
    marks.current = []
    frozenEnd.current = 0
    recording.current = true
  }

  function markInterruption() {
    const before = speedsNow()
    if (Math.abs(before.transition) < 8 && Math.abs(before.spring) < 8) return
    const now = performance.now()
    if (recording.current) {
      samples.current = [...samples.current, {
        t: now,
        transition: progressOf(readTranslateY(transitionRef.current)),
        spring: progressOf(springY()),
      }]
    }
    marks.current = [...marks.current, now].slice(-12)
    pendingReport.current = before
    requestAnimationFrame(() => {
      const start = pendingReport.current
      if (!start) return
      requestAnimationFrame(() => {
        setReport(interruptionLine(start, speedsNow()))
        pendingReport.current = null
      })
    })
  }

  function pauseTransition() {
    transitionRef.current?.getAnimations().forEach((animation) => animation.pause())
  }

  function sendSpring(target: number, velocity?: number) {
    const spring = springRef.current
    if (!spring) return
    if (velocity == null) spring.to([target])
    else spring.to([target], [velocity])
    spring.stop()
    driving.current = true
  }

  function readTransitionAt(animation: Animation | undefined, time: number | null) {
    if (!animation || time == null) return readTranslateY(transitionRef.current)
    const saved = animation.currentTime
    animation.currentTime = time
    const y = readTranslateY(transitionRef.current)
    animation.currentTime = saved
    return y
  }

  function playTransition() {
    transitionRef.current?.getAnimations().forEach((animation) => animation.play())
  }

  function lockMotion() {
    activeDuration.current = durationRef.current
    activeBounce.current = bounceRef.current
    if (transitionRef.current) {
      transitionRef.current.style.setProperty('--sheet-duration', `${reducedRef.current ? 0 : sheetDurationMs()}ms`)
    }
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
    sendSpring(target, pixelSpeed)
    // excerpt:release-end
    return end
  }

  function applyOpen(next: boolean, interrupt: boolean) {
    if (interrupt) markInterruption()
    else beginTrace()
    lockMotion()
    setOpen(next)
    openRef.current = next
    pendingRelease.current = null
    const target = next ? 0 : travel()
    if (reducedRef.current) {
      driving.current = false
      springRef.current?.set([target])
      return
    }
    if (pausedRef.current) {
      driving.current = false
      springRef.current?.stop()
      springRef.current?.to([target])
      springRef.current?.stop()
      requestAnimationFrame(() => pauseTransition())
      return
    }
    sendSpring(target)
  }

  function bothAtRest() {
    const transitionY = readTranslateY(transitionRef.current)
    const currentSpring = springY()
    const target = openRef.current ? 0 : travel()
    const transitionDone = Math.abs(transitionY - target) < 1.5
    const springDone = Math.abs(currentSpring - target) < 1.5
      && Math.abs(springRef.current?.read().velocity[0] ?? 0) < 8
    return transitionDone && springDone && !drag.current
  }

  function drawGraph() {
    const svg = graphRef.current
    const transitionPath = transitionPathRef.current
    const springPath = springPathRef.current
    const markGroup = marksRef.current
    if (!svg || !transitionPath || !springPath || !markGroup) return
    const width = Math.max(svg.clientWidth, 1)
    const height = Math.max(svg.clientHeight, 1)
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`)
    const start = samples.current[0]?.t ?? 0
    const end = frozenEnd.current || samples.current.at(-1)?.t || start + 1
    const span = Math.max(end - start, 1)
    const x = (time: number) => ((time - start) / span) * width
    const y = (value: number) => height - 8 - value * (height - 16)
    const points = (pick: (sample: Sample) => number) =>
      samples.current.map((sample) => ({ x: x(sample.t), y: y(pick(sample)) }))
    const line = (pick: (sample: Sample) => number) =>
      points(pick).map((point) => `${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(' ')
    transitionPath.setAttribute('points', line((sample) => sample.transition))
    springPath.setAttribute('points', monotonePoints(points((sample) => sample.spring)))
    markGroup.replaceChildren(
      ...marks.current.map((time) => {
        const node = document.createElementNS('http://www.w3.org/2000/svg', 'line')
        node.setAttribute('x1', String(x(time)))
        node.setAttribute('x2', String(x(time)))
        node.setAttribute('y1', '0')
        node.setAttribute('y2', String(height))
        node.setAttribute('class', styles.mark)
        return node
      }),
    )
  }

  function finishDrag(event: PointerEvent, cancelled: boolean) {
    const current = drag.current
    if (!current || current.pointer !== event.pointerId) return
    drag.current = null
    setCaught(false)
    if (handleRef.current?.hasPointerCapture(event.pointerId)) {
      handleRef.current.releasePointerCapture(event.pointerId)
    }
    const position = 1 - springY() / travel()
    if (cancelled) {
      applyOpen(position >= 0.5, false)
      return
    }
    const pixelSpeed = pointerVelocity(current.samples, event.timeStamp)
    const velocity = -pixelSpeed / travel()
    if (pausedRef.current) {
      const end = releaseTarget({ position, velocity })
      pendingRelease.current = { target: end === OPEN ? 0 : travel(), velocity: pixelSpeed }
      setOpen(end === OPEN)
      openRef.current = end === OPEN
      return
    }
    if (reducedRef.current) {
      const end = releaseTarget({ position, velocity })
      applyOpen(end === OPEN, false)
      return
    }
    lockMotion()
    const end = land(position, velocity, pixelSpeed)
    setOpen(end === OPEN)
    openRef.current = end === OPEN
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
      if (!bounceLocked.current) {
        const landValue = numberToken('--spring-land')
        if (landValue) {
          setBounce(landValue)
          bounceRef.current = landValue
        }
      }
      if (nextReduced && !drag.current) {
        driving.current = false
        springRef.current?.set([openRef.current ? 0 : travel()])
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
      const openAmount = 1 - current / previous
      driving.current = false
      spring.set([(1 - openAmount) * next])
    }
    window.addEventListener('resize', onResize)

    const tick = (now: number) => {
      const elapsed = Math.max(now - (lastTick.current || now), 0)
      lastTick.current = now
      const animation = transitionRef.current?.getAnimations()[0]
      const animTime = animation ? Number(animation.currentTime ?? 0) : null
      const sameAnim = animation != null && animation === lastAnim.current
      const slices = recording.current && (!pausedRef.current || drag.current) ? 4 : 1
      if (driving.current && !pausedRef.current && !drag.current && elapsed > 0) {
        for (let slice = 1; slice <= slices; slice += 1) {
          spring.advance(elapsed / slices)
          if (slice < slices && recording.current) {
            const springYNow = spring.read().position[0] ?? travel()
            const transitionYNow = animation && animTime != null
              ? readTransitionAt(
                animation,
                sameAnim
                  ? lastAnimTime.current + (animTime - lastAnimTime.current) * (slice / slices)
                  : animTime * (slice / slices),
              )
              : readTranslateY(transitionRef.current)
            samples.current = [...samples.current, {
              t: now - elapsed + elapsed * (slice / slices),
              transition: progressOf(transitionYNow),
              spring: progressOf(springYNow),
            }]
          }
        }
        const arrived = Math.abs((spring.read().position[0] ?? 0) - (openRef.current ? 0 : travel())) < 0.25
          && Math.abs(spring.read().velocity[0] ?? 0) < 2
        if (arrived) driving.current = false
      }
      lastAnim.current = animation ?? null
      lastAnimTime.current = animTime ?? 0
      const transitionY = readTranslateY(transitionRef.current)
      const currentSpring = spring.read().position[0] ?? travel()
      paintProgress(transitionY, currentSpring)
      if (recording.current && (!pausedRef.current || drag.current)) {
        samples.current = [...samples.current, {
          t: now,
          transition: progressOf(transitionY),
          spring: progressOf(currentSpring),
        }]
        if (bothAtRest() && samples.current.length > 2) {
          recording.current = false
          frozenEnd.current = now
        }
      }
      history.current = [...history.current, { t: now, transition: transitionY, spring: currentSpring }].slice(-8)
      lastY.current = { transition: transitionY, spring: currentSpring, time: now }
      drawGraph()
      frame.current = requestAnimationFrame(tick)
    }
    frame.current = requestAnimationFrame(tick)

    const onMove = (event: PointerEvent) => {
      const current = drag.current
      if (!current || current.pointer !== event.pointerId) return
      const raw = current.startPos + (event.clientY - current.startY)
      const y = (1 - resist(1 - raw / travel())) * travel()
      driving.current = false
      spring.set([y])
      dragged.current = true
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
      window.clearTimeout(reverseTimer.current)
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
        sendSpring(pending.target, pending.velocity)
      } else if (!drag.current && !reducedRef.current) {
        sendSpring(openRef.current ? 0 : travel())
      }
      playTransition()
      return
    }
    driving.current = false
    springRef.current?.stop()
    pauseTransition()
  }, [paused])

  useEffect(() => {
    if (!paused) return
    requestAnimationFrame(() => pauseTransition())
  }, [open, paused])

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
    window.clearTimeout(reverseTimer.current)
    applyOpen(!openRef.current, recording.current || !bothAtRest())
  }

  function snapClosed() {
    window.clearTimeout(reverseTimer.current)
    drag.current = null
    pendingRelease.current = null
    setPaused(false)
    pausedRef.current = false
    setOpen(false)
    openRef.current = false
    const sheet = transitionRef.current
    if (sheet) {
      sheet.style.transition = 'none'
      sheet.removeAttribute('data-open')
      void sheet.offsetHeight
      sheet.style.transition = ''
    }
    driving.current = false
    springRef.current?.set([travel()])
  }

  function reverseHalfway() {
    snapClosed()
    requestAnimationFrame(() => {
      applyOpen(true, false)
      const wait = Math.max(reducedRef.current ? 0 : sheetDurationMs() * 0.45, 0)
      reverseTimer.current = window.setTimeout(() => {
        applyOpen(false, true)
      }, wait)
    })
  }

  function reset(announce = true) {
    window.clearTimeout(reverseTimer.current)
    drag.current = null
    pendingRelease.current = null
    samples.current = []
    marks.current = []
    recording.current = false
    frozenEnd.current = 0
    durationLocked.current = false
    bounceLocked.current = false
    setPaused(false)
    pausedRef.current = false
    setOpen(false)
    openRef.current = false
    setCaught(false)
    const next = tokenDuration(speed)
    setDuration(next)
    durationRef.current = next
    const landValue = numberToken('--spring-land') || 0.2
    setBounce(landValue)
    bounceRef.current = landValue
    driving.current = false
    springRef.current?.set([travel()])
    if (announce) setReport('Press Reverse it halfway.')
    handleRef.current?.blur()
  }

  function stepFrame() {
    if (!pausedRef.current) return
    springRef.current?.advance(FRAME_MS)
    transitionRef.current?.getAnimations().forEach((animation) => {
      animation.currentTime = Number(animation.currentTime ?? 0) + FRAME_MS
    })
    const now = performance.now()
    samples.current = [...samples.current, {
      t: now,
      transition: progressOf(readTranslateY(transitionRef.current)),
      spring: progressOf(springY()),
    }]
    recording.current = true
    drawGraph()
  }

  function onHandleKey(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === 'ArrowUp' || event.key === 'ArrowRight' || event.key === 'End') {
      event.preventDefault()
      applyOpen(true, recording.current)
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowLeft' || event.key === 'Home') {
      event.preventDefault()
      applyOpen(false, recording.current)
    }
  }

  function pointerDown(event: ReactPointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary || event.button !== 0 || drag.current) return
    const handle = handleRef.current
    if (!handle) return
    event.preventDefault()
    handle.setPointerCapture(event.pointerId)
    driving.current = false
    springRef.current?.stop()
    dragged.current = false
    beginTrace()
    markInterruption()
    setCaught(true)
    drag.current = {
      pointer: event.pointerId,
      startY: event.clientY,
      startPos: springY(),
      samples: [{ time: event.timeStamp, y: event.clientY }],
    }
  }

  const sheetBody = (
    <>
      <div className={styles.sheetHead}>
        <p className={styles.merchant}>{DETAIL.merchant}</p>
        <p className={styles.amount}>{formatAmount(DETAIL.amount)}</p>
      </div>
      <p className={styles.meta}>{DETAIL.submitted}</p>
      <ul className={styles.lines}>
        {LINES.map((line) => <li key={line} className={styles.line}>{line}</li>)}
      </ul>
      <p className={styles.policy}>{POLICY}</p>
    </>
  )

  const receiptList = (
    <div className={styles.list} aria-hidden='true'>
      {RECEIPTS.map((item) => (
        <div key={item.id} className={styles.row}>
          <span>{item.merchant}</span>
          <span>{formatAmount(item.amount)}</span>
        </div>
      ))}
    </div>
  )

  return (
    <section className={styles.demo} aria-labelledby={`${id}-title`}>
      <header className={styles.header}>
        <h2 id={`${id}-title`} className={styles.title}>Two sheets, one press</h2>
        <p className={styles.lede}>Press Reverse it halfway.</p>
      </header>

      {reduced && (
        <p className={styles.reduced}>Reduced motion is on. Both sheets arrive at once. Dragging still follows your finger.</p>
      )}

      <div className={styles.pair}>
        <figure className={styles.panel}>
          <figcaption className={styles.caption}>CSS transition</figcaption>
          <div className={styles.stage} ref={transitionStageRef} data-sheet-stage='transition'>
            {receiptList}
            <div
              ref={transitionRef}
              className={styles.transitionSheet}
              data-open={open || undefined}
              style={{ ['--sheet-duration' as string]: `${reduced ? 0 : duration}ms` }}
            >
              <div className={styles.headerBar} aria-hidden='true'>
                <span className={styles.grip} />
              </div>
              <div className={styles.sheetBody} inert={!open || undefined}>{sheetBody}</div>
            </div>
          </div>
        </figure>

        <figure className={styles.panel}>
          <figcaption className={styles.caption}>Spring</figcaption>
          <div className={styles.stage} ref={stageRef} data-sheet-stage='spring'>
            {receiptList}
            <div
              ref={springSheetRef}
              className={styles.springSheet}
              data-caught={caught || undefined}
              role='group'
              aria-label='Spring sheet'
            >
              <button
                ref={handleRef}
                type='button'
                className={styles.headerBar}
                aria-expanded={open}
                aria-label={open ? 'Close spring sheet' : 'Open spring sheet'}
                onClick={() => {
                  if (dragged.current) {
                    dragged.current = false
                    return
                  }
                  applyOpen(!openRef.current, recording.current)
                }}
                onKeyDown={onHandleKey}
                onPointerDown={pointerDown}
              >
                <span className={styles.grip} aria-hidden='true' />
              </button>
              <div className={styles.sheetBody} inert={!open || undefined}>{sheetBody}</div>
            </div>
          </div>
        </figure>
      </div>

      <div className={styles.actions}>
        <Button id={`${id}-toggle`} variant='primary' onClick={toggle}>
          {open ? 'Close' : 'Open'}
        </Button>
        <Button variant='secondary' onClick={reverseHalfway}>Reverse it halfway</Button>
        <Button className={styles.pauseToggle} variant='secondary' aria-pressed={paused} onClick={() => setPaused((value) => !value)}>
          {paused ? 'Resume' : 'Pause'}
        </Button>
        <Button variant='secondary' onClick={stepFrame} disabled={!paused}>
          Step one frame
        </Button>
        <Button variant='ghost' onClick={() => reset()}>Reset</Button>
      </div>
      <p className={styles.lede}>Grab the spring sheet while it moves.</p>

      <div className={styles.graphBlock}>
        <p className={styles.caption} id={`${id}-graph`}>Sheet position over time</p>
        <p className={styles.key}>
          <span className={styles.keyTransition}>Transition</span>
          <span className={styles.keySpring}>Spring</span>
        </p>
        <svg
          ref={graphRef}
          className={styles.graph}
          role='img'
          aria-labelledby={`${id}-graph`}
          aria-describedby={`${id}-graph-text`}
        >
          <polyline ref={transitionPathRef} className={styles.transitionLine} fill='none' />
          <polyline ref={springPathRef} className={styles.springLine} fill='none' />
          <g ref={marksRef} />
        </svg>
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
          <span className={styles.tokenName}>semantic.spring.land</span>
          <Slider
            min={0}
            max={0.4}
            step={0.01}
            value={bounce}
            aria-valuetext={`${bounce.toFixed(2)} bounce`}
            onValueChange={(value) => {
              bounceLocked.current = true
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
