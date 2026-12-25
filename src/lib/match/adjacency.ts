/** Close skills. Each entry names the published evidence it rests on. */
export const ADJACENCY = [
  {
    skill: 'vue',
    evidenceId: 'about-frontend',
    reason: 'The About page lists React component work, which is close to Vue.',
  },
  {
    skill: 'angular',
    evidenceId: 'about-frontend',
    reason: 'The About page lists React component work, which is close to Angular.',
  },
  {
    skill: 'svelte',
    evidenceId: 'about-frontend',
    reason: 'The About page lists React component work, which is close to Svelte.',
  },
  {
    skill: 'nuxt',
    evidenceId: 'about-frontend',
    reason: 'The About page lists Next.js, which is close to Nuxt.',
  },
  {
    skill: 'swiftui',
    evidenceId: 'aurora-system',
    reason: 'The Aurora page shows React Native, which is close to SwiftUI.',
  },
  {
    skill: 'msw',
    evidenceId: 'about-testing',
    reason: 'The About page lists Testing Library and Vitest, which are close to MSW tests.',
  },
  {
    skill: 'shadcn',
    evidenceId: 'hailstorm',
    reason: 'Hailstorm is an accessible React component library, which is close to shadcn/ui.',
  },
  {
    skill: 'radix',
    evidenceId: 'about-frontend',
    reason: 'The About page describes headless component APIs, which are close to Radix.',
  },
  {
    skill: 'turborepo',
    evidenceId: 'skydio',
    reason: 'The Skydio page says the widget builds in a pnpm workspace, which is close to Turborepo.',
  },
  {
    skill: 'monorepo',
    evidenceId: 'skydio',
    reason: 'The Skydio page says the widget builds in a pnpm workspace, which is close to monorepo work.',
  },
  {
    skill: 'mentoring',
    evidenceId: 'aurora-adoption',
    reason: 'The Aurora page says I trained engineers and designers, which is close to mentoring.',
  },
  {
    skill: 'roadmap',
    evidenceId: 'agentic-workflows',
    reason: 'The agentic workflows page shows writing a spec before building, which is close to roadmap work.',
  },
  {
    skill: 'prioritization',
    evidenceId: 'agentic-workflows',
    reason: 'The agentic workflows page shows reviewing a spec before implementation, which is close to prioritization.',
  },
  {
    skill: 'webpack',
    evidenceId: 'hailstorm',
    reason: 'Hailstorm local development runs on Vite, which is close to other frontend bundlers.',
  },
  {
    skill: 'javascript',
    evidenceId: 'about-frontend',
    reason: 'The About page lists TypeScript, which is close to JavaScript work.',
  },
  {
    skill: 'jquery',
    evidenceId: 'about-frontend',
    reason: 'The About page lists React and TypeScript, which are close to earlier JavaScript UI libraries.',
  },
] as const
