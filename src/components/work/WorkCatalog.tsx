'use client'

import { ArrowRightIcon } from '@/components/ui/Icon'

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import ProjectPlate from '@/components/transitions/ProjectPlate'
import { PROJECT_PREVIEWS } from '@/data/project-previews'
import Link from 'next/link'
import { PROJECTS_IN_DISPLAY_ORDER, type ProjectMeta } from '@/data/projects'
import { trackCaseStudyClick, trackProjectCardHover, trackProjectCardImpression } from '@/lib/analytics'
import ProjectTitle from '@/components/transitions/ProjectTitle'
import styles from './WorkCatalog.module.css'

const FILTERS = [
  { id: 'all', label: 'All work', matches: () => true },
  { id: 'professional', label: 'Professional work', matches: (project: ProjectMeta) => !project.openSource },
  { id: 'design-systems', label: 'Design systems', matches: (project: ProjectMeta) => project.category === 'DESIGN SYSTEMS' },
  { id: 'react', label: 'React', matches: (project: ProjectMeta) => project.technologies.some((tech) => tech.toLowerCase().includes('react')) || project.tags.some((tag) => tag.toLowerCase().includes('react')) },
  { id: 'developer-tools', label: 'Developer tools', matches: (project: ProjectMeta) => project.category === 'DEVELOPER TOOLS' || project.category === 'STANDARDS' },
  { id: 'accessibility', label: 'Accessibility', matches: (project: ProjectMeta) => project.category === 'ACCESSIBILITY' || project.technologies.some((tech) => tech.toLowerCase().includes('wcag')) },
  { id: 'open-source', label: 'Open source', matches: (project: ProjectMeta) => project.openSource === true },
  { id: 'health-tech', label: 'Health tech', matches: (project: ProjectMeta) => project.category === 'HEALTH TECH' },
]

function ProjectRow({ project, index }: { project: ProjectMeta; index: number }) {
  const rowRef = useRef<HTMLElement>(null)
  const trackedHover = useRef(false)
  const preview = PROJECT_PREVIEWS[project.slug]

  useEffect(() => {
    const element = rowRef.current
    if (!element) return
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      trackProjectCardImpression({ project: project.slug, index, location: 'work_catalog' })
      observer.disconnect()
    }, { threshold: 0.4 })
    observer.observe(element)
    return () => observer.disconnect()
  }, [index, project.slug])

  return (
    <article ref={rowRef} className={`${styles.project} ${preview ? styles.withPreview : ''}`} onMouseEnter={() => {
      if (trackedHover.current) return
      trackedHover.current = true
      trackProjectCardHover({ project: project.slug, index, location: 'work_catalog' })
    }}>
      <div className={styles.projectMeta}>
        <span>{project.timeline}</span>
        <span>{project.openSource ? 'Open source' : project.category.toLowerCase()}</span>
      </div>
      <div className={styles.projectBody}>
        <h2><Link href={project.route} onClick={() => trackCaseStudyClick({ project: project.slug, category: project.category, route: project.route, source: 'work_catalog' })}><ProjectTitle slug={project.slug}>{project.cardTitle}</ProjectTitle><span aria-hidden='true'><ArrowRightIcon size={20} /></span></Link></h2>
        {preview && <figure className={styles.preview}>
          <Link className={styles.previewLink} href={project.route} aria-label={`${project.cardTitle} case study preview`} onClick={() => trackCaseStudyClick({ project: project.slug, category: project.category, route: project.route, source: 'work_catalog' })}>
            <ProjectPlate slug={project.slug} className={styles.previewViewport} eager={index === 0} sizes='(max-width: 640px) calc(100vw - 48px), (max-width: 1060px) 440px, 440px' />
            <span className={styles.previewAction} aria-hidden='true'><ArrowRightIcon size={18} /></span>
          </Link>
          <figcaption>{preview.caption}</figcaption>
        </figure>}
        <p className={styles.summary}>{project.summary}</p>
        <p className={styles.role}>{project.role}</p>
        <ul className={styles.technologies} aria-label={`${project.cardTitle} technologies`}>
          {project.tags.map((tag) => <li key={tag}>{tag}</li>)}
        </ul>
      </div>
    </article>
  )
}

