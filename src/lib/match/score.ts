import { EVIDENCE, EVIDENCE_BY_ID, type EvidenceItem } from '../../data/evidence'
import { ADJACENCY } from './adjacency'
import { MATCH_WEIGHTS, POTENTIAL_CREDIT } from './config'
import { importanceFor, mergeKey, readRole, type RoleReading } from './role'
import { extractCompanyTerms, extractNamedSkills, GENERIC_TRAITS, looksConcrete, skillLabel, unrecognizedParts } from './skills'
import { normalizeTerm } from './text'
import type { ExtractedRequirement, Importance, MatchScore, MatchStatus, ScoredRequirement, SkillEvidence } from './types'

export const REQUIRED_WEIGHT = MATCH_WEIGHTS.standard
export const PREFERRED_WEIGHT = MATCH_WEIGHTS.niceToHave

const STATUS_VALUE: Record<MatchStatus, number> = {
  backed: 1,
  partial: 0.5,
  missing: 0,
}

const RELATED_ONLY = new Set(['glucose'])
const OTHER_PROFESSION = /\b(nurses?|nursing|patients?|physicians?|clinical charting)\b/i
const LICENCE = /\b(rn license|registered nurse|professional licen[cs]e|bar admission|medical licen[cs]e)\b/i
const NEIGHBOUR: ReadonlySet<string> = new Set([
  'frontend',
  'design-engineering',
  'design-systems',
  'product-design',
  'product-engineering',
  'product-management',
  'mobile',
])

function showsSkill(item: EvidenceItem, skillId: string): boolean {
  if (RELATED_ONLY.has(skillId)) return false
  if (item.shows.includes(skillId)) return true
  if (skillId === 'wcag' && (item.shows.includes('wcag-21') || item.shows.includes('wcag-22'))) return true
  if (skillId === 'filter-sort' && item.shows.includes('filter') && item.shows.includes('sort')) return true
  if (skillId === 'javascript' && (item.shows.includes('typescript') || item.shows.includes('react'))) return true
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

function weightFor(importance: Importance | undefined): number {
  if (importance === 'core') return MATCH_WEIGHTS.core
  if (importance === 'nice-to-have') return MATCH_WEIGHTS.niceToHave
  return MATCH_WEIGHTS.standard
}

interface AlternativeGroup {
  skills: string[]
  leftovers: string[]
}

function parseAlternativeGroups(
  text: string,
  ignoreTerms?: ReadonlySet<string>,
): { groups: AlternativeGroup[]; mandatoryText: string } {
  const ranges: Array<{ start: number; end: number; text: string }> = []

  const parenRe = /\(([^)]*)\)/g
  for (const match of text.matchAll(parenRe)) {
    const inner = match[1] ?? ''
    if (!/(?:\betc\.?|\bor similar|\bor equivalent|\bor\b)/i.test(inner)) continue
    let start = match.index ?? 0
    const end = start + match[0].length
    let segment = inner

    if (/^\s*or\b/i.test(inner)) {
      const before = text.slice(0, start)
      const prevMatch = before.match(/^(?:.*(?:[,;&/\n]|\band\b|\bwith\b|\bin\b|\bof\b|\busing\b)\s+)?([^,;&/\n()]{1,48}?)\s*$/i)
      if (prevMatch && prevMatch[1]) {
        const candidate = prevMatch[1].trim()
        const prevSkills = extractNamedSkills(candidate)
        const prevLeftovers = unrecognizedParts(candidate, ignoreTerms)
        if (prevSkills.length > 0 || prevLeftovers.length > 0) {
          const offset = before.lastIndexOf(prevMatch[1])
          if (offset >= 0) {
            start = offset
            segment = `${candidate} ${inner}`
          }
        }
      }
    }

    ranges.push({ start, end, text: segment })
  }

  const inlineRe = /\b(?:such as|e\.g\.,?|like)\b[^.;\n()]*\bor\b[^.;\n()]*/gi
  for (const match of text.matchAll(inlineRe)) {
    const start = match.index ?? 0
    const end = start + match[0].length
    if (ranges.some((r) => start < r.end && end > r.start)) continue
    ranges.push({ start, end, text: match[0] })
  }

  if (ranges.length === 0) return { groups: [], mandatoryText: text }

  ranges.sort((a, b) => a.start - b.start)
  let mandatoryText = ''
  let cursor = 0
  const groups: AlternativeGroup[] = []

  for (const range of ranges) {
    if (range.start < cursor) continue
    mandatoryText += `${text.slice(cursor, range.start)} `
    cursor = range.end
    const groupSkills = extractNamedSkills(range.text)
    const groupLeftovers = unrecognizedParts(range.text, ignoreTerms)
    if (groupSkills.length > 0 || groupLeftovers.length > 0) {
      groups.push({ skills: groupSkills, leftovers: groupLeftovers })
    }
  }
  mandatoryText += text.slice(cursor)

  return { groups, mandatoryText }
}

