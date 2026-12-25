export type RequirementKind = 'required' | 'preferred'
export type Importance = 'core' | 'standard' | 'nice-to-have'
export type RoleFamily =
  | 'frontend'
  | 'design-engineering'
  | 'design-systems'
  | 'product-design'
  | 'product-engineering'
  | 'backend'
  | 'mobile'
  | 'product-management'
  | 'engineering-management'
  | 'other'
export type MatchStatus = 'backed' | 'partial' | 'missing'
export type MatchMode = 'ai' | 'fallback'
export type MatchOutcome = 'matched' | 'empty' | 'non-job' | 'too-large' | 'error'

export interface ExtractedRequirement {
  text: string
  kind: RequirementKind
  importance?: Importance
}

export interface SkillEvidence {
  id: string
  skill: string
  shown: boolean
  evidenceTitle: string | null
  href: string | null
}

export interface ScoredRequirement {
  id: string
  text: string
  kind: RequirementKind
  status: MatchStatus
  reason: string
  evidenceId: string | null
  href: string | null
  evidenceTitle: string | null
  conversation?: boolean
  aside?: boolean
  importance?: Importance
  skills?: SkillEvidence[]
  credit?: number
}

export interface ExcludedItem {
  text: string
  reason: string
}

export interface MatchScore {
  percent: number
  earned: number
  possible: number
  requiredWeight: number
  preferredWeight: number
  potential: number | null
  judged: number
  total: number
  explanation: string
}

export interface MatchResult {
  outcome: MatchOutcome
  mode: MatchMode
  modeNote: string
  requirements: ScoredRequirement[]
  excluded: ExcludedItem[]
  score: MatchScore | null
  message: string
  roleLine?: string
  roleFamily?: RoleFamily
  potentialNotes?: string[]
}
