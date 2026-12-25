'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  computeActiveSection,
  computeDockProgress,
  createInterruptibleJump,
  shortenChapterLabel,
} from '@/lib/chapter-tracker'
import { createSpring, type Spring } from '@/lib/spring'
import styles from './ChapterNav.module.css'

export interface ChapterNavProps {
  /** Accessible name for the section navigation landmark. */
  label: string
  /** Ordered list of sections with their DOM ids and headings. */
  chapters: { id: string; label: string }[]
}

const INTERRUPT_KEYS = new Set(['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Space', ' ', 'Home', 'End'])

/**
 * Sticky clickable section tracker for case studies and articles.
 * Docks smoothly below the global header before scrolling out of view, with a
 * scroll-ramped blur backdrop, a spring-driven accent rectangle, and
 * interruptible click-to-jump navigation.
 */
export function ChapterNav({ label, chapters }: ChapterNavProps) {
  const slotRef = useRef<HTMLDivElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const scrollAreaRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLOListElement>(null)
  const indicatorRef = useRef<HTMLSpanElement>(null)
  const itemRefs = useRef<(HTMLAnchorElement | null)[]>([])
  const jumpRef = useRef(createInterruptibleJump())
  const springRef = useRef<Spring | null>(null)
  const indicatorMountedRef = useRef(false)
  const [current, setCurrent] = useState(0)
  const [docked, setDocked] = useState(false)

  const prefersReduced = useCallback(() => {
    if (typeof window === 'undefined') return true
    return (
      document.documentElement.dataset.motion === 'reduced' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    )
  }, [])

  const paintIndicator = useCallback((x: number, y: number, w: number, h: number) => {
    const el = indicatorRef.current
    if (!el) return
    el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`
    el.style.width = `${Math.max(0, w).toFixed(2)}px`
    el.style.height = `${Math.max(0, h).toFixed(2)}px`
    el.style.opacity = w > 0 ? '1' : '0'
  }, [])

  const measureItem = useCallback((index: number) => {
    const list = listRef.current
    const item = itemRefs.current[index]
    if (!list || !item) return null
    return {
      x: item.offsetLeft,
      y: item.offsetTop,
      w: item.offsetWidth,
      h: item.offsetHeight,
    }
  }, [])

  // Keep the horizontal strip centered on the active item on narrow screens
  // without ever touching vertical page scroll.
  const centerActiveInStrip = useCallback((index: number, instant: boolean) => {
    const area = scrollAreaRef.current
    const item = itemRefs.current[index]
    if (!area || !item) return
    if (area.scrollWidth <= area.clientWidth + 2) return
    const targetLeft = Math.max(0, item.offsetLeft - (area.clientWidth - item.offsetWidth) / 2)
    area.scrollTo({ left: targetLeft, behavior: instant ? 'auto' : 'smooth' })
  }, [])

  // Position or glide the accent rectangle whenever the active section or dock state changes.
  useLayoutEffect(() => {
    const rect = measureItem(current)
    if (!rect) return
    if (!springRef.current) {
      springRef.current = createSpring(
        ([x, y, w, h]) => paintIndicator(x, y, w, h),
        () => (prefersReduced() ? 0 : 280),
        0.08,
      )
    }
    const spring = springRef.current
    const instant = !indicatorMountedRef.current || prefersReduced()
    if (instant) {
      spring.set([rect.x, rect.y, rect.w, rect.h])
      paintIndicator(rect.x, rect.y, rect.w, rect.h)
      indicatorMountedRef.current = true
    } else {
      spring.to([rect.x, rect.y, rect.w, rect.h])
    }
    centerActiveInStrip(current, instant)
  }, [current, docked, measureItem, paintIndicator, prefersReduced, centerActiveInStrip])

  useEffect(() => {
    return () => {
      springRef.current?.stop()
      springRef.current = null
    }
  }, [])

  useEffect(() => {
    const slot = slotRef.current
    const bar = barRef.current
    if (!slot || !bar) return

    const sections = chapters.map(({ id }) => document.getElementById(id))
    const end = slot.parentElement?.querySelector('[data-reading-end]')
    const header = document.querySelector('header')
    let landingOffsets: number[] = []

    const measureInsets = () => {
      const padding = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0
      landingOffsets = sections.map(
        (section) => padding + (section ? parseFloat(getComputedStyle(section).scrollMarginTop) || 0 : 0),
      )
      // Keep the inline slot height synced so docking never causes layout shift.
      const barHeight = bar.getBoundingClientRect().height
      if (barHeight > 0) slot.style.minHeight = `${Math.ceil(barHeight)}px`
      const rect = measureItem(current)
      if (rect && springRef.current) {
        springRef.current.set([rect.x, rect.y, rect.w, rect.h])
        paintIndicator(rect.x, rect.y, rect.w, rect.h)
      }
    }

    let frame = 0
    const measure = () => {
      frame = 0
      const headerBottom = Math.max(0, header?.getBoundingClientRect().bottom ?? 0)
      const slotTop = slot.getBoundingClientRect().top
      const progress = computeDockProgress(slotTop, headerBottom, 48, 12)
      const reading = !end || end.getBoundingClientRect().top > window.innerHeight * 0.45
      const shouldDock = progress > 0 && reading

      bar.style.setProperty('--dock-progress', String(shouldDock ? progress : 0))
      setDocked(shouldDock)

      const barHeight = bar.getBoundingClientRect().height
      const line = headerBottom + (shouldDock ? barHeight : 0) + window.innerHeight * 0.16
      const atBottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 8
      const liveIndex = computeActiveSection({
        tops: sections.map((section) => section?.getBoundingClientRect().top ?? Infinity),
        landingOffsets,
        line,
        atBottom,
      })
      const resolved = jumpRef.current.resolve(liveIndex, window.scrollY, performance.now())
      setCurrent((prev) => (prev === resolved ? prev : resolved))
    }

    const queue = () => {
      if (!frame) frame = requestAnimationFrame(measure)
    }

    const cancelJump = () => {
      if (jumpRef.current.state().targetIndex !== null) {
        jumpRef.current.cancel()
        queue()
      }
    }
    const onKeyInterrupt = (event: KeyboardEvent) => {
      if (INTERRUPT_KEYS.has(event.key)) cancelJump()
    }

    const resize = new ResizeObserver(() => {
      measureInsets()
      queue()
    })
    if (slot.parentElement) resize.observe(slot.parentElement)
    if (listRef.current) resize.observe(listRef.current)

    measureInsets()
    queue()
    window.addEventListener('scroll', queue, { passive: true })
    window.addEventListener('resize', queue)
    window.addEventListener('wheel', cancelJump, { passive: true })
    window.addEventListener('touchstart', cancelJump, { passive: true })
    window.addEventListener('keydown', onKeyInterrupt)

    return () => {
      cancelAnimationFrame(frame)
      resize.disconnect()
      window.removeEventListener('scroll', queue)
      window.removeEventListener('resize', queue)
      window.removeEventListener('wheel', cancelJump)
      window.removeEventListener('touchstart', cancelJump)
      window.removeEventListener('keydown', onKeyInterrupt)
    }
  }, [chapters, current, measureItem, paintIndicator])

  const handleJump = useCallback((index: number, id: string, event: React.MouseEvent<HTMLAnchorElement>) => {
    const target = document.getElementById(id)
    if (!target) return
    event.preventDefault()

    const headerBottom = Math.max(0, document.querySelector('header')?.getBoundingClientRect().bottom ?? 0)
    const barHeight = barRef.current?.getBoundingClientRect().height ?? 0
    const clearance = headerBottom + barHeight + 20
    const targetScrollY = Math.max(0, Math.round(window.scrollY + target.getBoundingClientRect().top - clearance))

    const reduced = prefersReduced()
    if (!reduced) {
      jumpRef.current.start(index, targetScrollY, performance.now())
    } else {
      jumpRef.current.cancel()
    }
    setCurrent(index)

    if (window.location.hash !== `#${id}`) {
      window.history.replaceState(null, '', `#${id}`)
    }

    window.scrollTo({ top: targetScrollY, behavior: reduced ? 'auto' : 'smooth' })
    target.tabIndex = -1
    target.focus({ preventScroll: true })
  }, [prefersReduced])

  return (
    <div className={styles.slot} ref={slotRef} data-component='ChapterNav' data-inspect='Section tracker'>
      <div
        ref={barRef}
        className={styles.bar}
        data-docked={docked || undefined}
      >
        <div className={styles.backdrop} aria-hidden='true' />
        <div className={styles.inner}>
          <nav aria-label={label} className={styles.nav}>
            <div className={styles.scrollArea} ref={(el) => { scrollAreaRef.current = el }}>
              <div className={styles.track}>
                <span ref={indicatorRef} className={styles.indicator} aria-hidden='true' />
                <ol ref={listRef} className={styles.list}>
                {chapters.map(({ id, label: name }, index) => {
                  const shortName = shortenChapterLabel(name)
                  const isActive = current === index
                  return (
                    <li key={id} className={styles.item}>
                      <a
                        ref={(el) => { itemRefs.current[index] = el }}
                        href={`#${id}`}
                        className={styles.link}
                        data-active={isActive || undefined}
                        aria-current={isActive ? 'location' : undefined}
                        title={shortName !== name ? name : undefined}
                        aria-label={shortName !== name ? name : undefined}
                        onClick={(event) => handleJump(index, id, event)}
                      >
                        <span className={styles.accentRect} aria-hidden='true' />
                        <span className={styles.label}>{shortName}</span>
                      </a>
                    </li>
                  )
                })}
                </ol>
              </div>
            </div>
            <span className={styles.count} aria-hidden='true'>
              {current + 1} / {chapters.length}
            </span>
          </nav>
        </div>
      </div>
    </div>
  )
}

export default ChapterNav
