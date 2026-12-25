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
    .replace(/[^a-z0-9.+#]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const EXCLUDE_PATTERNS: Array<{ reason: string; pattern: RegExp }> = [
  { reason: 'Years of experience are not scored as a skill.', pattern: /\b(\d+\+?\s*(\+|plus)?\s*)?(years?|yrs)\b.*\b(experience|exp)\b|\bexperience\b.*\b(\d+\+?\s*)?(years?|yrs)\b/i },
  { reason: 'Location is not scored as a skill.', pattern: /\b(remote|hybrid|on-?site|relocat|location|based in|timezone|time zone|office)\b/i },
  { reason: 'Pay is not scored as a skill.', pattern: /\b(salary|compensation|pay range|pay band|equity|bonus|hourly rate|\$\d)/i },
  { reason: 'Work authorization is not scored as a skill.', pattern: /\b(work authorization|authorized to work|visa|sponsorship|citizen|green card|right to work)\b/i },
]

export function exclusionReason(text: string): string | null {
  for (const rule of EXCLUDE_PATTERNS) {
    if (rule.pattern.test(text)) return rule.reason
  }
  return null
}

const JOB_HINTS =
  /\b(required|requirements|responsibilities|qualifications|nice to have|preferred|you will|we're looking|we are looking|job description|role|hiring)\b/i

export const SKILL_HINTS =
  /\b(react|typescript|javascript|css|html|figma|storybook|wcag|accessibility|design system|tokens?|node|python|swift|kotlin|java|testing|playwright|vitest)\b/i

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
