export type ProjectCategory =
  | 'DESIGN SYSTEMS'
  | 'DEVELOPER TOOLS'
  | 'ACCESSIBILITY'
  | 'HEALTH TECH'
  | 'STANDARDS'
  | 'CONSULTING'

export type ProjectCategoryColor =
  | 'purple'
  | 'cyan'
  | 'green'
  | 'pink'
  | 'orange'
  | 'yellow'

export interface ProjectMeta {
  slug: string
  route: string
  title: string
  cardTitle: string
  category: ProjectCategory
  categoryColor: ProjectCategoryColor
  summary: string
  description: string
  role: string
  timeline: string
  publishedAt?: string
  pinned?: boolean
  featured?: boolean
  /** Published under an open source license with a public repository. */
  openSource?: boolean
  technologies: string[]
  tags: string[]
}

export const PROJECTS: ProjectMeta[] = [
  {
    slug: 'aurora-gm',
    route: '/work/aurora-gm',
    title: 'Aurora Design System',
    cardTitle: 'Aurora Design System',
    category: 'DESIGN SYSTEMS',
    categoryColor: 'purple',
    summary:
      "One React design system for GM's four brands: Chevrolet, Buick, GMC, and Cadillac. 60% of components are shared, and each brand keeps its look through token themes.",
    description:
      "Led the architecture and build of GM's cross-brand React design system, shared by Chevrolet, Buick, GMC, and Cadillac. Each brand's look lives in its token theme, and WCAG 2.1 AA was the accessibility target.",
    role: 'Senior Design Technologist and Design Systems Lead, author of the Design Token Governance Document',
    timeline: 'Jun 2021 to Sep 2024 (3+ years)',
    publishedAt: '2024-09-01',
    pinned: true,
    featured: true,
    technologies: [
      'React',
      'React Native',
      'TypeScript',
      'Storybook',
      'Style Dictionary',
      'Design Tokens',
      'WCAG 2.1 AA',
      'Figma Variables',
      'GitHub Actions',
    ],
    tags: ['React', 'Design Tokens', 'Storybook'],
  },
  {
    slug: 'hailstorm',
    route: '/work/hailstorm',
    title: 'Hailstorm Design System',
    cardTitle: 'Hailstorm Design System',
    category: 'DESIGN SYSTEMS',
    categoryColor: 'purple',
    summary:
      "A fork I maintain of Abusix's Hailstorm design system, moved to React 19, Tailwind v4 tokens, and Storybook 10 with WCAG 2.2 AA keyboard and focus defaults.",
    description:
      "My fork of Abusix's Hailstorm design system, rebuilt on React 19, Tailwind v4 tokens, and Storybook 10, with tests in Vitest, Testing Library, and Playwright. The component APIs stay the same.",
    role: 'Design Systems Engineer, Open Source Modernization',
    timeline: '2025 to present',
    publishedAt: '2025-11-01',
    technologies: [
      'React 19',
      'TypeScript',
      'Tailwind CSS v4',
      'Storybook 10',
      'Headless UI',
      'WCAG 2.2',
      'Vitest',
      'Testing Library',
      'Playwright',
    ],
    tags: ['Design Tokens', 'Storybook', 'Accessibility'],
  },
  {
    slug: 'figmavars-hooks',
    route: '/work/figmavars-hooks',
    title: 'FigmaVars Hooks',
    cardTitle: 'FigmaVars Hooks',
    category: 'DEVELOPER TOOLS',
    categoryColor: 'cyan',
    summary:
      'Typed React 19 hooks and a CLI that keep React apps in sync with the Figma Variables REST API. 100% test coverage.',
    description:
      'Typed React 19 hooks and a CLI for the official Figma Variables REST API, so React apps stay in sync with Figma. It has 100% test coverage and is where Primitree started.',
    role: 'Creator & Maintainer',
    timeline: '2024 to present',
    publishedAt: '2024-12-01',
    pinned: true,
    openSource: true,
    technologies: [
      'React 19',
      'TypeScript',
      'Figma REST API',
      'Vitest',
      'Node.js',
      'CLI',
      'npm',
    ],
    tags: ['React 19', 'TypeScript', 'Figma API'],
  },
  {
    slug: 'primitree',
    route: '/work/primitree',
    title: 'Primitree',
    cardTitle: 'Primitree',
    category: 'DEVELOPER TOOLS',
    categoryColor: 'cyan',
    summary:
      'Stops a build when a design token breaks the rules. Figma-export diffs that preserve identity, and DTCG, CSS, Tailwind, and TypeScript output from one pipeline.',
    description:
      "Stops a build when a design token breaks the rules, before the mistake ships. A DTCG token pipeline that checks a design system's token architecture in the build. Six packages cover a CLI, a token graph, emitters for CSS, Tailwind, and TypeScript, React hooks, and an MCP server agents can use to query and diff tokens.",
    role: 'Creator & Maintainer',
    timeline: '2025 to present',
    publishedAt: '2026-08-25',
    featured: true,
    openSource: true,
    technologies: [
      'TypeScript',
      'DTCG 2025.10',
      'Node.js 24',
      'Turborepo',
      'Figma Variables API',
      'MCP',
      'React 19',
    ],
    tags: ['Design Tokens', 'TypeScript', 'CLI'],
  },
  {
    slug: 'glucoseiq',
    route: '/work/glucoseiq',
    title: 'GlucoseIQ',
    cardTitle: 'GlucoseIQ',
    category: 'HEALTH TECH',
    categoryColor: 'pink',
    summary:
      'The data layer for glucose products: 17 clinical metrics, device connectors, FHIR interop, design tokens, React hooks, and SVG charts over a zero-dependency core.',
    description:
      'A TypeScript data layer for glucose products: CGM analytics, design tokens, React hooks, SVG charts, test fixtures, and a CLI, with docs that run the library to draw their own report.',
    role: 'Creator & Maintainer',
    timeline: '2025 to present',
    publishedAt: '2026-07-28',
    featured: true,
    openSource: true,
    technologies: [
      'TypeScript',
      'Node.js 24',
      'React 19',
      'Design Tokens',
      'SVG',
      'FHIR',
      'Vitest',
      'Turborepo',
    ],
    tags: ['TypeScript', 'Health Tech', 'npm'],
  },
  {
    slug: 'a11y-companion',
    route: '/work/a11y-companion',
    title: 'a11y Companion',
    cardTitle: 'a11y Companion',
    category: 'ACCESSIBILITY',
    categoryColor: 'green',
    summary:
      'A Figma and FigJam widget for working through accessibility checks on the canvas, next to the design. v3.0.0 adds three on-canvas audits, live contrast inspection, Dev Mode annotations, and sign-offs tied to evidence.',
    description:
      'Accessibility review for Figma and FigJam that stays on the canvas. v3.0.0 pairs The A11Y Project Checklist with live contrast inspection, three on-canvas audits, Dev Mode annotations, and sign-offs tied to evidence. A Canvas Record keeps the results with the file.',
    role: 'Creator & Maintainer',
    timeline: '2023 to present',
    publishedAt: '2026-07-12',
    featured: true,
    openSource: true,
    technologies: [
      'Figma Widget API',
      'TypeScript',
      'WCAG 2.2',
      'TanStack Start',
      'Design Tokens',
      'Accessibility',
    ],
    tags: ['Figma Widget', 'WCAG 2.2', 'Accessibility'],
  },
  {
    slug: 'diabetic-utils',
    route: '/work/diabetic-utils',
    title: 'Diabetic Utils',
    cardTitle: 'Diabetic Utils',
    category: 'HEALTH TECH',
    categoryColor: 'pink',
    summary:
      "TypeScript library for glucose, A1C, and TIR calculations, with 100% test coverage. It shows up in Google's AI Overview for diabetes developer tools.",
    description:
      "TypeScript library for glucose, A1C, and Time in Range (TIR) calculations, tested to 100% coverage. It shows up in Google's AI Overview for diabetes developer tools.",
    role: 'Creator & Maintainer',
    timeline: '2023 to present',
    publishedAt: '2023-10-01',
    openSource: true,
    technologies: [
      'TypeScript',
      'Vitest',
      'npm',
      'Open Source',
      'Clinical Algorithms',
      'HealthKit',
    ],
    tags: ['TypeScript', 'npm', 'Health Tech'],
  },
  {
    slug: 'variable-design-standard',
    route: '/work/variable-design-standard',
    title: 'Variable Design Standard',
    cardTitle: 'Variable Design Standard',
    category: 'STANDARDS',
    categoryColor: 'orange',
    summary:
      'An open spec I wrote for governing design variables on DTCG 2025.10, so tokens can move between tools and stay under version control.',
    description:
      'An independent open spec for governing design variables and keeping them in sync across tools, built on DTCG 2025.10. It covers three layers, naming rules, reference validation, mode consistency, and breaking-change detection.',
    role: 'Specification Author',
    timeline: '2024 to present',
    publishedAt: '2024-10-01',
    featured: true,
    openSource: true,
    technologies: [
      'JSON Schema',
      'DTCG Spec',
      'Design Tokens',
      'Version Control',
      'Cross-Tool Integration',
      'Governance Models',
    ],
    tags: ['Specification', 'Design Tokens', 'W3C'],
  },
  {
    slug: 'skydio',
    route: '/work/skydio',
    title: 'Skydio Autonomy Widget',
    cardTitle: 'Skydio Autonomy Widget',
    category: 'CONSULTING',
    categoryColor: 'yellow',
    summary:
      "A configuration-driven React widget for Skydio's drone mission controls, documented in a public Storybook and shipped in a Skydio software release. I also trained their product and engineering teams on its patterns.",
    description:
      "Built a React mission-control widget in Skydio's Rivit design language. One typed config file drives four mission types and 15+ mission actions, and the widget runs on its own state or on state the host app passes in.",
    role: 'Frontend Consultant · Component Architecture & Storybook',
    timeline: '2025 (Contract)',
    publishedAt: '2024-05-01',
    featured: true,
    technologies: [
      'React',
      'TypeScript',
      'Storybook',
      'Tailwind CSS',
      'Vite',
      'Vitest',
      'Chromatic',
      'Config-Driven UI',
    ],
    tags: ['React', 'Storybook', 'Consulting'],
  },
]

