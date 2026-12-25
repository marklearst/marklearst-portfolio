import { MATCH_LIMITS } from './config'
import type { ExcludedItem, ExtractedRequirement, RequirementKind } from './types'
import { SKILL_HINTS, exclusionReason, looksLikeJobText, splitCandidateLines } from './text'

const PREFERRED = /\b(nice to have|preferred|bonus|plus|optional)\b/i
const REQUIRED = /\b(required|must|need to|you have|minimum)\b/i

export interface Extraction {
  isJobDescription: boolean
  requirements: ExtractedRequirement[]
  excluded: ExcludedItem[]
}

function kindFor(line: string, section: RequirementKind): RequirementKind {
  if (PREFERRED.test(line)) return 'preferred'
  if (REQUIRED.test(line)) return 'required'
  return section
}

function headingKind(line: string): RequirementKind | 'skip' | null {
  if (line.length >= 48) return null
  if (/^(nice to have|preferred|bonus)\b/i.test(line)) return 'preferred'
  if (/^(required|requirements|qualifications|must have)\b/i.test(line)) return 'required'
  if (/^(also listed|sample job)\b/i.test(line)) return 'skip'
  return null
}

export function extractRequirementsDeterministic(text: string): Extraction {
  if (!looksLikeJobText(text)) {
    return { isJobDescription: false, requirements: [], excluded: [] }
  }

  const requirements: ExtractedRequirement[] = []
  const excluded: ExcludedItem[] = []
  let section: RequirementKind = 'required'
  const seen = new Set<string>()

  for (const raw of text.split(/\n+/)) {
    const bullet = /^\s*([-*•]|\d+[.)])\s+/.test(raw)
    let line = raw.replace(/^[\s>*\-•]+/, '').replace(/^\d+[.)]\s+/, '').trim()
    if (!line) continue
    if (/invented for this page|not a real opening|is hiring\b|not scored here/i.test(line)) continue
    const heading = headingKind(line)
    if (heading === 'skip') continue
    if (heading) {
      section = heading
      continue
    }
    if (line.length < 8) continue
    if (line.length > 280) line = line.slice(0, 280)

    const excludedReason = exclusionReason(line)
    if (excludedReason) {
      excluded.push({ text: line, reason: excludedReason })
      continue
    }
    if (!bullet && line.length < 48 && !SKILL_HINTS.test(line) && !REQUIRED.test(line) && !PREFERRED.test(line)) continue

    const key = line.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    requirements.push({ text: line, kind: kindFor(line, section) })
    if (requirements.length >= MATCH_LIMITS.maxRequirements) break
  }

  if (requirements.length === 0) {
    for (const line of splitCandidateLines(text)) {
      const excludedReason = exclusionReason(line)
      if (excludedReason) {
        excluded.push({ text: line, reason: excludedReason })
        continue
      }
      requirements.push({ text: line, kind: 'required' })
      if (requirements.length >= MATCH_LIMITS.maxRequirements) break
    }
  }

  return {
    isJobDescription: requirements.length > 0,
    requirements,
    excluded,
  }
}

export function sanitizeExtractedRequirements(input: unknown): Extraction | null {
  if (!input || typeof input !== 'object') return null
  const record = input as Record<string, unknown>
  if (typeof record.isJobDescription !== 'boolean') return null
  if (!Array.isArray(record.requirements)) return null

  const requirements: ExtractedRequirement[] = []
  const excluded: ExcludedItem[] = []

  for (const item of record.requirements) {
    if (!item || typeof item !== 'object') continue
    const row = item as Record<string, unknown>
    if (typeof row.text !== 'string') continue
    const text = row.text.replace(/\s+/g, ' ').trim()
    if (text.length < 3 || text.length > 280) continue
    const reason = exclusionReason(text)
    if (reason) {
      excluded.push({ text, reason })
      continue
    }
    const kind: RequirementKind = row.kind === 'preferred' ? 'preferred' : 'required'
    requirements.push({ text, kind })
    if (requirements.length >= MATCH_LIMITS.maxRequirements) break
  }

  if (Array.isArray(record.excluded)) {
    for (const item of record.excluded) {
      if (!item || typeof item !== 'object') continue
      const row = item as Record<string, unknown>
      if (typeof row.text !== 'string') continue
      const text = row.text.replace(/\s+/g, ' ').trim()
      if (!text) continue
      excluded.push({
        text,
        reason:
          typeof row.reason === 'string' && row.reason.trim()
            ? row.reason.trim()
            : 'This item is not scored as a skill.',
      })
    }
  }

  return {
    isJobDescription: record.isJobDescription && requirements.length > 0,
    requirements,
    excluded,
  }
}
