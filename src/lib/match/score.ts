import { EVIDENCE, type EvidenceItem } from '../../data/evidence'
import type { ExtractedRequirement, MatchScore, MatchStatus, ScoredRequirement, SkillEvidence } from './types'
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

const CONVERSATION =
  /\b(collaborat\w*|partner with|work(?:ing)? with (?:pms?|product managers?|designers?|engineers?)|contribute to strategy|strategy discussions?|pragmatic trade-?offs?|stakeholder|cross-functional)\b/i

function showsSkill(item: EvidenceItem, skillId: string): boolean {
  if (RELATED_ONLY.has(skillId)) return false
  if (item.shows.includes(skillId)) return true
  if (skillId === 'wcag' && (item.shows.includes('wcag-21') || item.shows.includes('wcag-22'))) return true
  if (skillId === 'filter-sort' && item.shows.includes('filter') && item.shows.includes('sort')) return true
  return false
}

function relatedSkill(item: EvidenceItem, skillId: string): boolean {
  if (RELATED_ONLY.has(skillId) && item.shows.includes(skillId)) return true
  return skillId === 'wcag-22' && item.shows.includes('wcag-21') && !item.shows.includes('wcag-22')
}

function betterItem(current: EvidenceItem | null, candidate: EvidenceItem): boolean {
  if (!current) return true
  if (Boolean(candidate.openSource) !== Boolean(current.openSource)) return Boolean(candidate.openSource)
  return candidate.id < current.id
}

function bestItemForSkill(skillId: string, related: boolean): EvidenceItem | null {
  let best: EvidenceItem | null = null
  for (const item of EVIDENCE) {
    const hit = related ? relatedSkill(item, skillId) || showsSkill(item, skillId) : showsSkill(item, skillId)
    if (!hit) continue
    if (betterItem(best, item)) best = item
  }
  return best
}

export function isConversationDuty(text: string): boolean {
  if (extractNamedSkills(text).length > 0) return false
  if (/\b(licen[cs]e|certified|certification|degree|react|typescript|kubernetes|python|swift)\b/i.test(text)) return false
  return CONVERSATION.test(text)
}

export function matchRequirement(requirement: ExtractedRequirement, index: number): ScoredRequirement {
  if (isConversationDuty(requirement.text)) {
    return {
      id: `req-${index + 1}`,
      text: requirement.text,
      kind: requirement.kind,
      status: 'missing',
      reason: 'A portfolio page cannot show this. It is better covered in a conversation, and it is not part of the percentage.',
      evidenceId: null,
      href: null,
      evidenceTitle: null,
      conversation: true,
      skills: [],
    }
  }

  const skills = extractNamedSkills(requirement.text)
  const skillRows: SkillEvidence[] = skills.map((id) => {
    const shownItem = bestItemForSkill(id, false)
    const relatedItem = shownItem ? null : bestItemForSkill(id, true)
    const item = shownItem ?? relatedItem
    return {
      id,
      skill: skillLabel(id),
      shown: Boolean(shownItem),
      evidenceTitle: item?.title ?? null,
      href: item?.href ?? null,
    }
  })

  const shown = skillRows.filter((row) => row.shown)
  const related = skills.filter((id, i) => !skillRows[i].shown && bestItemForSkill(id, true))
  let status: MatchStatus = 'missing'
  if (skills.length === 0) status = 'missing'
  else if (shown.length === skills.length) status = 'backed'
  else if (shown.length > 0 || related.length > 0) status = 'partial'

  const primary = shown[0] ? bestItemForSkill(skills[skillRows.findIndex((row) => row.shown)], false) : related[0] ? bestItemForSkill(related[0], true) : null

  const shownText = skillRows
    .filter((row) => row.shown && row.evidenceTitle)
    .map((row) => `${row.skill} (${row.evidenceTitle})`)
    .join('; ')
  const missingText = skillRows
    .filter((row) => !row.shown)
    .map((row) => row.skill)
    .join(', ')

  let reason = 'This site does not show published work for that requirement.'
  if (status === 'backed') {
    reason = shownText ? `Shown: ${shownText}.` : reason
  } else if (status === 'partial') {
    reason = `${shownText ? `Shown: ${shownText}.` : ''}${missingText ? ` Not shown: ${missingText}.` : ''}`.trim()
  } else if (missingText) {
    reason = `Not shown: ${missingText}.`
  }

  if (status === 'missing' || !primary) {
    return {
      id: `req-${index + 1}`,
      text: requirement.text,
      kind: requirement.kind,
      status: 'missing',
      reason,
      evidenceId: null,
      href: null,
      evidenceTitle: null,
      skills: skillRows,
    }
  }

  return {
    id: `req-${index + 1}`,
    text: requirement.text,
    kind: requirement.kind,
    status,
    reason,
    evidenceId: primary.id,
    href: primary.href,
    evidenceTitle: primary.title,
    skills: skillRows,
  }
}

export function scoreRequirements(requirements: ScoredRequirement[]): MatchScore | null {
  const scored = requirements.filter((requirement) => !requirement.conversation)
  if (scored.length === 0) return null
  let earned = 0
  let possible = 0
  for (const requirement of scored) {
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
      'Required items count twice as much as nice-to-haves. A requirement backed by published work counts fully, a partial match counts half, and a gap counts as zero. Working-style lines that a portfolio cannot show are listed separately and do not change this percentage. Years of experience, location, pay, and work authorization are also listed separately.',
  }
}

export function scoreExtracted(requirements: ExtractedRequirement[]): {
  scored: ScoredRequirement[]
  score: MatchScore | null
} {
  const scored = requirements.map((requirement, index) => matchRequirement(requirement, index))
  return { scored, score: scoreRequirements(scored) }
}