const publishedTimestamp = (project: ProjectMeta) =>
  project.publishedAt ? new Date(project.publishedAt).getTime() : 0

const SELECTED_PROJECT_ORDER = ['primitree', 'skydio', 'aurora-gm', 'a11y-companion', 'glucoseiq']
const selectedRank = (slug: string) => {
  const index = SELECTED_PROJECT_ORDER.indexOf(slug)
  return index === -1 ? SELECTED_PROJECT_ORDER.length : index
}

/** Shared by the Work index and previous/next case-study navigation. */
export const PROJECTS_IN_DISPLAY_ORDER = [...PROJECTS].sort((a, b) => {
  const priority = selectedRank(a.slug) - selectedRank(b.slug)
  return priority || publishedTimestamp(b) - publishedTimestamp(a)
})

export const PROJECTS_BY_ROUTE = PROJECTS.reduce<Record<string, ProjectMeta>>(
  (acc, project) => {
    acc[project.route] = project
    return acc
  },
  {},
)

export const PROJECTS_BY_SLUG = PROJECTS.reduce<Record<string, ProjectMeta>>(
  (acc, project) => {
    acc[project.slug] = project
    return acc
  },
  {},
)

export function getProjectBySlug(slug: string): ProjectMeta {
  const project = PROJECTS_BY_SLUG[slug]
  if (!project) {
    throw new Error(`Unknown project slug: ${slug}`)
  }
  return project
}
