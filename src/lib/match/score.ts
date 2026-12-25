import { EVIDENCE, type EvidenceItem } from '../../data/evidence'
import type { ExtractedRequirement, MatchScore, MatchStatus, ScoredRequirement } from './types'
import { extractNamedSkills, skillLabel } from './skills'

export const REQUIRED_WEIGHT = 2
export const PREFERRED_WEIGHT = 1

const STATUS_VALUE: Record<MatchStatus, number> = {
  backed: 1,
  partial: 0.5,
  missing: 0,
}

/** Skills the site shows only as related work, not as the same job duty. */
const RELATED_ONLY = new Set(['glucose'])

function showsSkill(item: EvidenceItem, skillId: string): boolean {
  if (RELATED_ONLY.has(skillId)) return false
  if (item.shows.includes(skillId)) return true
  if (skillId === 'wcag' && (item.shows.includes('wcag-21') || item.shows.includes('wcag-22'))) return true
  return false
}

function relatedSkill(item: EvidenceItem, skillId: string): boolean {
  if (RELATED_ONLY.has(skillId) && item.shows.includes(skillId)) return true
  return skillId === 'wcag-22' && item.shows.includes('wcag-21') && !item.shows.includes('wcag-22')
}

function betterItem(current: EvidenceItem | null, candidate: EvidenceItem, covered: number, currentCovered: number): boolean {
  if (!current) return true
  if (covered !== currentCovered) return covered > currentCovered
  if (Boolean(candidate.openSource) !== Boolean(current.openSource)) return Boolean(candidate.openSource)
  return candidate.id < current.id
}

function bestItemFor(skillIds: readonly string[], related: boolean): EvidenceItem | null {
  let best: EvidenceItem | null = null
  let bestCovered = 0
  for (const item of EVIDENCE) {
    const covered = skillIds.filter((id) => (related ? relatedSkill(item, id) || showsSkill(item, id) : showsSkill(item, id))).length
    if (covered === 0) continue
    if (betterItem(best, item, covered, bestCovered)) {
      best = item
      bestCovered = covered
    }
  }
  return best
}

export function matchRequirement(requirement: ExtractedRequirement, index: number): ScoredRequirement {
  const skills = extractNamedSkills(requirement.text)
  const shown = skills.filter((id) => EVIDENCE.some((item) => showsSkill(item, id)))
  const related = skills.filter((id) => !shown.includes(id) && EVIDENCE.some((item) => relatedSkill(item, id)))
  const covering = skills.length > 0 ? bestItemFor(skills, false) : null
  const coversAll = Boolean(covering && skills.every((id) => showsSkill(covering, id)))

  let status: MatchStatus = 'missing'
  if (skills.length === 0) status = 'missing'
  else if (coversAll) status = 'backed'
  else if (shown.length > 0 || related.length > 0) status = 'partial'

  const evidence =
    status === 'missing' ? null : covering && shown.length > 0 ? bestItemFor(shown, false) : bestItemFor(related, true)
  const uncovered = evidence ? skills.filter((id) => !showsSkill(evidence, id) && !relatedSkill(evidence, id)) : skills
  const missingLabels = uncovered.map(skillLabel)
  const shownLabels = evidence ? skills.filter((id) => showsSkill(evidence, id)).map(skillLabel) : []

  let reason = 'This site does not show published work for that requirement.'
  if (status === 'backed' && evidence) {
    reason = evidence.claim
  } else if (status === 'partial' && evidence) {
    const missingText = missingLabels.length > 0 ? ` Not shown: ${missingLabels.join(', ')}.` : ''
    const shownText = shownLabels.length > 0 ? ` Shown: ${shownLabels.join(', ')}.` : ''
    reason = `Related published work: ${evidence.claim}${shownText}${missingText}`
  }

  if (!evidence || status === 'missing') {
    return {
      id: `req-${index + 1}`,
      text: requirement.text,
      kind: requirement.kind,
      status: 'missing',
      reason,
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
    reason,
    evidenceId: evidence.id,
    href: evidence.href,
    evidenceTitle: evidence.title,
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