interface IndicatorBox {
  x: number
  y: number
  width: number
  height: number
  barWidth: number
  barHeight: number
}

export default function WorkCatalog() {
  const [activeFilter, setActiveFilter] = useState('all')
  const filtersRef = useRef<HTMLDivElement>(null)
  const [hoveredFilter, setHoveredFilter] = useState<string | null>(null)
  const [indicator, setIndicator] = useState<IndicatorBox | null>(null)
  // The outline rests on the chosen filter and travels to whichever one the pointer is over, as the primary nav's does.
  const aimFilter = hoveredFilter ?? activeFilter

  useLayoutEffect(() => {
    const bar = filtersRef.current
    const target = bar?.querySelector<HTMLElement>(`[data-filter='${aimFilter}']`)
    if (!bar || !target) return
    // Fractional rects keep the frame on the button's exact edges. The unscaled offset size keeps its resting box during a press.
    const measure = () => {
      const barBox = bar.getBoundingClientRect()
      const targetBox = target.getBoundingClientRect()
      const width = target.offsetWidth
      const height = target.offsetHeight
      const next = {
        x: targetBox.left + targetBox.width / 2 - width / 2 - barBox.left - bar.clientLeft + bar.scrollLeft,
        y: targetBox.top + targetBox.height / 2 - height / 2 - barBox.top - bar.clientTop + bar.scrollTop,
        width,
        height,
        barWidth: bar.clientWidth,
        barHeight: bar.clientHeight,
      }
      setIndicator((previous) => previous && (Object.keys(next) as (keyof IndicatorBox)[]).every((key) => previous[key] === next[key]) ? previous : next)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(bar)
    observer.observe(target)
    let live = true
    document.fonts?.ready.then(() => { if (live) measure() })
    return () => {
      live = false
      observer.disconnect()
    }
  }, [aimFilter])

  const followPointer = (event: PointerEvent<HTMLButtonElement>, id: string) => {
    if (event.pointerType !== 'touch') setHoveredFilter(id)
  }

  const filteredProjects = useMemo(() => PROJECTS_IN_DISPLAY_ORDER.filter((project) => FILTERS.find((filter) => filter.id === activeFilter)!.matches(project)), [activeFilter])

  return (
    <section className={styles.catalog} aria-labelledby='work-title'>
      <header className={styles.header}>
        <h1 id='work-title'>Work</h1>
        <p>Design systems and developer tools. The constraints, the implementation, and what I learned building them.</p>
      </header>
      <div
        ref={filtersRef}
        className={styles.filters}
        role='group'
        aria-label='Filter work by focus'
        data-hovering={hoveredFilter !== null || undefined}
        data-measured={indicator !== null || undefined}
        style={indicator ? {
          '--aim-x': `${indicator.x}px`,
          '--aim-y': `${indicator.y}px`,
          '--aim-width': `${indicator.width}px`,
          '--aim-height': `${indicator.height}px`,
          '--aim-right': `${indicator.barWidth - indicator.x - indicator.width}px`,
          '--aim-bottom': `${indicator.barHeight - indicator.y - indicator.height}px`,
        } as CSSProperties : undefined}
        onPointerLeave={() => setHoveredFilter(null)}
      >
        {FILTERS.map((filter) => <button key={filter.id} type='button' data-filter={filter.id} aria-pressed={activeFilter === filter.id} onPointerEnter={(event) => followPointer(event, filter.id)} onClick={() => setActiveFilter(filter.id)}>{filter.label}</button>)}
        <span aria-hidden='true' className={styles.mask}>
          {FILTERS.map((filter) => <span key={filter.id}>{filter.label}</span>)}
        </span>
        <span aria-hidden='true' className={styles.indicator} />
      </div>
      <p className={styles.resultCount} role='status'>{filteredProjects.length} {filteredProjects.length === 1 ? 'project' : 'projects'}{activeFilter !== 'all' && ` · ${FILTERS.find((filter) => filter.id === activeFilter)?.label}`}</p>
      <div>
        {filteredProjects.map((project, index) => <ProjectRow key={project.slug} project={project} index={index} />)}
      </div>
    </section>
  )
}
