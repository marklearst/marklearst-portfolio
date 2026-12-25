import { normalizeTerm } from './text'

export interface SkillDef {
  id: string
  label: string
  aliases: readonly string[]
}

/** Named tools and practices a job line can ask for. Aliases are matched as whole phrases. */
export const SKILLS: readonly SkillDef[] = [
  { id: 'react-native', label: 'React Native', aliases: ['react native'] },
  { id: 'react', label: 'React', aliases: ['react 19', 'react.js', 'react'] },
  { id: 'typescript', label: 'TypeScript', aliases: ['typescript', 'ts'] },
  { id: 'javascript', label: 'JavaScript', aliases: ['javascript'] },
  { id: 'nextjs', label: 'Next.js', aliases: ['next.js', 'nextjs'] },
  { id: 'tailwind', label: 'Tailwind CSS', aliases: ['tailwind css', 'tailwind'] },
  { id: 'shadcn', label: 'shadcn/ui', aliases: ['shadcn ui', 'shadcn'] },
  { id: 'cva', label: 'class-variance-authority', aliases: ['class variance authority', 'class-variance-authority'] },
  { id: 'storybook', label: 'Storybook', aliases: ['storybook'] },
  { id: 'wcag-22', label: 'WCAG 2.2', aliases: ['wcag 2.2 aa', 'wcag 2.2'] },
  { id: 'wcag-21', label: 'WCAG 2.1', aliases: ['wcag 2.1 aa', 'wcag 2.1'] },
  { id: 'wcag', label: 'WCAG', aliases: ['wcag'] },
  { id: 'accessibility', label: 'accessibility', aliases: ['accessibility', 'accessible', 'a11y'] },
  { id: 'aria', label: 'ARIA', aliases: ['aria'] },
  { id: 'keyboard', label: 'keyboard', aliases: ['keyboard navigation', 'keyboard accessibility', 'keyboard checks', 'keyboard and focus', 'keyboard'] },
  { id: 'screen-reader', label: 'screen reader', aliases: ['screen reader', 'screen readers'] },
  { id: 'design-tokens', label: 'design tokens', aliases: ['design tokens', 'design token', 'tokens', 'token'] },
  { id: 'theming', label: 'theming', aliases: ['theming', 'multi brand', 'multi-brand'] },
  { id: 'design-system', label: 'design system', aliases: ['design systems', 'design system'] },
  { id: 'component-library', label: 'component library', aliases: ['component library', 'component libraries'] },
  { id: 'figma-variables', label: 'Figma Variables', aliases: ['figma variables'] },
  { id: 'figma', label: 'Figma', aliases: ['figma'] },
  { id: 'figma-auto-layout', label: 'Figma auto-layout', aliases: ['auto-layout', 'auto layout'] },
  { id: 'figma-prototyping', label: 'Figma prototyping', aliases: ['prototyping'] },
  { id: 'figma-library', label: 'Figma library hygiene', aliases: ['library hygiene'] },
  { id: 'msw', label: 'MSW', aliases: ['msw', 'mock service worker'] },
  { id: 'data-table', label: 'data tables', aliases: ['data-dense tables', 'data dense tables', 'data tables', 'data table'] },
  { id: 'row-selection', label: 'row selection', aliases: ['row selection', 'select rows'] },
  { id: 'filter', label: 'filtering', aliases: ['filtering', 'filter'] },
  { id: 'sort', label: 'sorting', aliases: ['sorting', 'sort'] },
  { id: 'filter-sort', label: 'filter and sort', aliases: ['filter and sort', 'filtering and sorting', 'sort and filter'] },
  { id: 'bulk-actions', label: 'bulk actions', aliases: ['bulk actions', 'bulk action'] },
  { id: 'ai-review', label: 'AI review', aliases: ['ai review ux', 'ai review', 'review queue', 'ai-generated content', 'ai generated content'] },
  { id: 'multi-step', label: 'multi-step workflows', aliases: ['multi-step workflows', 'multi step workflows'] },
  { id: 'unit-tests', label: 'unit tests', aliases: ['unit tests', 'unit test'] },
  { id: 'go', label: 'Go', aliases: ['golang', 'go'] },
  { id: 'postgresql', label: 'PostgreSQL', aliases: ['postgresql', 'postgres'] },
  { id: 'style-dictionary', label: 'Style Dictionary', aliases: ['style dictionary'] },
  { id: 'playwright', label: 'Playwright', aliases: ['playwright'] },
  { id: 'vitest', label: 'Vitest', aliases: ['vitest'] },
  { id: 'testing-library', label: 'Testing Library', aliases: ['testing library', 'react testing library'] },
  { id: 'jest', label: 'Jest', aliases: ['jest'] },
  { id: 'css', label: 'CSS', aliases: ['css'] },
  { id: 'html', label: 'HTML', aliases: ['html'] },
  { id: 'node', label: 'Node.js', aliases: ['node.js', 'nodejs', 'node'] },
  { id: 'dtcg', label: 'DTCG', aliases: ['dtcg'] },
  { id: 'mcp', label: 'MCP', aliases: ['mcp'] },
  { id: 'fhir', label: 'FHIR', aliases: ['fhir'] },
  { id: 'glucose', label: 'glucose data', aliases: ['glucose monitoring', 'glucose data', 'glucose'] },
  { id: 'swift', label: 'Swift', aliases: ['swift'] },
  { id: 'ios', label: 'iOS', aliases: ['ios', 'native ios'] },
  { id: 'python', label: 'Python', aliases: ['python'] },
  { id: 'kubernetes', label: 'Kubernetes', aliases: ['kubernetes'] },
  { id: 'cobol', label: 'COBOL', aliases: ['cobol'] },
  { id: 'payroll', label: 'payroll', aliases: ['payroll'] },
  { id: 'training', label: 'teaching', aliases: ['teaching', 'training'] },
  { id: 'mentoring', label: 'mentoring', aliases: ['mentoring', 'mentor'] },
  { id: 'vite', label: 'Vite', aliases: ['vite'] },
  { id: 'handoff', label: 'handoff', aliases: ['handoff tooling', 'handoff', 'design handoff'] },
  { id: 'component-docs', label: 'component documentation', aliases: ['component documentation', 'documented in storybook'] },
  { id: 'figma-libraries', label: 'Figma libraries', aliases: ['figma libraries', 'figma library'] },
  { id: 'user-research', label: 'user research', aliases: ['user research'] },
  { id: 'specs', label: 'specs', aliases: ['writing specs', 'product specs', 'product requirements', 'requirements and specs', 'specifications'] },
  { id: 'ai-products', label: 'AI products', aliases: ['ai products', 'ai product'] },
  { id: 'ruby', label: 'Ruby', aliases: ['ruby'] },
  { id: 'rails', label: 'Rails', aliases: ['ruby on rails', 'rails'] },
  { id: 'product-scoping', label: 'product scoping', aliases: ['product scoping', 'scope a product'] },
  { id: 'webpack', label: 'Webpack', aliases: ['webpack'] },
  { id: 'vue', label: 'Vue', aliases: ['vue', 'vue.js'] },
  { id: 'nuxt', label: 'Nuxt', aliases: ['nuxt', 'nuxt.js'] },
  { id: 'angular', label: 'Angular', aliases: ['angular'] },
  { id: 'svelte', label: 'Svelte', aliases: ['svelte'] },
  { id: 'swiftui', label: 'SwiftUI', aliases: ['swiftui'] },
  { id: 'graphql', label: 'GraphQL', aliases: ['graphql'] },
  { id: 'sql', label: 'SQL', aliases: ['sql'] },
  { id: 'kafka', label: 'Kafka', aliases: ['kafka'] },
  { id: 'terraform', label: 'Terraform', aliases: ['terraform'] },
  { id: 'aws', label: 'AWS', aliases: ['aws'] },
  { id: 'turborepo', label: 'Turborepo', aliases: ['turborepo'] },
  { id: 'monorepo', label: 'monorepo', aliases: ['monorepo', 'monorepos'] },
  { id: 'nx', label: 'Nx', aliases: ['nx'] },
  { id: 'jquery', label: 'jQuery', aliases: ['jquery'] },
  { id: 'php', label: 'PHP', aliases: ['php'] },
  { id: 'photoshop', label: 'Photoshop', aliases: ['photoshop'] },
  { id: 'radix', label: 'Radix', aliases: ['radix', 'radix ui'] },
  { id: 'motion', label: 'motion', aliases: ['motion and animation', 'animations', 'animation', 'motion'] },
  { id: 'dense-layouts', label: 'dense layouts', aliases: ['dense layouts', 'dense layout'] },
  { id: 'roadmap', label: 'roadmap', aliases: ['roadmap', 'roadmaps'] },
  { id: 'prioritization', label: 'prioritization', aliases: ['prioritization', 'prioritisation', 'prioritize', 'prioritise'] },
  { id: 'success-metrics', label: 'success metrics', aliases: ['success metrics', 'success metric'] },
  { id: 'idea-to-launch', label: 'idea to launch', aliases: ['idea to launch', 'idea to release', 'idea-to-launch', 'from idea to release'] },
  { id: 'js', label: 'JavaScript', aliases: ['js'] },
]

