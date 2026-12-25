import { MATCH_LIMITS } from './config'

const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g

export function clipJobText(input: string): string {
  return input.replace(CONTROL, ' ').replace(/\r\n/g, '\n').trim()
}

export function jobTextIssue(input: string): 'empty' | 'too-large' | null {
  const text = clipJobText(input)
  if (!text) return 'empty'
  if (text.length > MATCH_LIMITS.maxChars) return 'too-large'
  return null
}

export function normalizeTerm(value: string): string {
  return value
    .toLowerCase()
    .replace(/\bc\+\+/g, ' cpp ')
    .replace(/\bc#/g, ' csharp ')
    .replace(/(^|[^a-z0-9])\.net\b/g, '$1 dotnet ')
    .replace(/([a-z0-9])\.([a-z])/g, '$1dotmark$2')
    .replace(/[^a-z0-9+#]+/g, ' ')
    .replace(/dotmark/g, '.')
    .replace(/\s+/g, ' ')
    .trim()
}

const YEARS = /\b(\d+\+?\s*(years?|yrs)|years? of experience|yrs of experience)\b/i
const LOCATION = /\b(remote|hybrid|on-?site|relocation|relocate|based in|time ?zone|office location|work location|job location)\b|^(location|office)\b/i
const PAY = /\b(salary|compensation|pay range|pay band|hourly rate|signing bonus|annual bonus|bonus pay)\b|\$\d/i
const AUTH = /\b(work authorization|authorized to work|visa|sponsorship|citizen|green card|right to work)\b/i
const CONFIRM = /\b(bachelor|master'?s|degree|phd|security clearance|clearance)\b/i

export function exclusionReason(text: string): string | null {
  const hasSkill = SKILL_HINTS.test(text)
  if (YEARS.test(text) && !hasSkill) return 'Years of experience are not scored as a skill.'
  if (LOCATION.test(text) && !hasSkill) return 'Location is not scored as a skill.'
  if (PAY.test(text) && !hasSkill) return 'Pay is not scored as a skill.'
  if (AUTH.test(text) && !hasSkill) return 'Work authorization is not scored as a skill.'
  if (CONFIRM.test(text) && !hasSkill) return 'Confirm with me. This site does not cover that.'
  return null
}

const JOB_HINTS =
  /\b(required|requirements|responsibilities|qualifications|nice to have|preferred|you will|we're looking|we are looking|job description|role|hiring|tech stack|core responsibilities)\b/i

export const SKILL_HINTS =
  /\b(react|typescript|javascript|css|html|figma|storybook|wcag|accessibility|design system|tokens?|node|python|swift|kotlin|java|testing|playwright|vitest|vue|angular|svelte|graphql|sql|aws|motion)\b/i

export function looksLikeJobText(text: string): boolean {
  const clipped = clipJobText(text)
  if (clipped.length < 40) return false
  return JOB_HINTS.test(clipped) || SKILL_HINTS.test(clipped)
}

export function splitCandidateLines(text: string): string[] {
  return clipJobText(text)
    .split(/\n+/)
    .map((line) => line.replace(/^[\s>*\-•]+/, '').replace(/^\d+[.)]\s+/, '').trim())
    .filter((line) => line.length >= 8 && line.length <= 280)
}
