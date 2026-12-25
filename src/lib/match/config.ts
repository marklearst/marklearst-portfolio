/** One model name for the matcher. Change it here and nowhere else. */
export const MATCH_MODEL = 'nvidia/nemotron-3.5-lightning-free'

/** Core needs weigh most. A must-have label on a generic line does not make it core. */
export const MATCH_WEIGHTS = {
  core: 4,
  standard: 2,
  niceToHave: 1,
} as const

/** Close skills can add at most half credit, and only to the potential number. */
export const POTENTIAL_CREDIT = 0.5

export const MATCH_LIMITS = {
  maxChars: 20_000,
  maxFileBytes: 2_000_000,
  maxModelRequirements: 24,
  maxOutputTokens: 1_600,
  timeoutMs: 20_000,
  rateLimitWindowMs: 10 * 60_000,
  rateLimitMax: 12,
} as const

export const MATCH_CATALOG_ID = 'https://marklearst.com/catalogs/match/v1/catalog.json'
export const MATCH_SURFACE_ID = 'job-match'
export const A2UI_EVENT_NAME = 'a2ui'
