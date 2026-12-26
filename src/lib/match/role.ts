import { extractNamedSkills } from './skills'
import { normalizeTerm } from './text'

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

export type Importance = 'core' | 'standard' | 'nice-to-have'

export interface RoleReading {
  title: string | null
  family: RoleFamily
  fromTitle: boolean
  line: string
}

const FAMILY_SKILLS: Record<RoleFamily, readonly string[]> = {
  frontend: ['react', 'typescript', 'javascript', 'css', 'html', 'component-library', 'accessibility', 'nextjs', 'vue', 'angular'],
  'design-engineering': ['react', 'typescript', 'design-system', 'component-library', 'design-tokens', 'figma', 'storybook', 'motion', 'ai', 'typography', 'browser-prototyping', 'accessibility', 'css', 'tailwind'],
  'design-systems': ['design-system', 'design-tokens', 'component-library', 'storybook', 'theming', 'figma', 'accessibility'],
  'product-design': ['figma', 'figma-prototyping', 'design-tokens', 'typography'],
  'product-engineering': ['react', 'typescript', 'node', 'nextjs'],
  backend: ['go', 'kubernetes', 'postgresql', 'node', 'python', 'sql', 'kafka', 'aws'],
  mobile: ['swift', 'ios', 'android', 'react-native', 'swiftui'],
  'product-management': ['specs', 'product-scoping', 'roadmap', 'prioritization', 'user-research', 'success-metrics', 'idea-to-launch'],
  'engineering-management': ['training', 'mentoring'],
  other: [],
}

const GENERIC =
  /\b(communication|team player|fast[- ]paced|self[- ]starter|detail[- ]oriented|problem solving|collaborat|stakeholder|passionate|excellent)\b/i

const ROLE_WORD = /\b(engineer|designer|manager|developer|lead|architect|director|scientist|technologist)\b/i

export function readRole(text: string): RoleReading {
  const title = findTitle(text)
  const titleFamily = title ? familyFromTitle(title) : 'other'
  const dutyFamily = familyFromDuties(text, title)
  const neighbours = new Set(['frontend', 'design-engineering', 'design-systems', 'product-engineering'])
  const unrelated = !(neighbours.has(titleFamily) && neighbours.has(dutyFamily))
  if (title && titleFamily !== 'other' && dutyFamily !== 'other' && titleFamily !== dutyFamily && unrelated && dutyScore(text, title, dutyFamily) > dutyScore(text, title, titleFamily)) {
    return {
      title,
      family: dutyFamily,
      fromTitle: false,
      line: `The title says ${labelFamily(titleFamily)}, but the duties read as ${labelFamily(dutyFamily)}. I weighed the duties.`,
    }
  }
  if (title && titleFamily !== 'other') {
    return { title, family: titleFamily, fromTitle: true, line: `I read this as ${labelFamily(titleFamily)}, from the title “${title}”.` }
  }
  if (dutyFamily !== 'other') {
    return {
      title,
      family: dutyFamily,
      fromTitle: false,
      line: title
        ? `The title “${title}” was not enough, so I read the role as ${labelFamily(dutyFamily)} from the duties.`
        : `There was no clear title, so I read the role as ${labelFamily(dutyFamily)} from the duties.`,
    }
  }
  return {
    title,
    family: 'other',
    fromTitle: Boolean(title),
    line: title ? `I read the title as “${title}”, and the role family is not clear.` : 'There was no clear title, and the role family is not clear.',
  }
}

export function labelFamily(family: RoleFamily): string {
  return family.replaceAll('-', ' ')
}

export function importanceFor(
  text: string,
  kind: 'required' | 'preferred',
  role: RoleReading,
  posting: string,
): Importance {
  if (kind === 'preferred' || /\b(nice to have|bonus|preferred|plus)\b/i.test(text)) return 'nice-to-have'
  const skills = extractNamedSkills(text)
  const familySkills = FAMILY_SKILLS[role.family]
  const related = skills.some((skill) => familySkills.includes(skill))
  const specific = skills.length > 0 && !GENERIC.test(text)
  const recurs = skills.some((skill) => countSkill(posting, skill) >= 2)
  if (specific && (related || recurs)) return 'core'
  return 'standard'
}

export function mergeKey(text: string): string {
  const skills = extractNamedSkills(text)
  if (skills.length > 0) return skills.slice().sort().join('|')
  return normalizeTerm(text)
}

