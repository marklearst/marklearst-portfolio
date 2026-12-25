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
  | 'other'

export type Importance = 'core' | 'standard' | 'nice-to-have'

export interface RoleReading {
  title: string | null
  family: RoleFamily
  fromTitle: boolean
  line: string
}

const FAMILY_SKILLS: Record<RoleFamily, readonly string[]> = {
  frontend: ['react', 'typescript', 'javascript', 'css', 'component-library', 'accessibility', 'nextjs'],
  'design-engineering': ['react', 'typescript', 'design-system', 'component-library', 'design-tokens', 'figma', 'storybook'],
  'design-systems': ['design-system', 'design-tokens', 'component-library', 'storybook', 'theming'],
  'product-design': ['figma', 'figma-prototyping', 'design-tokens'],
  'product-engineering': ['react', 'typescript', 'node', 'nextjs'],
  backend: ['go', 'kubernetes', 'postgresql', 'node', 'python'],
  mobile: ['swift', 'ios', 'react-native'],
  'product-management': ['specs', 'product-scoping'],
  other: [],
}

const GENERIC =
  /\b(communication|team player|fast[- ]paced|self[- ]starter|detail[- ]oriented|problem solving|collaborat|stakeholder|passionate|excellent)\b/i

export function readRole(text: string): RoleReading {
  const title = findTitle(text)
  if (title) {
    const family = familyFromText(title)
    if (family !== 'other') {
      return { title, family, fromTitle: true, line: `I read this as ${labelFamily(family)}, from the title “${title}”.` }
    }
  }
  const family = familyFromText(text)
  if (family !== 'other') {
    return {
      title,
      family,
      fromTitle: false,
      line: title
        ? `The title “${title}” was not enough, so I read the role as ${labelFamily(family)} from the duties.`
        : `There was no clear title, so I read the role as ${labelFamily(family)} from the duties.`,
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
  return family.replace('-', ' ')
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
  const recurs = skills.some((skill) => countSkill(posting, skill) >= 2) || (role.title ? skills.some((skill) => extractNamedSkills(role.title ?? '').includes(skill)) : false)
  if (specific && (related || recurs)) return 'core'
  return 'standard'
}

export function mergeKey(text: string): string {
  const skills = extractNamedSkills(text)
  if (skills.length > 0) return skills.slice().sort().join('|')
  return normalizeTerm(text)
}

function findTitle(text: string): string | null {
  const hiring = text.match(/\bhiring (?:a|an) ([A-Z][A-Za-z0-9+/#& -]{2,60}?)(?:\.|,|\n|$)/)
  if (hiring) return hiring[1].trim()
  const labeled = text.match(/^(?:job title|role|title)\s*[:：]\s*(.+)$/im)
  if (labeled) return labeled[1].trim()
  for (const raw of text.split(/\n+/)) {
    const line = raw.replace(/^[\s>*\-•]+/, '').trim()
    if (line.length < 4 || line.length > 48) continue
    if (/[.!?]$/.test(line)) continue
    if (/^(build|write|own|meet|document|must|required)\b/i.test(line)) continue
    if (familyFromText(line) !== 'other') return line
  }
  return null
}

function familyFromText(text: string): RoleFamily {
  const value = text.toLowerCase()
  if (/\bdesign engineer/.test(value)) return 'design-engineering'
  if (/\bdesign systems?\b/.test(value)) return 'design-systems'
  if (/\bproduct designer|\bproduct design\b/.test(value)) return 'product-design'
  if (/\bproduct manager|\bproduct management\b/.test(value)) return 'product-management'
  if (/\bfull[- ]stack|\bproduct engineer/.test(value)) return 'product-engineering'
  if (/\bfront[- ]?end\b/.test(value)) return 'frontend'
  if (/\bback[- ]?end\b/.test(value)) return 'backend'
  if (/\bmobile\b|\bios\b|\bandroid\b/.test(value)) return 'mobile'
  if (/\b(react|typescript|component library|design tokens)\b/.test(value)) return 'frontend'
  if (/\b(kubernetes|golang|postgres)\b/.test(value)) return 'backend'
  return 'other'
}

function countSkill(posting: string, skill: string): number {
  const aliases: Record<string, string> = {
    react: 'react',
    typescript: 'typescript',
  }
  const needle = aliases[skill] ?? skill.replace(/-/g, ' ')
  const haystack = normalizeTerm(posting)
  const escaped = normalizeTerm(needle).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return haystack.match(new RegExp(`(?:^| )${escaped}(?: |$)`, 'g'))?.length ?? 0
}
