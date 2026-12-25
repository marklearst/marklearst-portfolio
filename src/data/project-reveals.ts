export interface ProjectRevealPair {
  behindSrc: string
  rest: number
  frontLabel: string
  behindLabel: string
  behindDetail: string
}

/** Home-only image pairs. A second project can be added here later. */
export const PROJECT_REVEALS: Partial<Record<string, ProjectRevealPair>> = {
  skydio: {
    behindSrc: '/images/skydio-config-explorer.jpg',
    rest: 84,
    frontLabel: 'Orbit Mode story',
    behindLabel: 'Architecture page',
    behindDetail: 'ACTION_CONFIGS open on waypoint-mission',
  },
}
