export type EvidenceKind = 'case-study' | 'demo' | 'code' | 'article' | 'page'

export interface EvidenceItem {
  id: string
  title: string
  claim: string
  href: string
  source: string
  kind: EvidenceKind
  terms: readonly string[]
  /** Skill ids this claim actually shows on the linked page. */
  shows: readonly string[]
  openSource?: boolean
}

/**
 * Published work only. Each claim is taken from a page already in this repo.
 * Aurora facts come from commit 585a4d5, with the job title as corrected on main.
 */
export const EVIDENCE: readonly EvidenceItem[] = [
  {
    id: 'aurora-system',
    title: 'Aurora Design System',
    claim:
      "I led design and implementation of GM's cross-brand React design system for Chevrolet, Buick, GMC, and Cadillac, as Senior Design Technologist and Design Systems Lead.",
    href: '/work/aurora-gm',
    source: 'Aurora case study, facts from the 585a4d5 revision',
    kind: 'case-study',
    terms: [
      'design system',
      'design systems',
      'react',
      'react native',
      'component library',
      'multi brand',
      'multi-brand',
      'theming',
      'gm',
    ],
    shows: ['design-system', 'react', 'react-native', 'component-library', 'theming'],
  },
  {
    id: 'aurora-tokens',
    title: 'Aurora token workflow',
    claim:
      'I built token-based theming so 60% of Aurora components could be shared across four brands, and I synced tokens from Figma Variables through Style Dictionary into React and React Native.',
    href: '/work/aurora-gm',
    source: 'Aurora case study, facts from the 585a4d5 revision',
    kind: 'case-study',
    terms: [
      'design tokens',
      'tokens',
      'style dictionary',
      'figma variables',
      'theming',
      'token',
      'semantic tokens',
    ],
    shows: ['design-tokens', 'theming', 'figma-variables', 'style-dictionary', 'react', 'react-native'],
  },
  {
    id: 'aurora-a11y',
    title: 'Aurora accessibility review',
    claim:
      'Aurora targeted WCAG 2.1 AA. Component review covered ARIA, semantic HTML, keyboard and focus, NVDA and JAWS, 4.5:1 text contrast, and automated accessibility checks in CI.',
    href: '/work/aurora-gm',
    source: 'Aurora case study, facts from the 585a4d5 revision',
    kind: 'case-study',
    terms: [
      'wcag',
      'wcag 2.1',
      'accessibility',
      'a11y',
      'aria',
      'keyboard',
      'screen reader',
      'nvda',
      'jaws',
      'contrast',
    ],
    shows: ['wcag-21', 'accessibility', 'aria', 'keyboard', 'screen-reader'],
  },
  {
    id: 'aurora-adoption',
    title: 'Aurora adoption',
    claim:
      'I trained 50+ engineers and designers on Aurora. The published case study records about 40% less onboarding time and a 30% increase in release velocity.',
    href: '/work/aurora-gm',
    source: 'Aurora case study, facts from the 585a4d5 revision',
    kind: 'case-study',
    terms: ['training', 'workshops', 'adoption', 'mentoring'],
    shows: ['training'],
  },
  {
    id: 'aurora-docs',
    title: 'Aurora documentation',
    claim: 'The Aurora design system documentation is published on zeroheight.',
    href: 'https://zeroheight.com/8ee82a8f9/v/0/p/64b823-whats-new',
    source: 'Aurora case study link',
    kind: 'demo',
    terms: ['zeroheight', 'design system documentation', 'aurora'],
    shows: ['design-system'],
  },
  {
    id: 'primitree',
    title: 'Primitree',
    claim:
      'Primitree is a DTCG 2025.10 token pipeline that checks architecture rules and writes CSS, Tailwind, and TypeScript. This site is built with it.',
    href: '/work/primitree',
    source: 'Primitree case study',
    kind: 'case-study',
    terms: [
      'primitree',
      'design tokens',
      'dtcg',
      'token pipeline',
      'typescript',
      'css',
      'tailwind',
      'cli',
      'mcp',
      'node',
    ],
    shows: ['design-tokens', 'dtcg', 'typescript', 'css', 'tailwind', 'node', 'typography', 'theming', 'developer-tools', 'testing', 'mcp', 'ai'],
    openSource: true,
  },
  {
    id: 'primitree-code',
    title: 'Primitree source',
    claim: 'Primitree is published on GitHub and npm.',
    href: 'https://github.com/marklearst/primitree',
    source: 'Primitree case study link',
    kind: 'code',
    terms: ['open source', 'github', 'npm', 'primitree'],
    shows: ['design-tokens', 'portfolio'],
    openSource: true,
  },
  {
    id: 'system',
    title: 'Live token graph',
    claim: 'The /system page shows this portfolio’s real Primitree token graph, including architecture checks.',
    href: '/system',
    source: 'System page',
    kind: 'demo',
    terms: ['design tokens', 'token graph', 'primitree', 'inspector'],
    shows: ['design-tokens', 'typography', 'portfolio'],
    openSource: true,
  },
  {
    id: 'a11y-companion',
    title: 'a11y Companion',
    claim:
      'a11y Companion is a Figma and FigJam widget for accessibility review on the canvas, with WCAG 2.2 checks, contrast inspection, and evidence-bound sign-off.',
    href: '/work/a11y-companion',
    source: 'a11y Companion case study',
    kind: 'case-study',
    terms: [
      'figma',
      'figjam',
      'accessibility',
      'wcag',
      'wcag 2.2',
      'contrast',
      'a11y',
      'design review',
    ],
    shows: ['figma', 'accessibility', 'wcag-22', 'wcag', 'handoff', 'figma-plugins', 'developer-tools', 'testing'],
    openSource: true,
  },
  {
    id: 'a11y-figma',
    title: 'a11y Companion on Figma Community',
    claim: 'a11y Companion is published on Figma Community.',
    href: 'https://www.figma.com/community/widget/1509302611418259130/a11y-companion',
    source: 'a11y Companion case study link',
    kind: 'demo',
    terms: ['figma widget', 'figma community', 'a11y companion'],
    shows: ['figma', 'accessibility'],
    openSource: true,
  },
  {
    id: 'glucoseiq',
    title: 'GlucoseIQ',
    claim:
      'GlucoseIQ is a TypeScript data layer for glucose products: clinical metrics, FHIR interop, design tokens, React hooks, and SVG charts, with a zero-dependency core.',
    href: '/work/glucoseiq',
    source: 'GlucoseIQ case study',
    kind: 'case-study',
    terms: ['typescript', 'react', 'fhir', 'svg', 'design tokens', 'health', 'glucose', 'cli'],
    shows: ['typescript', 'react', 'fhir', 'design-tokens', 'glucose', 'data-visualization'],
    openSource: true,
  },
  {
    id: 'glucoseiq-docs',
    title: 'GlucoseIQ documentation',
    claim: 'GlucoseIQ documentation runs the library in the browser.',
    href: 'https://glucoseiq.dev',
    source: 'GlucoseIQ case study link',
    kind: 'demo',
    terms: ['glucoseiq', 'documentation', 'live demo'],
    shows: ['glucose'],
    openSource: true,
  },
  {
    id: 'skydio',
    title: 'Skydio Autonomy Widget',
    claim:
      "I built a React mission-control widget in Skydio's Rivit design language. One typed config drives four mission types, and the work shipped in a Skydio software release.",
    href: '/work/skydio',
    source: 'Skydio case study',
    kind: 'case-study',
    terms: [
      'react',
      'typescript',
      'storybook',
      'tailwind',
      'vitest',
      'chromatic',
      'config driven',
      'component architecture',
    ],
    shows: ['react', 'typescript', 'storybook', 'tailwind', 'vitest', 'vite', 'browser-prototyping', 'b2b'],
  },
  {
    id: 'skydio-storybook',
    title: 'Skydio Storybook',
    claim: 'The Skydio widget is documented in a public Storybook, with accessibility checks that fail the run.',
    href: 'https://skydio-autonomy-widget.vercel.app/',
    source: 'Skydio case study link',
    kind: 'demo',
    terms: ['storybook', 'skydio', 'live demo'],
    shows: ['storybook'],
  },
  {
    id: 'hailstorm',
    title: 'Hailstorm Design System',
    claim:
      "I maintain a fork of Abusix's Hailstorm design system on React 19, Tailwind v4 tokens, and Storybook 10, with WCAG 2.2 AA keyboard and focus defaults.",
    href: '/work/hailstorm',
    source: 'Hailstorm case study',
    kind: 'case-study',
    terms: [
      'design system',
      'react 19',
      'react',
      'typescript',
      'tailwind',
      'storybook',
      'wcag 2.2',
      'playwright',
      'vitest',
      'testing library',
    ],
    shows: ['design-system', 'component-library', 'design-tokens', 'react', 'typescript', 'tailwind', 'storybook', 'wcag-22', 'keyboard', 'playwright', 'vitest', 'testing-library', 'unit-tests', 'testing', 'vite', 'responsive', 'b2b', 'web-performance'],
    openSource: true,
  },
  {
    id: 'hailstorm-code',
    title: 'Hailstorm source',
    claim: 'The Hailstorm fork is published on GitHub.',
    href: 'https://github.com/marklearst/hailstorm',
    source: 'Hailstorm case study link',
    kind: 'code',
    terms: ['hailstorm', 'github', 'open source'],
    shows: ['design-system', 'portfolio'],
    openSource: true,
  },
  {
    id: 'figmavars',
    title: 'FigmaVars Hooks',
    claim:
      'FigmaVars Hooks are typed React 19 hooks and a CLI for the official Figma Variables REST API, with 100% test coverage.',
    href: '/work/figmavars-hooks',
    source: 'FigmaVars Hooks case study',
    kind: 'case-study',
    terms: ['react 19', 'react', 'typescript', 'figma', 'figma variables', 'cli', 'vitest', 'hooks'],
    shows: ['react', 'typescript', 'figma', 'figma-variables', 'vitest', 'figma-plugins', 'developer-tools'],
    openSource: true,
  },
  {
    id: 'vds',
    title: 'Variable Design Standard',
    claim:
      'I wrote the Variable Design Standard, an open spec for governing design variables on DTCG 2025.10, with three layers, naming rules, and breaking-change detection.',
    href: '/work/variable-design-standard',
    source: 'Variable Design Standard case study',
    kind: 'case-study',
    terms: [
      'design tokens',
      'dtcg',
      'governance',
      'json schema',
      'versioning',
      'variable design standard',
      'w3c',
    ],
    shows: ['design-tokens', 'dtcg'],
    openSource: true,
  },
  {
    id: 'diabetic-utils',
    title: 'Diabetic Utils',
    claim:
      'Diabetic Utils is a TypeScript library for glucose, A1C, and Time in Range calculations, tested to 100% coverage.',
    href: '/work/diabetic-utils',
    source: 'Diabetic Utils case study',
    kind: 'case-study',
    terms: ['typescript', 'vitest', 'npm', 'testing', 'health'],
    shows: ['typescript', 'vitest', 'glucose'],
    openSource: true,
  },
  {
    id: 'about-frontend',
    title: 'Frontend practice',
    claim:
      "The About page lists React 19, TypeScript, Next.js, and GraphQL. It says I design component APIs around composition, slots, and headless patterns, and that I've worked with Radix UI and shadcn/ui.",
    href: '/about',
    source: 'About page',
    kind: 'page',
    terms: [
      'react',
      'react 19',
      'typescript',
      'next.js',
      'nextjs',
      'graphql',
      'radix',
      'radix ui',
      'shadcn',
      'shadcn/ui',
      'component api',
      'frontend',
    ],
    shows: ['react', 'typescript', 'nextjs', 'graphql', 'radix', 'shadcn', 'component-library', 'component-docs', 'css-modules', 'web-performance'],
  },
  {
    id: 'about-a11y',
    title: 'Accessibility practice',
    claim:
      'The About page says I build to WCAG 2.2 AA with semantic HTML first, then test with Axe, the keyboard, and VoiceOver.',
    href: '/about',
    source: 'About page',
    kind: 'page',
    terms: ['wcag 2.2', 'wcag', 'accessibility', 'axe', 'voiceover', 'keyboard'],
    shows: ['wcag-22', 'wcag', 'accessibility', 'keyboard', 'screen-reader', 'html'],
  },
  {
    id: 'about-testing',
    title: 'Testing practice',
    claim:
      'The About page lists component tests in Playwright, React Testing Library, Vitest, and Jest, plus visual regression and CI gates.',
    href: '/about',
    source: 'About page',
    kind: 'page',
    terms: ['playwright', 'testing library', 'vitest', 'jest', 'testing', 'ci', 'visual regression'],
    shows: ['playwright', 'testing-library', 'vitest', 'jest', 'unit-tests', 'testing'],
  },
  {
    id: 'ai-review-queue',
    title: 'AI review queue',
    claim:
      'The AI review queue is a sample expense table. You can select rows, filter and sort them, run bulk accept or dismiss, and accept, edit, or dismiss a simulated suggestion that shows its source and a confidence number.',
    href: '/artifacts/ai-review-queue',
    source: 'AI review queue article',
    kind: 'demo',
    terms: ['data table', 'selection', 'filter', 'sort', 'bulk actions', 'ai review', 'review queue'],
    shows: ['data-table', 'row-selection', 'filter', 'sort', 'filter-sort', 'bulk-actions', 'ai-review', 'ai-products', 'ai'],
  },
  {
    id: 'agentic-workflows',
    title: 'Agentic workflows',
    claim:
      'I wrote about splitting UI work between Claude Code and Cursor, with project rules and the scripts I use most.',
    href: '/artifacts/agentic-workflows',
    source: 'Agentic workflows article',
    kind: 'article',
    terms: ['claude', 'cursor', 'ai', 'mcp', 'agent', 'workflow'],
    shows: ['mcp', 'specs', 'ai'],
  },
  {
    id: 'terminal-motion',
    title: 'Terminal navigation motion',
    claim:
      'Page transitions use the Web Animations API, and reduced motion skips the fade.',
    href: '/artifacts/terminal-navigation',
    source: 'Terminal navigation article',
    kind: 'article',
    terms: ['motion', 'animation', 'web animations', 'reduced motion'],
    shows: ['motion'],
  },
  {
    id: 'interruptible-motion',
    title: 'Grab it halfway',
    claim:
      'Two sheets open from one press. One uses a CSS transition. The other uses a spring that keeps its speed when reversed or grabbed halfway, and a throw picks the end it was heading for.',
    href: '/artifacts/interruptible-motion',
    source: 'Grab it halfway article',
    kind: 'demo',
    terms: ['interruptible motion', 'spring', 'css transition', 'gesture', 'reduced motion'],
    shows: ['motion', 'browser-prototyping'],
  },
  {
    id: 'same-parts-three-brands',
    title: 'Same parts, three brands',
    claim:
      'One booking screen runs three invented businesses through token swaps only, keeping form state intact while enforcing 4.5:1 ink contrast, 3:1 focus ring contrast, and 44px targets.',
    href: '/artifacts/same-parts-three-brands',
    source: 'Same parts, three brands article',
    kind: 'demo',
    terms: ['design tokens', 'theming', 'multi-brand', 'contrast', 'wcag', 'accessibility'],
    shows: ['design-tokens', 'theming', 'accessibility', 'typography', 'responsive', 'browser-prototyping'],
  },
]

export const EVIDENCE_BY_ID = Object.fromEntries(EVIDENCE.map((item) => [item.id, item])) as Record<
  string,
  EvidenceItem
>

export const EVIDENCE_HREFS = new Set(EVIDENCE.map((item) => item.href))

export function isEvidenceHref(href: string): boolean {
  return EVIDENCE_HREFS.has(href)
}
