export const MATCH_STEPS = [
  { id: 'read-job', label: 'Reading job description' },
  { id: 'identify-role', label: 'Identifying role focus' },
  { id: 'extract-requirements', label: 'Extracting requirements' },
  { id: 'check-evidence', label: 'Checking portfolio evidence' },
  { id: 'compose-surface', label: 'Scoring fit & composing surface' },
] as const

export type MatchStepId = (typeof MATCH_STEPS)[number]['id']
