import { EVIDENCE, type EvidenceItem } from '../../data/evidence'
import type { ExtractedRequirement, MatchScore, MatchStatus, ScoredRequirement } from './types'
import { normalizeTerm } from './text'

export const REQUIRED_WEIGHT = 2
export const PREFERRED_WEIGHT = 1

const STATUS_VALUE: Record<MatchStatus, number> = {
  backed: 1,
  partial: 0.5,
  missing: 0,
}

function tokens(value: string): string[] {
  return normalizeTerm(value)
    .split(' ')
    .filter((token) => token.length > 1)
}

function hasPhrase(haystack: string, phrase: string): boolean {
  if (!phrase) return false
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`(?:^| )${escaped}(?: |$)`).test(haystack)
}

function overlap(requirement: string, item: EvidenceItem): number {
  const haystack = normalizeTerm(`${item.title} ${item.claim} ${item.terms.join(' ')}`)
  const req = normalizeTerm(requirement)
  let hits = 0
  for (const term of item.terms) {
    const needle = normalizeTerm(term)
    if (hasPhrase(req, needle)) hits += needle.includes(' ') ? 2 : 1
  }
  for (const token of tokens(requirement)) {
    if (token.length < 4) continue
    if (hasPhrase(haystack, token)) hits += 0.35
  }
  return hits
}

export function matchRequirement(requirement: ExtractedRequirement, index: number): ScoredRequirement {
  let best: { item: EvidenceItem; score: number } | null = null
  for (const item of EVIDENCE) {
    const score = overlap(requirement.text, item)
    if (!best || score > best.score) best = { item, score }
  }

  const score = best?.score ?? 0
  let status: MatchStatus = 'missing'
  if (score >= 1.6) status = 'backed'
  else if (score >= 0.7) status = 'partial'

  if (!best || status === 'missing') {
    return {
      id: `req-${index + 1}`,
      text: requirement.text,
      kind: requirement.kind,
      status: 'missing',
      reason: 'This site does not show published work for that requirement.',
      evidenceId: null,
      href: null,
      evidenceTitle: null,
    }
  }

  return {
    id: `req-${index + 1}`,
    text: requirement.text,
    kind: requirement.kind,
    status,
    reason:
      status === 'backed'
        ? best.item.claim
        : `Related published work: ${best.item.claim}`,
    evidenceId: best.item.id,
    href: best.item.href,
    evidenceTitle: best.item.title,
  }
}

export function scoreRequirements(requirements: ScoredRequirement[]): MatchScore | null {
  if (requirements.length === 0) return null
  let earned = 0
  let possible = 0
  for (const requirement of requirements) {
    const weight = requirement.kind === 'required' ? REQUIRED_WEIGHT : PREFERRED_WEIGHT
    possible += weight
    earned += weight * STATUS_VALUE[requirement.status]
  }
  const percent = Math.round((earned / possible) * 100)
  return {
    percent,
    earned,
    possible,
    requiredWeight: REQUIRED_WEIGHT,
    preferredWeight: PREFERRED_WEIGHT,
    explanation:
      'Required items count twice as much as nice-to-haves. A requirement backed by published work counts fully, a partial match counts half, and a gap counts as zero. Years of experience, location, pay, and work authorization are listed separately and do not change this percentage.',
  }
}

export function scoreExtracted(requirements: ExtractedRequirement[]): {
  scored: ScoredRequirement[]
  score: MatchScore | null
} {
  const scored = requirements.map((requirement, index) => matchRequirement(requirement, index))
  return { scored, score: scoreRequirements(scored) }
}
