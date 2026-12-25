import { MATCH_LIMITS } from './config'
import type { ExcludedItem, ExtractedRequirement, RequirementKind } from './types'
import { extractNamedSkills, isPitchText } from './skills'
import { SKILL_HINTS, exclusionReason, looksLikeJobText, splitCandidateLines } from './text'

const PREFERRED = /\b(nice to have|preferred|bonus|plus|optional)\b/i
const REQUIRED = /\b(required|must|need to|you have|minimum)\b/i
const REASSURANCE =
  /\b((it'?s|it is) (okay|ok|fine) (if you )?(not to|don'?t|do not) have|you (don'?t|do not) need (to have )?all|not (expected|required) to have (all|every)|don'?t worry if)\b/i

export interface Extraction {
  isJobDescription: boolean
  requirements: ExtractedRequirement[]
  excluded: ExcludedItem[]
  incomplete: boolean
}

type Section = RequirementKind | 'skip' | 'open'

function kindFor(line: string, section: RequirementKind): RequirementKind {
  if (PREFERRED.test(line)) return 'preferred'
  if (REQUIRED.test(line)) return 'required'
  return section
}

function headingText(line: string): string {
  return line.replace(/[:：]\s*$/, '').replace(/\s+/g, ' ').trim()
}

function headingKind(line: string): Section | null {
  const heading = headingText(line)
  if (heading.length < 3 || heading.length >= 64) return null
  if (/^(nice to have|preferred(\s+skills)?(\s+and\s+background)?|preferred qualifications|bonus|pluses)\b/i.test(heading)) {
    return 'preferred'
  }
  if (
    /^(required|requirements|qualifications|minimum qualifications|basic qualifications|must have|responsibilities|core responsibilities|key responsibilities|what you.?ll do|what you will do|you will|the role|tech stack|technologies|tools|skills and tools)\b/i.test(
      heading,
    )
  ) {
    return 'required'
  }
  if (/^(also listed|sample job)\b/i.test(heading)) return 'skip'
  if (
    heading.length <= 32 &&
    /^(about|about us|about the company|about the role|the opportunity|what to expect|mission|our mission|benefits|perks|what we offer|interview|hiring process|process|how to apply|who we are|the company|compensation|pay|salary|legal|equal opportunity|eeo)\b/i.test(
      heading,
    )
  ) {
    return 'skip'
  }
  return null
}

function looksLikeHeading(line: string, bullet: boolean): boolean {
  if (bullet) return false
  const heading = headingText(line)
  if (heading.length < 3 || heading.length > 64) return false
  if (/[.!?]$/.test(line) && !/[:：]\s*$/.test(line)) return false
  if (/[:：]\s*$/.test(line)) return true
  const letters = heading.replace(/[^A-Za-z]/g, '')
  return letters.length >= 4 && letters === letters.toUpperCase()
}

function shouldSkipLine(line: string): boolean {
  if (/invented for this page|not a real opening|not scored here/i.test(line)) return true
  if (/^(we are hiring|we're hiring|.+\bis hiring\b)/i.test(line) && extractNamedSkills(line).length === 0) return true
  if (REASSURANCE.test(line)) return true
  if (isPitchText(line)) return true
  return false
}

function namesSkill(line: string): boolean {
  return extractNamedSkills(line).length > 0 || SKILL_HINTS.test(line)
}

function sourceLines(text: string): string[] {
  const lines = text.split(/\n+/).map((line) => line.trim()).filter(Boolean)
  if (lines.length > 2) return lines
  const flat = text.replace(/\s+/g, ' ').trim()
  if (flat.length < 160) return lines
  return flat
    .split(/(?<=[.!?])\s+(?=[A-Z])/)
    .map((line) => line.trim())
    .filter(Boolean)
}

function nextContentNamesSkill(lines: string[], start: number): boolean {
  for (let index = start; index < lines.length; index += 1) {
    const raw = lines[index]
    const bullet = /^\s*([-*•]|\d+[.)])\s+/.test(raw)
    const line = raw.replace(/^[\s>*\-•]+/, '').replace(/^\d+[.)]\s+/, '').trim()
    if (!line) continue
    if (headingKind(line) || looksLikeHeading(line, bullet)) return false
    if (namesSkill(line)) return true
  }
  return false
}

export function extractRequirementsDeterministic(text: string): Extraction {
  if (!looksLikeJobText(text)) {
    return { isJobDescription: false, requirements: [], excluded: [], incomplete: false }
  }

  const requirements: ExtractedRequirement[] = []
  const excluded: ExcludedItem[] = []
  const lines = sourceLines(text)
  const hasScoreHeading = lines.some((raw) => {
    const line = raw.replace(/^[\s>*\-•]+/, '').replace(/^\d+[.)]\s+/, '').trim()
    const heading = headingKind(line)
    return heading === 'required' || heading === 'preferred'
  })
  let section: Section = hasScoreHeading ? 'skip' : 'open'
  const seen = new Set<string>()
  let skippedSkillLines = 0

  for (let index = 0; index < lines.length; index += 1) {
    const raw = lines[index]
    const bullet = /^\s*([-*•]|\d+[.)])\s+/.test(raw)
    let line = raw.replace(/^[\s>*\-•]+/, '').replace(/^\d+[.)]\s+/, '').trim()
    if (!line) continue
    const heading = headingKind(line)
    if (heading) {
      section = heading
      continue
    }
    if (looksLikeHeading(line, bullet)) {
      if (nextContentNamesSkill(lines, index + 1)) {
        section = PREFERRED.test(line) ? 'preferred' : 'required'
      } else {
        section = 'skip'
      }
      continue
    }
    if (section === 'skip') {
      const skippedReason = exclusionReason(line)
      if (skippedReason) excluded.push({ text: line, reason: skippedReason })
      else if (namesSkill(line) && !shouldSkipLine(line)) skippedSkillLines += 1
      continue
    }
    if (shouldSkipLine(line)) continue
    if (line.length < 8) continue
    if (line.length > 280) line = line.slice(0, 280)

    const excludedReason = exclusionReason(line)
    if (excludedReason) {
      excluded.push({ text: line, reason: excludedReason })
      continue
    }
    if (section === 'open' && !bullet && line.length < 48 && !namesSkill(line) && !REQUIRED.test(line) && !PREFERRED.test(line)) {
      continue
    }
    if (section === 'open' && !bullet && !namesSkill(line) && !REQUIRED.test(line) && !PREFERRED.test(line)) continue

    const key = line.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    const kindSection: RequirementKind = section === 'preferred' ? 'preferred' : 'required'
    requirements.push({ text: line, kind: kindFor(line, kindSection) })
    if (requirements.length >= MATCH_LIMITS.maxRequirements) break
  }

  if (requirements.length === 0) {
    for (const line of splitCandidateLines(text)) {
      if (shouldSkipLine(line) || headingKind(line)) continue
      if (line.length < 24 && !namesSkill(line)) continue
      const excludedReason = exclusionReason(line)
      if (excludedReason) {
        excluded.push({ text: line, reason: excludedReason })
        continue
      }
      const key = line.toLowerCase()
      if (seen.has(key)) continue
      seen.add(key)
      requirements.push({ text: line, kind: 'required' })
      if (requirements.length >= MATCH_LIMITS.maxRequirements) break
    }
  }

  const incomplete =
    requirements.length > 0 &&
    skippedSkillLines >= 2 &&
    skippedSkillLines > requirements.length &&
    text.length > 280

  return {
    isJobDescription: requirements.length > 0,
    requirements,
    excluded,
    incomplete,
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
    if (shouldSkipLine(text) || headingKind(text) === 'skip') continue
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
    incomplete: false,
  }
}
