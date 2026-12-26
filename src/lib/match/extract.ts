import { MATCH_LIMITS } from './config'
import type { ExcludedItem, ExtractedRequirement, RequirementKind } from './types'
import { extractNamedSkills, isPitchText } from './skills'
import { SKILL_HINTS, exclusionReason, looksLikeJobText } from './text'

const PREFERRED = /\b(nice to have|preferred|bonus|plus|optional|helpful experience)\b/i
const REQUIRED = /\b(required|must|need to|you have|minimum)\b/i
const REASSURANCE =
  /\b((it'?s|it is) (okay|ok|fine) (if you )?(not to|don'?t|do not) have|you (don'?t|do not) need (to have )?all|you (don'?t|do not) need experience with our (exact )?stack|not (expected|required) to have (all|every)|don'?t worry if|encourage you to apply even if)\b/i

const REQUIRED_HEADINGS = new Set([
  'required',
  'requirements',
  'qualifications',
  'minimum qualifications',
  'basic qualifications',
  'must have',
  'responsibilities',
  'core responsibilities',
  'key responsibilities',
  "what you'll do",
  'what you will do',
  "what you'll bring",
  'what you will bring',
  'you bring',
  "what we're looking for",
  'what we are looking for',
  'what you get to do in this role',
  "what you'll own",
  'what you will own',
  'you will',
  'the role',
  'tech stack',
  'technologies',
  'tools',
  'tools we use',
  'skills and tools',
  'about you',
  'about yourself',
  'about the candidate',
  'about the ideal candidate',
])

const PREFERRED_HEADINGS = new Set([
  'nice to have',
  'nice-to-have',
  'nice-to-haves',
  'preferred',
  'preferred skills',
  'preferred skills and background',
  'preferred qualifications',
  'helpful experience',
  'good to have',
  'bonus',
  'bonus points',
  'pluses',
  "experience we'd be particularly excited about",
  'experience we would be particularly excited about',
])

const SKIP_HEADINGS = new Set([
  'also listed',
  'sample job',
  'about',
  'about us',
  'about the company',
  'about the role',
  'about the team',
  'team & role',
  'team and role',
  'the opportunity',
  'what to expect',
  'mission',
  'our mission',
  'benefits',
  'perks',
  'what we offer',
  'interview',
  'interview process',
  'hiring process',
  'how we hire',
  'process',
  'how to apply',
  'who we are',
  'the company',
  'compensation',
  'compensation & transparency',
  'compensation and transparency',
  'location',
  'pay',
  'salary',
  'legal',
  'equal opportunity',
  'eeo',
  'ai-native mindset',
  "why you shouldn't apply",
  'why you should not apply',
  'you might not enjoy',
  "what we're building",
  'what we are building',
  'engineering culture',
  'our culture',
  'culture',
  'minimal process',
])

const SKIP_HEADING_PATTERN =
  /^(about (?!the role\b|this role\b|the position\b|you\b|yourself\b|the candidate\b|the ideal candidate\b)|why you shouldn|why you should not|you might not|what we'?re building|what we are building|what to expect|engineering culture|our culture|minimal process|interview|how we hire|ai use during|our use of ai in hiring|compensation)/i

export interface Extraction {
  isJobDescription: boolean
  requirements: ExtractedRequirement[]
  excluded: ExcludedItem[]
  incomplete: boolean
  omitted: number
  posting?: string
}

type Section = RequirementKind | 'skip' | 'open'

function kindFor(line: string, section: RequirementKind): RequirementKind {
  if (PREFERRED.test(line)) return 'preferred'
  if (REQUIRED.test(line)) return 'required'
  return section
}

function headingText(line: string): string {
  return line.replace(/[’‘]/g, "'").replace(/^[#\s]+/, '').replace(/[:：]\s*$/, '').replace(/\s+/g, ' ').trim().toLowerCase()
}

function isSentence(line: string): boolean {
  return /[.!?]$/.test(line.trim())
}

function headingKind(line: string, bullet: boolean): Section | null {
  if (bullet || isSentence(line)) return null
  const heading = headingText(line)
  if (heading.length < 3 || heading.length >= 64) return null
  if (PREFERRED_HEADINGS.has(heading) || /^bonus\b|particularly excited about\b/i.test(heading)) return 'preferred'
  if (REQUIRED_HEADINGS.has(heading) || /^about (?:you|yourself|the (?:ideal )?candidate)\b/i.test(heading)) return 'required'
  if (SKIP_HEADINGS.has(heading) || SKIP_HEADING_PATTERN.test(heading)) return 'skip'
  return null
}

function labeledRequirement(line: string): { text: string; kind: RequirementKind } | null {
  const match = line.match(/^(required|must have|nice to have|preferred|bonus(?: points)?)\s*[:：\-–]\s*(.+)$/i)
  if (!match) return null
  const label = match[1].toLowerCase()
  const text = match[2].trim()
  if (text.length < 3) return null
  const kind: RequirementKind = /nice|preferred|bonus/.test(label) ? 'preferred' : 'required'
  return { text, kind }
}

function looksLikeHeading(line: string, bullet: boolean): boolean {
  if (bullet || isSentence(line)) return false
  const heading = line.replace(/^[#\s]+/, '').replace(/[:：]\s*$/, '').trim()
  if (heading.length < 3 || heading.length > 48) return false
  if (/[:：]\s*$/.test(line)) return heading.split(/\s+/).length <= 6
  const letters = heading.replace(/[^A-Za-z]/g, '')
  return letters.length >= 4 && letters === letters.toUpperCase() && heading.split(/\s+/).length <= 6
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

function splitSentences(text: string): string[] {
  return text
    .replace(/\s+/g, ' ')
    .trim()
    .split(/(?<=[.!?])\s+(?=[A-Z])/)
    .map((line) => line.trim())
    .filter(Boolean)
}

/** Split inline pasted run-on bullets like '...iteration.- Design clear...' onto separate lines. */
function expandInlineBullets(text: string): string {
  return text
    .replace(/([.!?])\s*-\s+(?=[A-Z])/g, '$1\n- ')
    .replace(/([.!?])\s*•\s+(?=[A-Z])/g, '$1\n• ')
}

function sourceLines(text: string): string[] {
  const expanded = expandInlineBullets(text)
  const lines = expanded.split(/\n+/).map((line) => line.trim()).filter(Boolean)
  if (lines.length > 2) return lines
  const flat = expanded.replace(/\s+/g, ' ').trim()
  if (flat.length < 80 || !/[.!?]\s+[A-Z]/.test(flat)) return lines
  return splitSentences(flat)
}

function nextContentNamesSkill(lines: string[], start: number): boolean {
  for (let index = start; index < lines.length; index += 1) {
    const raw = lines[index]
    const bullet = /^\s*([-*•]|\d+[.)])\s+/.test(raw)
    const line = raw.replace(/^[\s>*\-•]+/, '').replace(/^\d+[.)]\s+/, '').trim()
    if (!line) continue
    if (headingKind(line, bullet) || looksLikeHeading(line, bullet)) return false
    if (namesSkill(line)) return true
  }
  return false
}

function pushRequirement(
  requirements: ExtractedRequirement[],
  seen: Set<string>,
  text: string,
  kind: RequirementKind,
) {
  const clipped = text.length > 280 ? text.slice(0, 280) : text
  const key = clipped.toLowerCase()
  if (seen.has(key)) return
  seen.add(key)
  requirements.push({ text: clipped, kind })
}

export function extractRequirementsDeterministic(text: string): Extraction {
  if (!looksLikeJobText(text)) {
    return { isJobDescription: false, requirements: [], excluded: [], incomplete: false, omitted: 0, posting: text }
  }

  const requirements: ExtractedRequirement[] = []
  const excluded: ExcludedItem[] = []
  const lines = sourceLines(text)
  const hasScoreHeading = lines.some((raw) => {
    const bullet = /^\s*([-*•]|\d+[.)])\s+/.test(raw)
    const line = raw.replace(/^[\s>*\-•]+/, '').replace(/^\d+[.)]\s+/, '').trim()
    const heading = headingKind(line, bullet)
    return heading === 'required' || heading === 'preferred'
  })
  let section: Section = hasScoreHeading ? 'skip' : 'open'
  const seen = new Set<string>()
  let skippedSkillLines = 0

  for (let index = 0; index < lines.length; index += 1) {
    const raw = lines[index]
    const bullet = /^\s*([-*•]|\d+[.)])\s+/.test(raw)
    const line = raw.replace(/^[\s>*\-•]+/, '').replace(/^\d+[.)]\s+/, '').trim()
    if (!line) continue

    const labeled = labeledRequirement(line)
    if (labeled) {
      if (shouldSkipLine(labeled.text)) continue
      const excludedReason = exclusionReason(labeled.text)
      if (excludedReason) {
        excluded.push({ text: labeled.text, reason: excludedReason })
        continue
      }
      pushRequirement(requirements, seen, labeled.text, labeled.kind)
      continue
    }

    const heading = headingKind(line, bullet)
    if (heading) {
      section = heading
      continue
    }
    if (looksLikeHeading(line, bullet)) {
      section = nextContentNamesSkill(lines, index + 1) ? (PREFERRED.test(line) ? 'preferred' : 'required') : 'skip'
      continue
    }
    if (section === 'skip') {
      const skippedReason = exclusionReason(line)
      if (skippedReason) excluded.push({ text: line, reason: skippedReason })
      else if (namesSkill(line) && !shouldSkipLine(line)) skippedSkillLines += 1
      continue
    }
    if (shouldSkipLine(line)) continue
    if (line.length < 3) continue

    const excludedReason = exclusionReason(line)
    if (excludedReason) {
      excluded.push({ text: line, reason: excludedReason })
      continue
    }
    if (
      section === 'open' &&
      !bullet &&
      !namesSkill(line) &&
      !REQUIRED.test(line) &&
      !PREFERRED.test(line) &&
      !/^you (must|will|need)\b/i.test(line)
    ) {
      continue
    }

    const kindSection: RequirementKind = section === 'preferred' ? 'preferred' : 'required'
    pushRequirement(requirements, seen, line, kindFor(line, kindSection))
  }

  if (requirements.length === 0) {
    for (const line of sourceLines(text)) {
      const cleaned = line.replace(/^[\s>*\-•]+/, '').replace(/^\d+[.)]\s+/, '').trim()
      if (!cleaned || shouldSkipLine(cleaned) || headingKind(cleaned, false)) continue
      if (cleaned.length < 12 && !namesSkill(cleaned)) continue
      const excludedReason = exclusionReason(cleaned)
      if (excludedReason) {
        excluded.push({ text: cleaned, reason: excludedReason })
        continue
      }
      pushRequirement(requirements, seen, cleaned, kindFor(cleaned, 'required'))
    }
  }

  const incomplete =
    requirements.length === 0 ||
    (requirements.length < 3 && skippedSkillLines >= 3)

  return {
    isJobDescription: requirements.length > 0,
    requirements,
    excluded,
    incomplete,
    omitted: 0,
    posting: text,
  }
}

export function sanitizeExtractedRequirements(input: unknown): Extraction | null {
  if (!input || typeof input !== 'object') return null
  const record = input as Record<string, unknown>
  if (typeof record.isJobDescription !== 'boolean') return null
  if (!Array.isArray(record.requirements)) return null

  const requirements: ExtractedRequirement[] = []
  const excluded: ExcludedItem[] = []
  let omitted = 0

  for (const item of record.requirements) {
    if (!item || typeof item !== 'object') continue
    const row = item as Record<string, unknown>
    if (typeof row.text !== 'string') continue
    const text = row.text.replace(/\s+/g, ' ').trim()
    if (text.length < 3 || text.length > 280) continue
    if (shouldSkipLine(text) || headingKind(text, false) === 'skip') continue
    const reason = exclusionReason(text)
    if (reason) {
      excluded.push({ text, reason })
      continue
    }
    if (requirements.length >= MATCH_LIMITS.maxModelRequirements) {
      omitted += 1
      continue
    }
    const kind: RequirementKind = row.kind === 'preferred' ? 'preferred' : 'required'
    requirements.push({ text, kind })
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
    omitted,
  }
}
