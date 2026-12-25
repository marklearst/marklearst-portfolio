/** Close skills. Each entry names the published evidence it rests on. */
export const ADJACENCY = [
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
    skill: 'mentoring',
    evidenceId: 'aurora-adoption',
    reason: 'The Aurora page says I trained engineers and designers, which is close to mentoring.',
  },
] as const
