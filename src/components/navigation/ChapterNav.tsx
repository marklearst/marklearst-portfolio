'use client'

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ChevronDownIcon } from '@/components/ui/Icon'
import {
  computeActiveSection,
  computeDockProgress,
  CHAPTER_MOTION,
  computeTransitionDirection,
  createInterruptibleJump,
} from '@/lib/chapter-tracker'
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
 * Features a crisp vertical tick cluster with a spring-gliding active accent bar,
 * a directional blur-crossfade for the active section title, and a right-side
 * chapters popover for quick jumping on desktop and mobile.
 */
export function ChapterNav({ label, chapters }: ChapterNavProps) {
  const slotRef = useRef<HTMLDivElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const navShellRef = useRef<HTMLDivElement>(null)
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const menuPanelRef = useRef<HTMLDivElement>(null)
  const jumpRef = useRef(createInterruptibleJump())
  const activeTickLayoutId = useId()
  const menuId = useId()

  const [current, setCurrent] = useState(0)
  const [direction, setDirection] = useState<1 | -1>(1)
  const [docked, setDocked] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(false)

  const checkReduced = useCallback(() => {
    if (typeof window === 'undefined') return true
    return (
      document.documentElement.dataset.motion === 'reduced' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    )
  }, [])

  useEffect(() => {
    const update = () => setReducedMotion(checkReduced())
    update()
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    media.addEventListener('change', update)
    const observer = new MutationObserver(update)
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion'] })
    return () => {
      media.removeEventListener('change', update)
      observer.disconnect()
    }
  }, [checkReduced])

  const updateCurrent = useCallback((next: number) => {
    setCurrent((prev) => {
      if (prev === next) return prev
      setDirection(computeTransitionDirection(prev, next))
      return next
    })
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
      updateCurrent(resolved)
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
  }, [chapters, updateCurrent])

  // The page wrapper is its own stacking layer below the sticky header, so the
  // header's scroll fade would paint over the top of the docked bar and tint it.
  // While docked, lift the bar into the browser's top layer (when supported) so
  // it keeps exactly the resting surface color. The bar stays in place in the DOM.
  useLayoutEffect(() => {
    const bar = barRef.current
    if (!bar || typeof bar.showPopover !== 'function') return
    if (docked) {
      bar.setAttribute('popover', 'manual')
      if (!bar.matches(':popover-open')) bar.showPopover()
    } else if (bar.hasAttribute('popover')) {
      if (bar.matches(':popover-open')) bar.hidePopover()
      bar.removeAttribute('popover')
    }
  }, [docked])

  // Dismiss chapter popover on Escape or outside click
  useEffect(() => {
    if (!menuOpen) return
    const onPointerDown = (event: PointerEvent) => {
      if (!navShellRef.current?.contains(event.target as Node)) {
        setMenuOpen(false)
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false)
        menuButtonRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [menuOpen])

  // On short viewports the chapter list scrolls inside the panel, so bring the
  // current chapter into view when the list opens. Scroll only the panel itself;
  // scrollIntoView could also move the page.
  useLayoutEffect(() => {
    if (!menuOpen) return
    const panel = menuPanelRef.current
    const active = panel?.querySelector<HTMLElement>('[data-active]')
    if (!panel || !active || panel.scrollHeight <= panel.clientHeight) return
    const panelRect = panel.getBoundingClientRect()
    const activeRect = active.getBoundingClientRect()
    const inset = parseFloat(getComputedStyle(panel).paddingTop) || 0
    if (activeRect.top < panelRect.top + inset) {
      panel.scrollTop -= panelRect.top + inset - activeRect.top
    } else if (activeRect.bottom > panelRect.bottom - inset) {
      panel.scrollTop += activeRect.bottom - (panelRect.bottom - inset)
    }
  }, [menuOpen])

  const handleJump = useCallback(
    (index: number, id: string, event: React.MouseEvent<HTMLAnchorElement>) => {
      const target = document.getElementById(id)
      if (!target) return
      event.preventDefault()
      setMenuOpen(false)

      const headerBottom = Math.max(0, document.querySelector('header')?.getBoundingClientRect().bottom ?? 0)
      const barHeight = barRef.current?.getBoundingClientRect().height ?? 0
      const clearance = headerBottom + barHeight + 20
      const targetScrollY = Math.max(0, Math.round(window.scrollY + target.getBoundingClientRect().top - clearance))

      const reduced = checkReduced()
      if (!reduced) {
        jumpRef.current.start(index, targetScrollY, performance.now())
      } else {
        jumpRef.current.cancel()
      }
      updateCurrent(index)

      if (window.location.hash !== `#${id}`) {
        window.history.replaceState(null, '', `#${id}`)
      }

      window.scrollTo({ top: targetScrollY, behavior: reduced ? 'auto' : 'smooth' })
      target.tabIndex = -1
      target.focus({ preventScroll: true })
    },
    [checkReduced, updateCurrent],
  )

  const activeChapter = chapters[current] ?? chapters[0]
  if (!activeChapter) return null

  return (
    <div className={styles.slot} ref={slotRef} data-component='ChapterNav' data-inspect='Section tracker'>
      <div
        ref={barRef}
        className={styles.bar}
        data-docked={docked || undefined}
      >
        <div className={styles.backdrop} aria-hidden='true' />
        <div className={styles.inner} ref={navShellRef}>
          <nav aria-label={label} className={styles.nav}>
            <ol className={styles.ticks} aria-label='Section progress'>
              {chapters.map(({ id, label: name }, index) => {
                const isActive = current === index
                return (
                  <li key={id} className={styles.tickItem}>
                    <a
                      href={`#${id}`}
                      className={styles.tickLink}
                      data-active={isActive || undefined}
                      aria-current={isActive ? 'location' : undefined}
                      aria-label={`Section ${index + 1} of ${chapters.length}: ${name}`}
                      title={name}
                      onClick={(event) => handleJump(index, id, event)}
                    >
                      <span className={styles.tickTrack} aria-hidden='true'>
                        <span className={styles.tickBase} />
                        {isActive && (
                          <motion.span
                            layoutId={activeTickLayoutId}
                            className={styles.tickActive}
                            transition={reducedMotion ? CHAPTER_MOTION.instant : CHAPTER_MOTION.tickSpring}
                          />
                        )}
                      </span>
                    </a>
                  </li>
                )
              })}
            </ol>

            <span className={styles.divider} aria-hidden='true' />

            <div className={styles.titleStage} aria-live='polite' aria-atomic='true'>
              <AnimatePresence mode='popLayout' initial={false} custom={direction}>
                <motion.span
                  key={activeChapter.id}
                  custom={direction}
                  className={styles.activeTitle}
                  initial={
                    reducedMotion
                      ? { opacity: 1 }
                      : { opacity: 0, y: direction * 6, filter: 'blur(2px)' }
                  }
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  exit={
                    reducedMotion
                      ? { opacity: 0 }
                      : {
                          opacity: 0,
                          y: direction * -6,
                          filter: 'blur(2px)',
                          transition: CHAPTER_MOTION.titleExit,
                        }
                  }
                  transition={reducedMotion ? CHAPTER_MOTION.instant : CHAPTER_MOTION.titleEnter}
                >
                  {activeChapter.label}
                </motion.span>
              </AnimatePresence>
            </div>

            <button
              ref={menuButtonRef}
              type='button'
              className={styles.menuButton}
              aria-expanded={menuOpen}
              aria-controls={menuId}
              aria-haspopup='true'
              aria-label={`${label}: ${current + 1} of ${chapters.length}. Toggle chapter list`}
              onClick={() => setMenuOpen((open) => !open)}
            >
              <span className={styles.count} aria-hidden='true'>
                {current + 1} / {chapters.length}
              </span>
              <ChevronDownIcon size={15} className={styles.chevron} data-open={menuOpen || undefined} />
            </button>
          </nav>

          <AnimatePresence>
            {menuOpen && (
              <motion.div
                ref={menuPanelRef}
                id={menuId}
                role='region'
                aria-label={`${label} list`}
                className={styles.menuPanel}
                initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: -4, scale: 0.985 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.985 }}
                transition={reducedMotion ? CHAPTER_MOTION.instant : CHAPTER_MOTION.menuTransition}
              >
                <ol className={styles.menuList}>
                  {chapters.map(({ id, label: name }, index) => {
                    const isActive = current === index
                    return (
                      <li key={id} className={styles.menuItem}>
                        <a
                          href={`#${id}`}
                          className={styles.menuLink}
                          data-active={isActive || undefined}
                          aria-current={isActive ? 'location' : undefined}
                          onClick={(event) => handleJump(index, id, event)}
                        >
                          <span className={styles.menuTick} aria-hidden='true' />
                          <span className={styles.menuIndex} aria-hidden='true'>
                            {String(index + 1).padStart(2, '0')}
                          </span>
                          <span className={styles.menuLabel}>{name}</span>
                        </a>
                      </li>
                    )
                  })}
                </ol>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  )
}

export default ChapterNav