/** Phrases that plainly mean a skill already in the list. */
export const SKILL_SYNONYMS: ReadonlyArray<{ phrase: string; skill: string }> = [
  { phrase: 'reusable ui building blocks', skill: 'component-library' },
  { phrase: 'reusable ui components', skill: 'component-library' },
  { phrase: 'ui building blocks', skill: 'component-library' },
  { phrase: 'shared component library', skill: 'component-library' },
  { phrase: 'colors spacing and fonts', skill: 'design-tokens' },
  { phrase: 'colours spacing and fonts', skill: 'design-tokens' },
  { phrase: 'people with disabilities', skill: 'accessibility' },
  { phrase: 'everybody can use', skill: 'accessibility' },
  { phrase: 'next graphql', skill: 'nextjs' },
]

const SKILL_BY_ID = Object.fromEntries(SKILLS.map((skill) => [skill.id, skill])) as Record<string, SkillDef>

export function skillLabel(id: string): string {
  return SKILL_BY_ID[id]?.label ?? id
}

function hasPhrase(haystack: string, phrase: string): boolean {
  if (!phrase) return false
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`(?:^| )${escaped}(?: |$)`).test(haystack)
}

export function extractNamedSkills(text: string): string[] {
  const haystack = normalizeTerm(text)
  const found: string[] = []
  for (const synonym of SKILL_SYNONYMS) {
    if (hasPhrase(haystack, synonym.phrase) && !found.includes(synonym.skill)) found.push(synonym.skill)
  }
  const ordered = [...SKILLS].sort((a, b) => Math.max(...b.aliases.map((alias) => alias.length)) - Math.max(...a.aliases.map((alias) => alias.length)))
  for (const skill of ordered) {
    if (skill.aliases.some((alias) => hasPhrase(haystack, normalizeTerm(alias)))) {
      found.push(skill.id)
    }
  }
  let skills = found
  if (skills.includes('wcag-22') || skills.includes('wcag-21')) skills = skills.filter((id) => id !== 'wcag')
  if (skills.includes('react-native')) skills = skills.filter((id) => id !== 'react')
  if (skills.includes('figma-variables')) skills = skills.filter((id) => id !== 'figma')
  if (skills.includes('tailwind')) skills = skills.filter((id) => id !== 'css')
  if (skills.includes('js') && !skills.includes('javascript')) skills = skills.map((id) => (id === 'js' ? 'javascript' : id))
  if (/\bnext\b/i.test(text) && /\bgraphql\b/i.test(text) && !skills.includes('nextjs')) skills.push('nextjs')
  if (
    skills.includes('keyboard') &&
    !/\b(wcag|accessib|a11y|focus|screen reader|aria|voiceover|keyboard navigation|keyboard accessibility|keyboard checks)\b/i.test(text)
  ) {
    skills = skills.filter((id) => id !== 'keyboard')
  }
  return skills
}

