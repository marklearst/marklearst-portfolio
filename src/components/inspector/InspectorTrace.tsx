'use client'

import { useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import TokenPath from '@/components/tokens/TokenPath'
import { ChevronDownIcon, CloseIcon } from '@/components/ui/Icon'
import { inspectWhy } from '@/lib/inspector/inspect-copy'
import { placeTraceCard } from '@/lib/inspector/trace-place'
import type { Inspection } from '@/lib/inspector/types'
import { useInspector, useInspectorController } from './InspectorProvider'
import styles from './InspectorTrace.module.css'

/** Find one complete reference chain. Prefer the property that identifies this
 * kind of element, then the deepest of the actual chains for that property. */
function traceFor(report: Inspection, element: Element | null) {
  const properties = report.properties.filter(property => property.chains.length)
  const order = element?.matches('h1,h2,h3,h4,h5,h6,p,blockquote')
    ? ['size', 'typeface', 'text'] : element?.matches('section,article,main')
      ? ['padding', 'background'] : ['background', 'fill', 'stroke', 'text']
  const property = order.map(id => properties.find(p => p.id === id)).find(Boolean) ?? properties[0]
  if (!property) return null
  const chain = property.chains.reduce((best, next) => next.steps.length > best.steps.length ? next : best)
  return { property, chain }
}

export default function InspectorTrace({ expand }: { expand: () => void }) {
  const controller = useInspectorController()
  const selection = useInspector(state => state.selection)
  const selectionId = useInspector(state => state.selectionId)
  const animate = useInspector(state => state.animate)
  const pinned = useInspector(state => state.pinned)
  const check = useInspector(state => state.check)
  const [minimized, setMinimized] = useState(false)
  const host = useRef<HTMLElement>(null)
  const measured = useRef<HTMLSpanElement>(null)
  const id = useId()
  const target = controller.inspectedElement()
  const trace = selection && traceFor(selection, target)
  const raw = selection?.properties.find(property => property.raw)
  const description = trace ? [trace.property.label, ...trace.chain.steps.map(step => step.path), trace.chain.value.text].join(', ')
    : raw ? `${raw.label}: ${raw.raw}` : 'No direct token reference.'

  useLayoutEffect(() => {
    const node = host.current
    if (!node || !target) return
    const mq = window.matchMedia('(max-width: 959px)')
    function position() {
      if (!node || !target) return
      const r = target.getBoundingClientRect()
      if (measured.current) {
        const style = getComputedStyle(target)
        measured.current.textContent = trace?.property.id === 'padding' ? style.paddingTop : style.fontSize
      }
      const gap = Number.parseFloat(getComputedStyle(node).getPropertyValue('--space-4'))
      const header = document.querySelector('header')?.getBoundingClientRect().bottom ?? 0
      const place = placeTraceCard({
        target: { x: r.left, y: r.top, width: r.width, height: r.height },
        card: { width: node.offsetWidth, height: node.offsetHeight },
        view: { width: innerWidth, height: innerHeight },
        header,
        gap,
        narrow: mq.matches,
      })
      // On phones near the top of the page, keep the card docked at the bottom so it never covers the hero intro.
      const above = mq.matches && window.scrollY < 260 ? false : place.above
      node.toggleAttribute('data-above', above)
      if (mq.matches) {
        node.style.removeProperty('left')
        node.style.removeProperty('top')
        return
      }
      node.style.left = `${place.left}px`
      node.style.top = `${place.top}px`
    }
    position()
    const observer = new ResizeObserver(position)
    observer.observe(target)
    observer.observe(node)
    window.addEventListener('resize', position)
    window.addEventListener('scroll', position, { capture: true, passive: true })
    const addDescription = !target.getAttribute('aria-describedby')?.split(/\s+/).includes(id)
    if (addDescription) target.setAttribute('aria-describedby', [target.getAttribute('aria-describedby'), id].filter(Boolean).join(' '))
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', position)
      window.removeEventListener('scroll', position, true)
      if (addDescription) {
        const rest = target.getAttribute('aria-describedby')?.split(/\s+/).filter(value => value !== id).join(' ')
        if (rest) target.setAttribute('aria-describedby', rest)
        else target.removeAttribute('aria-describedby')
      }
    }
  }, [target, selectionId, id, trace?.property.id, minimized])

  if (!selection || !target) return null
  return (
    <aside
      ref={host}
      className={styles.reader}
      data-inspector-ui=''
      data-inspector-dock='trace'
      data-minimized={minimized || undefined}
      aria-label='How this element is styled'
    >
      <header className={styles.top}>
        <div>
          <h2>{selection.label}</h2>
          <p>{trace?.property.label ?? raw?.label ?? 'Style'}{(trace?.property.id === 'size' || trace?.property.id === 'padding') && <> · <span ref={measured} /> on this screen</>}{trace && trace.property.chains.length > 1 ? ' · One input' : ''}{pinned ? ' · Pinned' : ''}</p>
        </div>
        <div className={styles.topActions}>
          <button
            type='button'
            className={styles.collapseBtn}
            aria-expanded={!minimized}
            aria-label={minimized ? 'Expand trace card' : 'Minimize trace card'}
            onClick={() => setMinimized(v => !v)}
          >
            <ChevronDownIcon size={16} />
          </button>
          <button type='button' aria-label='Stop inspecting' onClick={() => void controller.setInspecting(false)}><CloseIcon size={16} /></button>
        </div>
      </header>
      <span id={id} className={styles.srOnly}>{description}</span>
      {!minimized && (trace ? (
        <ol key={selectionId} className={styles.path} data-animate={animate || undefined}>
          {trace.chain.steps.map((step, index) => (
            <li key={step.path} style={{ '--step': index } as CSSProperties}>
              <span>{step.layer}{step.context ? ` · ${step.context}` : ''}</span>
              <code><TokenPath path={step.path} /></code>
            </li>
          ))}
          <li className={styles.value} style={{ '--step': trace.chain.steps.length } as CSSProperties}>
            {trace.chain.value.kind === 'color' && <i aria-hidden='true' style={{ background: trace.chain.value.css }} />}
            <code>{trace.chain.value.text}</code>
          </li>
        </ol>
      ) : <p className={styles.empty}>{raw ? <>Raw value <code>{raw.raw}</code></> : 'No named value paints this directly.'}</p>)}
      {!minimized && <p className={styles.why}>{inspectWhy(check)}</p>}
      {!minimized && (
        <button type='button' data-trace-details='' className={styles.more} onClick={expand}>
          All properties <span aria-hidden='true'>→</span>
        </button>
      )}
    </aside>
  )
}