function cleanTitle(raw: string): string {
  return raw
    .replace(/\s*\([^)]*\)\s*$/g, '')
    .replace(/\s+(?:to|who|with|that|at)\b.*$/i, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function findTitle(text: string): string | null {
  const labeled = text.match(/^(?:job title|role|title)\s*[:：]\s*(.+)$/im)
  if (labeled && ROLE_WORD.test(labeled[1])) return cleanTitle(labeled[1])
  const explicit = text.match(
    /\b(?:looking for|hiring|seeking)\s+(?:a|an)\s+([A-Za-z0-9+/#&, -]{2,72}?)(?:\s+(?:to|who|with|that|at)\b|\.|\n|$)/i,
  )
  if (explicit && ROLE_WORD.test(explicit[1])) return cleanTitle(explicit[1])
  const asRole = text.match(/\bas\s+(?:a|an)\s+([A-Za-z0-9+/#&, -]{2,60}?)\s+at\s+[A-Z]/i)
  if (asRole && ROLE_WORD.test(asRole[1])) return cleanTitle(asRole[1])
  const lines = text.split(/\n+/).slice(0, 12)
  for (const raw of lines) {
    const line = raw.replace(/^[\s>*\-•#]+/, '').trim()
    if (line.length < 4 || line.length > 72) continue
    if (/[.!?]$/.test(line)) continue
    const cleaned = cleanTitle(line)
    if (ROLE_WORD.test(cleaned) && familyFromTitle(cleaned) !== 'other') return cleaned
  }
  const narrative = text.match(/\b((?:principal|staff|senior|founding|lead)?\s*design\s+(?:engineer(?:ing)?|technologist|systems?\s+engineer))\b/i)
  if (narrative) return cleanTitle(narrative[1])
  return null
}

function familyFromTitle(text: string): RoleFamily {
  const value = text.toLowerCase()
  if (!ROLE_WORD.test(value) && !/\b(design engineering|design systems?|product design|product management)\b/.test(value)) return 'other'
  if (/\bengineering manager/.test(value)) return 'engineering-management'
  if (/\bdesign (?:engineer|technologist)/.test(value)) return 'design-engineering'
  if (/\bdesign systems?\b/.test(value)) return 'design-systems'
  if (/\bproduct designer|\bproduct design\b/.test(value)) return 'product-design'
  if (/\bproduct manager|\bproduct management\b/.test(value)) return 'product-management'
  if (/\bfull[- ]stack|\bproduct engineer/.test(value)) return 'product-engineering'
  if (/\bfront[- ]?end\b/.test(value)) return 'frontend'
  if (/\bback[- ]?end\b/.test(value)) return 'backend'
  if (/\bmobile\b|\bios\b|\bandroid\b/.test(value)) return 'mobile'
  return 'other'
}

const COLLABORATION_TARGET =
  '(?:(?:our|the|other|internal|external|cross[- ]?functional|adjacent|partner|non[- ]?engineering)\\s+)*' +
  '(?:product\\s+managers?|pms?|engineering\\s+managers?|software\\s+engineers?|backend\\s+engineers?|frontend\\s+engineers?|product\\s+engineers?|engineers?|product\\s+designers?|designers?|researchers?|stakeholders?|leadership|executives?|founders?|customers?|clients?|sales|marketing|legal|support|ops|operations|(?:backend|frontend|platform|data|infra(?:structure)?|product|design|engineering|security|other)\\s+teams?|teams?|partners?)'

const TEAM_COLLABORATION_CLAUSE = new RegExp(
  `\\b(?:collaborat\\w*|partner\\w*|work(?:ing)?|alongside|across)\\s+(?:closely\\s+|directly\\s+)?(?:with\\s+)?${COLLABORATION_TARGET}(?:\\s*(?:,|and|&|/)\\s*${COLLABORATION_TARGET})*\\b`,
  'gi',
)

function stripOtherTeamClauses(text: string): string {
  return text
    .replace(TEAM_COLLABORATION_CLAUSE, ' ')
    .replace(/\bretain ownership of [^.;\n]+/gi, ' ')
}

function familyFromDuties(text: string, title: string | null): RoleFamily {
  const rawBody = title ? text.replace(title, ' ') : text
  const body = stripOtherTeamClauses(rawBody)
  const skills = extractNamedSkills(body)
  const pmSignals = countFamily(skills, 'product-management') + (/\b(own the roadmap|product roadmap|prioriti[sz]e the backlog|success metrics)\b/i.test(body) ? 2 : 0)
  const scores: Array<[RoleFamily, number]> = [
    ['design-engineering', countFamily(skills, 'design-engineering')],
    ['design-systems', countFamily(skills, 'design-systems')],
    ['frontend', countFamily(skills, 'frontend')],
    ['mobile', countFamily(skills, 'mobile')],
    ['backend', countFamily(skills, 'backend')],
    ['product-management', pmSignals],
  ]
  scores.sort((a, b) => b[1] - a[1])
  if (scores[0][1] >= 2) return scores[0][0]
  return 'other'
}

function countFamily(skills: string[], family: RoleFamily): number {
  return skills.filter((skill) => FAMILY_SKILLS[family].includes(skill)).length
}

function dutyScore(text: string, title: string | null, family: RoleFamily): number {
  const body = stripOtherTeamClauses(title ? text.replace(title, ' ') : text)
  return countFamily(extractNamedSkills(body), family)
}

function countSkill(posting: string, skill: string): number {
  const needle = skill.replace(/-/g, ' ')
  const haystack = normalizeTerm(posting)
  const escaped = normalizeTerm(needle).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return haystack.match(new RegExp(`(?:^| )${escaped}(?: |$)`, 'g'))?.length ?? 0
}