const KNOWN_TECH = new Set([
  'cobol', 'kafka', 'terraform', 'ruby', 'rails', 'zorblax', 'graphql', 'aws', 'sql', 'php', 'jquery',
  'vue', 'angular', 'svelte', 'nuxt', 'swiftui', 'webpack', 'photoshop',
])

export function unrecognizedParts(text: string): string[] {
  let rest = ` ${normalizeTerm(text)} `
  const phrases = [
    ...SKILLS.flatMap((skill) => skill.aliases.map((alias) => normalizeTerm(alias))),
    ...SKILL_SYNONYMS.map((item) => item.phrase),
  ].sort((a, b) => b.length - a.length)
  for (const phrase of phrases) {
    if (!phrase) continue
    rest = rest.replace(new RegExp(`(?:^| )${phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?= |$)`, 'g'), ' ')
  }
  const originalWords = text.split(/[^A-Za-z0-9.+#]+/).filter(Boolean)
  const sentence = text.replace(/^[^A-Za-z]+/, '')
  const midCaps = new Set<string>()
  for (const match of sentence.matchAll(/(^|[^A-Za-z0-9])([A-Za-z][A-Za-z0-9.+#]*)/g)) {
    const prefix = match[1] ?? ''
    const word = match[2] ?? ''
    const before = sentence.slice(0, match.index ?? 0).trimEnd()
    if (prefix === '' || before.endsWith(':') || before.endsWith('/')) continue
    if (/^[A-Z]/.test(word) || /[a-z][A-Z]/.test(word)) midCaps.add(normalizeTerm(word))
  }
  const genericAcronyms = new Set(['ui', 'ux', 'api', 'apis', 'b2b', 'saas'])
  const onlyName = originalWords.length === 1
  return rest
    .split(' ')
    .map((word) => word.trim())
    .filter((word) => {
      if (!word || /^\d+\+?$/.test(word) || genericAcronyms.has(word)) return false
      if (KNOWN_TECH.has(word)) return true
      if ((/[+#]/.test(word) && /[a-z]/.test(word)) || (/\d/.test(word) && /[a-z]/.test(word))) return true
      if (midCaps.has(word)) return true
      if (onlyName && /^[A-Z]/.test(originalWords[0] ?? '')) return true
      return false
    })
}

export const GENERIC_TRAITS =
  /\b(self[- ]starter|communication|teamwork|team player|attention to detail|detail[- ]oriented|great teammate|care about quality)\b/i

export function looksConcrete(text: string): boolean {
  if (extractNamedSkills(text).length > 0) return true
  if (text.includes(',')) return true
  if (/\b(build|write|maintain|administer|chart|charting|assess|license|roadmap|research|prioriti[sz]e|train|scope|ship|medication|patient|clinical|keyboard|nurse|nursing)\b/i.test(text)) return true
  const words = text.trim().split(/\s+/)
  if (words.length === 1 && /^[A-Z]/.test(words[0] ?? '')) return true
  return words.slice(1).some((word) => /^[A-Z][A-Za-z0-9.+#/-]{1,}$/.test(word.replace(/[^A-Za-z0-9.+#/-]/g, '')))
}

export function isPitchText(text: string): boolean {
  return /\b(our goal|our mission|about us|who we are|we are a|we're a|builds .{0,40} to|what we offer|the opportunity|what to expect)\b/i.test(text)
}
