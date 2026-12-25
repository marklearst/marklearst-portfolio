import { ArrowRightIcon } from '@/components/ui/Icon'

import ProjectPlate from '@/components/transitions/ProjectPlate'
import { PROJECT_PREVIEWS } from '@/data/project-previews'
import { PROJECT_REVEALS } from '@/data/project-reveals'
import Link from 'next/link'
import { getProjectBySlug, type ProjectMeta } from '@/data/projects'
import TrackedLink from '@/components/analytics/TrackedLink'
import SectionViewTracker from '@/components/analytics/SectionViewTracker'
import ProjectTitle from '@/components/transitions/ProjectTitle'
import WorkBrowser from './WorkBrowser'
import ProjectReveal from './ProjectReveal'
import HomeReviewPreview from './HomeReviewPreview'
import HomeReviewCard from './HomeReviewCard'
import { createHomeReviewSession } from '@/lib/home-review'
import styles from '@/components/home/FeaturedWork.module.css'
import type { ReactNode } from 'react'

type ShowcaseBase = {
  id: string
  discipline: string
  summary: ReactNode
  note: string
}

type ProjectShowcase = ShowcaseBase & {
  kind: 'project'
  project: ProjectMeta
}

type ArtifactShowcase = ShowcaseBase & {
  kind: 'artifact'
  title: string
  href: string
}

type Showcase = ProjectShowcase | ArtifactShowcase

// Project identity comes from PROJECTS. Each homepage story leads with a
// specific engineering decision, then links to its evidence. The last entry
// is an artifact, not a case study.
const SHOWCASES: Showcase[] = [
  {
    kind: 'project',
    id: 'primitree',
    project: getProjectBySlug('primitree'),
    discipline: 'Design tokens and developer tooling',
    summary: <>I built Primitree to check which layers own values and which must reference them. It governs this site, from the accent you can change on <Link href='/system'>the system page</Link> to the motion you can reduce.</>,
    note: 'Creator and maintainer · TypeScript and design tokens',
  },
  {
    kind: 'project',
    id: 'skydio',
    project: getProjectBySlug('skydio'),
    discipline: 'React component architecture',
    summary: 'I built the component architecture for Skydio’s Autonomy Widget. Typed configuration decides the controls; a provider lets the widget or its host own state. The widget shipped in a Skydio software release.',
    note: 'Frontend consultant · Component architecture & Storybook',
  },
  {
    kind: 'project',
    id: 'a11y-companion',
    project: getProjectBySlug('a11y-companion'),
    discipline: 'Accessibility in Figma and FigJam',
    summary: 'I built a11y Companion to keep accessibility evidence in Figma and FigJam. Each approval records the checklist state, so changed evidence asks for another review.',
    note: 'Creator and maintainer · Figma and FigJam',
  },
  {
    kind: 'artifact',
    id: 'ai-review-queue',
    title: 'AI expense review',
    href: '/artifacts/ai-review-queue',
    discipline: 'Product UI and AI review',
    summary: 'I built this queue to work out how a person should check an AI suggestion. Each one shows the receipt line it came from, and accepting, editing, and dismissing all get the same weight.',
    note: 'Interactive artifact · React and TypeScript',
  },
]

function projectClickEvent(project: ProjectMeta) {
  return { type: 'case-study' as const, data: { project: project.slug, category: project.category, route: project.route, source: 'featured_work' } }
}

function artifactClickEvent(artifact: ArtifactShowcase) {
  return { type: 'artifact' as const, data: { artifact: artifact.id, route: artifact.href, source: 'featured_work' } }
}

function projectPanel(showcase: ProjectShowcase) {
  const { project } = showcase
  const reveal = PROJECT_REVEALS[project.slug]
  const preview = (
    <TrackedLink data-work-preview className={styles.imageLink} href={project.route} aria-label={`View case study: ${project.cardTitle}`} event={projectClickEvent(project)}>
      <ProjectPlate slug={project.slug} className={styles.imageViewport} sizes='(max-width: 800px) calc(100vw - 48px), (max-width: 1360px) 64vw, 816px' />
      <span className={styles.imageAction} aria-hidden='true'><ArrowRightIcon size={20} /></span>
    </TrackedLink>
  )
  return (
    <>
      <figure className={styles.figure}>
        {reveal ? <div className={styles.revealHost}><ProjectReveal pair={reveal}>{preview}</ProjectReveal></div> : preview}
        {!reveal && <figcaption className={styles.caption}>{PROJECT_PREVIEWS[project.slug]?.caption}</figcaption>}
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

function artifactPanel(showcase: ArtifactShowcase) {
  return (
    <>
      <figure className={styles.figure}>
        <HomeReviewPreview>
          <HomeReviewCard session={createHomeReviewSession()} />
        </HomeReviewPreview>
      </figure>
      <div className={styles.projectContent}>
        <p className={styles.projectSummary}>{showcase.summary}</p>
        <div className={styles.projectFoot}>
          <p className={styles.projectNote}>{showcase.note}</p>
          <TrackedLink className={styles.caseLink} href={showcase.href} event={artifactClickEvent(showcase)}>
            Try the full queue <span aria-hidden='true'><ArrowRightIcon /></span>
          </TrackedLink>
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
          title: showcase.kind === 'project'
            ? <ProjectTitle slug={showcase.project.slug}>{showcase.project.cardTitle}</ProjectTitle>
            : showcase.title,
          panel: showcase.kind === 'project' ? projectPanel(showcase) : artifactPanel(showcase),
        }))} />
      </div>
    </section>
  )
}
