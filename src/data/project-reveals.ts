export interface ProjectRevealPair {
  rest: number
}

/** Home-only reveals. A second project can be added here later. */
export const PROJECT_REVEALS: Partial<Record<string, ProjectRevealPair>> = {
  skydio: { rest: 70 },
}