export function prepareRequirements(requirements: ExtractedRequirement[], posting: string, role: RoleReading): ExtractedRequirement[] {
  const merged = new Map<string, ExtractedRequirement>()
  for (const requirement of requirements) {
    const importance = requirement.importance ?? importanceFor(requirement.text, requirement.kind, role, posting)
    const key = mergeKey(requirement.text)
    const current = merged.get(key)
    if (!current) {
      merged.set(key, { ...requirement, importance })
      continue
    }
    const rank = { core: 3, standard: 2, 'nice-to-have': 1 }
    if (rank[importance] > rank[current.importance ?? 'standard']) current.importance = importance
  }
  return [...merged.values()]
}

export function matchRequirement(
  requirement: ExtractedRequirement,
  index: number,
  ignoreTerms?: ReadonlySet<string>,
): ScoredRequirement {
  const skills = extractNamedSkills(requirement.text)
  const leftovers = unrecognizedParts(requirement.text, ignoreTerms)
  const professionBlock = OTHER_PROFESSION.test(requirement.text)

  const genericOnly = (GENERIC_TRAITS.test(requirement.text) || /\bcollaborat/i.test(requirement.text)) && skills.length === 0
  if (genericOnly || (skills.length === 0 && !looksConcrete(requirement.text, ignoreTerms))) {
    return {
      id: `req-${index + 1}`,
      text: requirement.text,
      kind: requirement.kind,
      status: 'missing',
      reason: 'This line is too vague to judge, so it is left out of the score.',
      evidenceId: null,
      href: null,
      evidenceTitle: null,
      aside: true,
      importance: requirement.importance,
      skills: [],
    }
  }

  const skillRows: SkillEvidence[] = skills.map((id) => {
    const blocked = professionBlock && (id === 'training' || id === 'teaching' || id === 'keyboard' || id === 'mentoring' || id === 'data-visualization' || id === 'testing')
    const shownItem = blocked ? null : bestItemForSkill(id, false)
    const relatedItem = shownItem || blocked ? null : bestItemForSkill(id, true)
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
  const related = skills.filter((id, i) => !skillRows[i].shown && bestItemForSkill(id, true) && !professionBlock && !(id === 'glucose' && /\b(keyboard|clinical|nurse|patient)\b/i.test(requirement.text)))
  const { groups: altGroups, mandatoryText } = parseAlternativeGroups(requirement.text, ignoreTerms)

  let satisfiedUnits = 0
  let totalUnits = 0
  let effectiveMissingSkills: string[] = []
  let effectiveLeftovers: string[] = []

  if (altGroups.length > 0) {
    const altSkillIds = new Set(altGroups.flatMap((group) => group.skills))
    const mandatorySkillSet = new Set(extractNamedSkills(mandatoryText))
    const mandatoryLeftovers = unrecognizedParts(mandatoryText, ignoreTerms)

    const scoredMandatory = skillRows.filter(
      (row) => mandatorySkillSet.has(row.id) || !altSkillIds.has(row.id),
    )
    for (const row of scoredMandatory) {
      totalUnits += 1
      if (row.shown) satisfiedUnits += 1
      else effectiveMissingSkills.push(row.skill)
    }

    for (const part of mandatoryLeftovers) {
      totalUnits += 1
      effectiveLeftovers.push(part)
    }

    for (const group of altGroups) {
      const groupRows = group.skills
        .map((id) => skillRows.find((row) => row.id === id))
        .filter((row): row is SkillEvidence => Boolean(row))
      const groupSatisfied = groupRows.some((row) => row.shown)
      totalUnits += 1
      if (groupSatisfied) {
        satisfiedUnits += 1
      } else {
        for (const row of groupRows) {
          if (!effectiveMissingSkills.includes(row.skill)) effectiveMissingSkills.push(row.skill)
        }
        for (const part of group.leftovers) {
          if (!effectiveLeftovers.includes(part)) effectiveLeftovers.push(part)
        }
      }
    }
  } else {
    totalUnits = skills.length + leftovers.length
    satisfiedUnits = shown.length
    effectiveMissingSkills = skillRows.filter((row) => !row.shown).map((row) => row.skill)
    effectiveLeftovers = leftovers
  }

  const credit = totalUnits === 0 ? 0 : satisfiedUnits / totalUnits
  let status: MatchStatus = 'missing'
  if (totalUnits > 0 && satisfiedUnits === totalUnits) status = 'backed'
  else if (satisfiedUnits > 0 || related.length > 0) status = 'partial'
  if (skills.length === 0 && effectiveLeftovers.length > 0) status = 'missing'

  const shownText = skillRows
    .filter((row) => row.shown && row.evidenceTitle)
    .map((row) =>
      row.id === 'javascript' && row.evidenceTitle
        ? `JavaScript (shown because ${row.evidenceTitle} demonstrates TypeScript and React work)`
        : `${row.skill} (${row.evidenceTitle})`,
    )
    .join('; ')
  const notFound = [...effectiveMissingSkills, ...effectiveLeftovers]
  let reason = 'Not on this site yet.'
  if (status === 'backed') reason = shownText ? `Shown: ${shownText}.` : reason
  else if (status === 'partial' || notFound.length > 0) {
    const repeatsTitle = notFound.length === 1 && normalizeTerm(requirement.text) === normalizeTerm(notFound[0] ?? '')
    reason = repeatsTitle
      ? 'Not on this site yet.'
      : `${shownText ? `Shown: ${shownText}.` : ''}${notFound.length > 0 ? ` Not found: ${notFound.join(', ')}.` : ''}`.trim()
  }

  const primarySkill = shown[0]?.id
  const primary = primarySkill ? bestItemForSkill(primarySkill, false) : null

  return {
    id: `req-${index + 1}`,
    text: requirement.text,
    kind: requirement.kind,
    status: status === 'backed' && effectiveLeftovers.length > 0 ? 'partial' : status,
    reason,
    evidenceId: status === 'missing' ? null : primary?.id ?? null,
    href: status === 'missing' ? null : primary?.href ?? null,
    evidenceTitle: status === 'missing' ? null : primary?.title ?? null,
    importance: requirement.importance,
    skills: skillRows,
    credit: status === 'backed' ? 1 : status === 'missing' ? 0 : satisfiedUnits === 0 ? 0.5 : credit,
  }
}

function closeCredit(requirement: ScoredRequirement): number {
  if (requirement.aside || requirement.status === 'backed') return 0
  const missing = (requirement.skills ?? []).filter((skill) => !skill.shown)
  const close = missing.some((skill) => ADJACENCY.some((entry) => entry.skill === skill.id && EVIDENCE_BY_ID[entry.evidenceId]))
  if (!close && requirement.status !== 'missing') return 0
  if (!close) return 0
  return weightFor(requirement.importance) * POTENTIAL_CREDIT
}

export function scoreRequirements(
  requirements: ScoredRequirement[],
  options?: { family?: string; licenceMissing?: boolean },
): MatchScore | null {
  const scored = requirements.filter((requirement) => !requirement.aside && !requirement.conversation)
  if (scored.length === 0) return null
  let earned = 0
  let possible = 0
  let potentialEarned = 0
  for (const requirement of scored) {
    const weight = weightFor(requirement.importance)
    possible += weight
    const value = requirement.credit ?? STATUS_VALUE[requirement.status]
    earned += weight * value
    potentialEarned += weight * value + closeCredit(requirement)
  }
  let percent = Math.round((earned / possible) * 100)
  const core = scored.filter((requirement) => requirement.importance === 'core')
  const coreMissing = core.filter((requirement) => requirement.status === 'missing').length
  if (core.length > 0 && coreMissing > core.length / 2) {
    const corePossible = core.reduce((sum, requirement) => sum + weightFor(requirement.importance), 0)
    const coreEarned = core.reduce(
      (sum, requirement) => sum + weightFor(requirement.importance) * (requirement.credit ?? STATUS_VALUE[requirement.status]),
      0,
    )
    percent = Math.min(percent, Math.round((coreEarned / corePossible) * 100))
  }

  const family = options?.family ?? 'other'
  const allowPotential = NEIGHBOUR.has(family) && !options?.licenceMissing
  const potential = allowPotential ? Math.min(100, Math.round((potentialEarned / possible) * 100)) : null

  return {
    percent,
    earned,
    possible,
    requiredWeight: MATCH_WEIGHTS.core,
    preferredWeight: MATCH_WEIGHTS.niceToHave,
    potential: potential !== null && potential > percent ? potential : null,
    judged: scored.length,
    total: requirements.length,
    explanation:
      'Core needs weigh 4, standard needs weigh 2, and nice-to-haves weigh 1. Shown counts fully, a partly shown line counts by the share of named skills shown, and a gap counts as zero. If most core needs are missing, the main number cannot rise above the core result. Potential adds at most half credit for close skills and never changes the main number.',
  }
}

export function potentialNotes(requirements: ScoredRequirement[]): string[] {
  const notes: string[] = []
  for (const requirement of requirements) {
    if (requirement.aside || requirement.status === 'backed') continue
    for (const skill of requirement.skills ?? []) {
      if (skill.shown) continue
      const entry = ADJACENCY.find((item) => item.skill === skill.id && EVIDENCE_BY_ID[item.evidenceId])
      if (entry && !notes.includes(entry.reason)) notes.push(`${skill.skill}: ${entry.reason}`)
    }
  }
  return notes
}

export function scoreExtracted(requirements: ExtractedRequirement[], posting = ''): {
  scored: ScoredRequirement[]
  score: MatchScore | null
  role: RoleReading
} {
  const role = readRole(posting || requirements.map((item) => item.text).join('\n'))
  const companyTerms = extractCompanyTerms(posting)
  const prepared = prepareRequirements(requirements, posting, role)
  const scored = prepared.map((requirement, index) => matchRequirement(requirement, index, companyTerms))
  const licenceMissing = requirements.some((item) => LICENCE.test(item.text)) && scored.some((item) => LICENCE.test(item.text) && item.status !== 'backed')
  let score = scoreRequirements(scored, { family: role.family, licenceMissing })
  const judged = scored.filter((item) => !item.aside).length
  if (score && judged < 4 && judged < scored.length / 2) score = null
  if (score) {
    score.judged = judged
    score.total = scored.length
  }
  return { scored, score, role }
}
