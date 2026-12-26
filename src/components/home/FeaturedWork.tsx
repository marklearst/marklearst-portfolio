import { ArrowRightIcon } from '@/components/ui/Icon'

import ProjectPlate from '@/components/transitions/ProjectPlate'
import { PROJECT_REVEALS } from '@/data/project-reveals'
import Link from 'next/link'
import { getProjectBySlug, type ProjectMeta } from '@/data/projects'
import TrackedLink from '@/components/analytics/TrackedLink'
import SectionViewTracker from '@/components/analytics/SectionViewTracker'
import ProjectTitle from '@/components/transitions/ProjectTitle'
import WorkBrowser from './WorkBrowser'
import SkydioCodeSync from './SkydioCodeSync'
import HomePrimitreePanel from './HomePrimitreePanel'
import HomeA11yPanel from './HomeA11yPanel'
import HomeGlucosePanel from './HomeGlucosePanel'
import HomeHailstormPanel from './HomeHailstormPanel'
import { getHomeGlucoseSamples } from '@/lib/home-glucose'
import { highlightSource } from '@/components/artifacts/highlight/prism-highlight'
import { SKYDIO_HOME_CODE, skydioLineParts } from './skydio-code-sync'
import styles from '@/components/home/FeaturedWork.module.css'
import type { ReactNode } from 'react'

type ProjectShowcase = {
  kind: 'project'
  id: string
  project: ProjectMeta
  discipline: string
  summary: ReactNode
  note: string
}

// Project identity comes from PROJECTS. Each homepage story leads with a
// specific engineering decision, then links to its evidence. Each panel is live:
// the Skydio reveal with its synced config, and the Primitree, GlucoseIQ, a11y Companion,
// and Hailstorm demos.
const SHOWCASES: ProjectShowcase[] = [
  {
    kind: 'project',
    id: 'primitree',
    project: getProjectBySlug('primitree'),
    discipline: 'Design tokens and developer tooling',
    summary: <>Primitree checks which token layers own raw values and which must reference them, failing the build when a layer leaks. It governs this site, from the accent on <Link href='/system'>the system page</Link> to reduced motion.</>,
    note: 'Creator and maintainer · TypeScript and design tokens',
  },
  {
    kind: 'project',
    id: 'skydio',
    project: getProjectBySlug('skydio'),
    discipline: 'React component architecture',
    summary: 'Typed configuration drives every control in Skydio’s Autonomy Widget, while a provider lets either the widget or its host own state. Shipped in a Skydio software release.',
    note: 'Frontend consultant · Component architecture & Storybook',
  },
  {
    kind: 'project',
    id: 'glucoseiq',
    project: getProjectBySlug('glucoseiq'),
    discipline: 'TypeScript data layer and SVG charts',
    summary: 'GlucoseIQ separates validity from data sufficiency in its TypeScript engine, so a Time in Range figure from patchy CGM readings is never presented as a complete 14-day record.',
    note: 'Creator and maintainer · TypeScript, React, and SVG',
  },
  {
    kind: 'project',
    id: 'a11y-companion',
    project: getProjectBySlug('a11y-companion'),
    discipline: 'Accessibility in Figma and FigJam',
    summary: 'a11y Companion stores accessibility evidence directly on the Figma and FigJam canvas. Each sign-off snapshots the checklist state, so edited evidence automatically flags a re-review.',
    note: 'Creator and maintainer · Figma and FigJam',
  },
  {
    kind: 'project',
    id: 'hailstorm',
    project: getProjectBySlug('hailstorm'),
    discipline: 'Design system modernization',
    summary: "Modernized Abusix's Hailstorm design system to React 19, Tailwind v4 tokens, and Storybook 10 without breaking existing component APIs, adding WCAG 2.2 AA keyboard and focus defaults.",
    note: 'Design systems engineer · Open source modernization',
  },
]

function projectClickEvent(project: ProjectMeta) {
  return { type: 'case-study' as const, data: { project: project.slug, category: project.category, route: project.route, source: 'featured_work' } }
}

const HOME_GLUCOSE_SAMPLES = getHomeGlucoseSamples()

const SKYDIO_LINES = highlightSource(SKYDIO_HOME_CODE, 'typescript')
const SKYDIO_LINE_PARTS = skydioLineParts(SKYDIO_HOME_CODE)

function projectPanel(showcase: ProjectShowcase) {
  const { project } = showcase
  const reveal = PROJECT_REVEALS[project.slug]
  const preview = (
    <TrackedLink data-work-preview className={styles.imageLink} href={project.route} aria-label={`View case study: ${project.cardTitle}`} event={projectClickEvent(project)}>
      <ProjectPlate slug={project.slug} className={styles.imageViewport} sizes='(max-width: 800px) calc(100vw - 48px), (max-width: 1360px) 64vw, 816px' />
      <span className={styles.imageAction} aria-hidden='true'><ArrowRightIcon size={20} /></span>
    </TrackedLink>
  )
  const live = reveal
    ? <SkydioCodeSync pair={reveal} lines={SKYDIO_LINES} parts={SKYDIO_LINE_PARTS}>{preview}</SkydioCodeSync>
    : project.slug === 'primitree' ? <HomePrimitreePanel />
      : project.slug === 'glucoseiq' ? <HomeGlucosePanel samples={HOME_GLUCOSE_SAMPLES} />
        : project.slug === 'a11y-companion' ? <HomeA11yPanel />
          : project.slug === 'hailstorm' ? <HomeHailstormPanel />
            : preview
  return (
    <>
      <figure className={styles.figure}>
        {live}
      </figure>
      <div className={styles.projectContent}>
        <p className={styles.projectSummary}>{showcase.summary}</p>
        <div className={styles.projectFoot}>
          <p className={styles.projectNote}>{showcase.note}</p>
          <TrackedLink className={styles.caseLink} href={project.route} aria-label={`Read the case study: ${project.cardTitle}`} event={projectClickEvent(project)}>Read the case study <span aria-hidden='true'><ArrowRightIcon /></span></TrackedLink>
        </div>
      </div>
    </>
  )
}

export default function FeaturedWork() {
  return (
    <section id='work' tabIndex={-1} className={styles.work} aria-labelledby='selected-work-heading'>
      <SectionViewTracker targetId='work' section='featured_work' location='home' />
      <div className={styles.container}>
        <div className={styles.sectionHeading}>
          <h2 id='selected-work-heading'>Selected work</h2>
          <Link href='/work'>All projects <span aria-hidden='true'><ArrowRightIcon /></span></Link>
        </div>
        <WorkBrowser items={SHOWCASES.map((showcase) => ({
          id: showcase.id,
          discipline: showcase.discipline,
          title: <ProjectTitle slug={showcase.project.slug}>{showcase.project.cardTitle}</ProjectTitle>,
          panel: projectPanel(showcase),
        }))} />
      </div>
    </section>
  )
}
