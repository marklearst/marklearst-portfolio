import { EVIDENCE, EVIDENCE_BY_ID, isEvidenceHref } from '../../data/evidence'
import { ADJACENCY } from './adjacency'
import { A2UI_EVENT_NAME, MATCH_CATALOG_ID, MATCH_SURFACE_ID } from './config'
import type { MatchResult, ScoredRequirement } from './types'

export const MATCH_CATALOG = {
  catalogId: MATCH_CATALOG_ID,
  version: '1.0',
  components: {
    Column: { required: ['children'] },
    Text: { required: ['text'] },
    MatchScore: { required: ['percent', 'explanation'] },
    Requirement: { required: ['text', 'status', 'reason'] },
    Split: { required: ['text'] },
    EvidenceLink: { required: ['href', 'label'] },
    Notice: { required: ['text'] },
  },
} as const

export type MatchComponentName = keyof typeof MATCH_CATALOG.components

export interface A2uiMessage {
  version: '1.0'
  createSurface?: { surfaceId: string; catalogId: string }
  updateComponents?: { surfaceId: string; components: A2uiComponent[] }
  updateDataModel?: { surfaceId: string; path?: string; value: unknown }
  deleteSurface?: { surfaceId: string }
}

export interface A2uiComponent {
  id: string
  component: string
  children?: string[]
  text?: string
  percent?: number
  explanation?: string
  status?: string
  reason?: string
  href?: string
  label?: string
  kind?: string
  shown?: number
  partial?: number
  missing?: number
}

export interface ValidatedSurface {
  ok: boolean
  error: string | null
  components: A2uiComponent[]
}

const STATUS_LABEL: Record<string, string> = {
  backed: 'Backed by evidence',
  partial: 'Partly backed',
  missing: 'Not shown on this site',
}

function strongestWork(result: MatchResult): Array<{ href: string; title: string; answers: string }> {
  const counts = new Map<string, { href: string; title: string; answers: string[] }>()
  for (const requirement of result.requirements) {
    if (requirement.conversation) continue
    const shownIds = (requirement.skills ?? []).filter((skill) => skill.shown).map((skill) => skill.id)
    let best: { href: string; title: string; count: number; openSource: boolean } | null = null
    for (const item of EVIDENCE) {
      const count = shownIds.filter((id) => item.shows.includes(id) || (id === 'filter-sort' && item.shows.includes('filter') && item.shows.includes('sort'))).length
      if (count === 0) continue
      if (
        !best ||
        count > best.count ||
        (count === best.count && Boolean(item.openSource) && !best.openSource) ||
        (count === best.count && Boolean(item.openSource) === best.openSource && item.title.localeCompare(best.title) < 0)
      ) {
        best = { href: item.href, title: item.title, count, openSource: Boolean(item.openSource) }
      }
    }
    if (!best || shownIds.length === 0) continue
    const key = `${best.href}::${best.title}`
    const current = counts.get(key) ?? { href: best.href, title: best.title, answers: [] }
    if (!current.answers.includes(requirement.text)) current.answers.push(requirement.text)
    counts.set(key, current)
  }
  return [...counts.values()]
    .sort((a, b) => b.answers.length - a.answers.length || a.title.localeCompare(b.title))
    .slice(0, 3)
    .map((item) => ({
      href: item.href,
      title: item.title,
      answers: item.answers.slice(0, 2).join('; '),
    }))
}

function countLine(result: MatchResult): string {
  const scored = result.requirements.filter((item) => !item.conversation && !item.aside)
  const required = scored.filter((item) => item.kind === 'required')
  const shown = required.filter((item) => item.status === 'backed').length
  const partial = required.filter((item) => item.status === 'partial').length
  const missing = required.filter((item) => item.status === 'missing').length
  const basis = result.score ? `This rests on ${result.score.judged} of ${result.score.total} lines.` : ''
  if (required.length === 0) return `No needs were scored. ${basis}`.trim()
  if (shown === required.length) return `All ${required.length} needs are shown. ${basis}`.trim()
  const bits = [`${shown} of ${required.length} needs are shown`]
  if (partial > 0) bits.push(`${partial} ${partial === 1 ? 'is' : 'are'} partly shown`)
  if (missing > 0) bits.push(`${missing} ${missing === 1 ? 'is' : 'are'} not`)
  return `${bits.join(' and ')}. ${basis}`.trim()
}

function appendRequirementGroups(components: A2uiComponent[], requirements: ScoredRequirement[]) {
  const groups: Array<{ id: string; label: string; pick: (requirement: ScoredRequirement) => boolean }> = [
    { id: 'core', label: 'Core needs', pick: (requirement) => requirement.importance === 'core' && !requirement.aside },
    { id: 'rest', label: 'Everything else', pick: (requirement) => requirement.importance !== 'core' && !requirement.conversation },
  ]

  for (const group of groups) {
    const ids: string[] = []
    requirements.forEach((requirement, index) => {
      if (!group.pick(requirement)) return
      const id = `req-${index + 1}`
      ids.push(id)
      const children = [`${id}-reason`]
      if (requirement.href && requirement.evidenceId && EVIDENCE_BY_ID[requirement.evidenceId]) {
        children.push(`${id}-link`)
      }
      components.push({
        id,
        component: 'Requirement',
        text: requirement.text,
        status: requirement.aside ? 'Not scored' : STATUS_LABEL[requirement.status],
        reason: requirement.reason,
        kind: requirement.importance === 'core' ? 'Core' : requirement.importance === 'nice-to-have' ? 'Nice to have' : 'Standard',
        children,
      })
      const close = (requirement.skills ?? [])
        .filter((skill) => !skill.shown)
        .map((skill) => ADJACENCY.find((entry) => entry.skill === skill.id)?.reason)
        .filter((note) => typeof note === 'string')
      const onlyClose = requirement.status === 'missing' && close.length > 0 && (requirement.skills ?? []).filter((skill) => !skill.shown).length <= 1
      components.push({
        id: `${id}-reason`,
        component: 'Text',
        text: onlyClose ? close.join(' ') : [requirement.reason, ...close].join(' '),
      })
      if (requirement.href && requirement.evidenceId && isEvidenceHref(requirement.href)) {
        components.push({
          id: `${id}-link`,
          component: 'EvidenceLink',
          href: requirement.href,
          label: requirement.evidenceTitle ?? 'Published work',
        })
      }
    })
    if (ids.length === 0) {
      components.push({ id: group.id, component: 'Column', children: [] })
      continue
    }
    components.push({ id: `${group.id}-label`, component: 'Text', text: group.label })
    components.push({
      id: group.id,
      component: 'Column',
      children: [`${group.id}-label`, ...ids],
    })
  }
}

export function createMatchSurfaceMessage(): A2uiMessage {
  return {
    version: '1.0',
    createSurface: { surfaceId: MATCH_SURFACE_ID, catalogId: MATCH_CATALOG_ID },
  }
}

export function buildDataModelUpdate(value: unknown, path?: string): A2uiMessage {
  return {
    version: '1.0',
    updateDataModel: {
      surfaceId: MATCH_SURFACE_ID,
      ...(path ? { path } : {}),
      value,
    },
  }
}

export function buildRoleSurfaceUpdate(roleLine: string): A2uiMessage {
  return {
    version: '1.0',
    updateComponents: {
      surfaceId: MATCH_SURFACE_ID,
      components: [
        { id: 'root', component: 'Column', children: ['role'] },
        { id: 'role', component: 'Text', text: roleLine },
      ],
    },
  }
}

export function buildProgressiveSurfaceUpdate(options: {
  roleLine: string
  requirements: ScoredRequirement[]
}): A2uiMessage {
  const scored = options.requirements.filter((item) => !item.conversation && !item.aside)
  const components: A2uiComponent[] = [
    { id: 'root', component: 'Column', children: ['role', 'split', 'core', 'rest'] },
    { id: 'role', component: 'Text', text: options.roleLine },
    {
      id: 'split',
      component: 'Split',
      text: 'Scored requirements',
      shown: scored.filter((item) => item.status === 'backed').length,
      partial: scored.filter((item) => item.status === 'partial').length,
      missing: scored.filter((item) => item.status === 'missing').length,
    },
  ]
  appendRequirementGroups(components, options.requirements)
  return {
    version: '1.0',
    updateComponents: { surfaceId: MATCH_SURFACE_ID, components },
  }
}

export function buildMatchSurfaceComponents(result: MatchResult): A2uiComponent[] {
  if (!result.score) {
    const asideIds: string[] = []
    // Keep the role reading once, above the notice, when the posting was read but not scored.
    const roleIds = result.roleLine ? ['role'] : []
    const components: A2uiComponent[] = [
      { id: 'root', component: 'Column', children: [...roleIds, 'score', 'aside'] },
      ...(result.roleLine ? [{ id: 'role', component: 'Text' as const, text: result.roleLine }] : []),
      { id: 'score', component: 'Notice', text: result.message },
    ]
    result.requirements.forEach((requirement, index) => {
      const id = `aside-${index + 1}`
      asideIds.push(id)
      components.push({ id, component: 'Requirement', text: requirement.text, status: 'Not scored', reason: requirement.reason, children: [`${id}-reason`] })
      components.push({ id: `${id}-reason`, component: 'Text', text: requirement.reason })
    })
    components.push({ id: 'aside', component: 'Column', children: asideIds })
    return components
  }
  const strongest = strongestWork(result)
  const components: A2uiComponent[] = [
    {
      id: 'root',
      component: 'Column',
      children: ['role', 'score', 'potential', 'split', 'strongest', 'core', 'rest', 'confirm', 'more'].filter((id) => (id !== 'potential' || result.score?.potential != null) && (id !== 'confirm' || result.excluded.length > 0)),
    },
    { id: 'role', component: 'Text', text: result.roleLine ?? 'I read the posting as written.' },
    { id: 'notice', component: 'Notice', text: result.message },
    { id: 'mode', component: 'Text', text: result.modeNote },
  ]

  components.push({
    id: 'score',
    component: 'MatchScore',
    percent: result.score.percent,
    explanation: countLine(result),
    shown: result.requirements.filter((item) => !item.conversation && item.status === 'backed').length,
    partial: result.requirements.filter((item) => !item.conversation && item.status === 'partial').length,
    missing: result.requirements.filter((item) => !item.conversation && item.status === 'missing').length,
  })

  if (result.score.potential != null) {
    components.push({
      id: 'potential',
      component: 'Text',
      text: `Potential ${result.score.potential}%, counting closely related work at half credit.`,
    })
  }

  const scored = result.requirements.filter((item) => !item.conversation && !item.aside)
  components.push({
    id: 'split',
    component: 'Split',
    text: 'Scored requirements',
    shown: scored.filter((item) => item.status === 'backed').length,
    partial: scored.filter((item) => item.status === 'partial').length,
    missing: scored.filter((item) => item.status === 'missing').length,
  })

  const strongestIds: string[] = []
  strongest.forEach((item, index) => {
    const id = `strong-${index + 1}`
    strongestIds.push(id)
    components.push({
      id,
      component: 'EvidenceLink',
      href: item.href,
      label: item.title,
      text: item.answers,
    })
  })
  components.push({
    id: 'strongest',
    component: 'Column',
    children: strongestIds.length > 0 ? ['strongest-label', ...strongestIds] : ['strongest-label'],
  })
  components.push({
    id: 'strongest-label',
    component: 'Text',
    text: strongestIds.length > 0 ? 'Strongest published work for this posting' : 'No published work was a strong match.',
  })

  appendRequirementGroups(components, result.requirements)

  const conversationIds: string[] = []
  result.requirements.forEach((requirement, index) => {
    if (!requirement.conversation) return
    const id = `talk-${index + 1}`
    conversationIds.push(id)
    components.push({
      id,
      component: 'Requirement',
      text: requirement.text,
      status: 'Better covered in a conversation',
      reason: requirement.reason,
      kind: requirement.kind === 'required' ? 'Required' : 'Nice to have',
      children: [`${id}-reason`],
    })
    components.push({ id: `${id}-reason`, component: 'Text', text: requirement.reason })
  })
  components.push({ id: 'conversation-label', component: 'Text', text: 'Better covered in a conversation' })
  components.push({
    id: 'conversation',
    component: 'Column',
    children:
      conversationIds.length > 0
        ? ['conversation-label', 'conversation-note', ...conversationIds]
        : ['conversation-label', 'conversation-note'],
  })
  components.push({
    id: 'conversation-note',
    component: 'Text',
    text: 'These lines are not part of the percentage.',
  })

  if (result.excluded.length > 0) {
    components.push({
      id: 'confirm',
      component: 'Notice',
      text: `Confirm with me: ${result.excluded.map((item) => item.text).join('; ')}`,
    })
  }

  components.push({
    id: 'more',
    component: 'Column',
    children: ['notice', 'mode', 'score-detail', 'excluded'],
  })
  components.push({
    id: 'score-detail',
    component: 'Text',
    text: result.score?.explanation ?? 'No scored requirements were found.',
  })
  components.push({
    id: 'excluded',
    component: 'Notice',
    text:
      result.excluded.length === 0
        ? 'No years, location, pay, or work-authorization lines were set aside.'
        : `Not scored: ${result.excluded.map((item) => item.text).join('; ')}`,
  })

  return components
}

export function buildMatchSurface(result: MatchResult): A2uiMessage[] {
  return [
    createMatchSurfaceMessage(),
    {
      version: '1.0',
      updateComponents: {
        surfaceId: MATCH_SURFACE_ID,
        components: buildMatchSurfaceComponents(result),
      },
    },
  ]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object'
}

export function validateA2uiMessage(input: unknown): { ok: true; message: A2uiMessage } | { ok: false; error: string } {
  if (!isRecord(input) || input.version !== '1.0') {
    return { ok: false, error: 'The interface update was not a valid A2UI 1.0 message.' }
  }

  if (input.createSurface) {
    if (!isRecord(input.createSurface) || typeof input.createSurface.surfaceId !== 'string') {
      return { ok: false, error: 'The surface could not be created.' }
    }
    if (input.createSurface.catalogId !== MATCH_CATALOG_ID) {
      return { ok: false, error: 'The surface asked for a catalog this page does not support.' }
    }
  }

  if (input.updateDataModel) {
    if (!isRecord(input.updateDataModel) || typeof input.updateDataModel.surfaceId !== 'string') {
      return { ok: false, error: 'The data model update was incomplete.' }
    }
  }

  if (input.updateComponents) {
    if (!isRecord(input.updateComponents) || !Array.isArray(input.updateComponents.components)) {
      return { ok: false, error: 'The component update was incomplete.' }
    }
    for (const raw of input.updateComponents.components) {
      if (!isRecord(raw) || typeof raw.id !== 'string' || typeof raw.component !== 'string') {
        return { ok: false, error: 'A component was missing its id or type.' }
      }
      if (!(raw.component in MATCH_CATALOG.components)) {
        return { ok: false, error: `Unknown component: ${raw.component}` }
      }
      if (raw.component === 'EvidenceLink') {
        if (typeof raw.href !== 'string' || !isEvidenceHref(raw.href)) {
          return { ok: false, error: 'A link was not in the published evidence index.' }
        }
      }
      if (typeof raw.href === 'string' && raw.component !== 'EvidenceLink') {
        return { ok: false, error: 'Only evidence links may carry a URL.' }
      }
    }
  }

  return { ok: true, message: input as unknown as A2uiMessage }
}

export function applyA2uiMessages(messages: unknown[]): ValidatedSurface {
  let created = false
  let components: A2uiComponent[] = []

  for (const raw of messages) {
    const checked = validateA2uiMessage(raw)
    if (!checked.ok) return { ok: false, error: checked.error, components: [] }
    const message = checked.message
    if (message.createSurface) {
      if (created) return { ok: false, error: 'The surface was created twice.', components: [] }
      created = true
    }
    if (message.updateDataModel) {
      if (!created) return { ok: false, error: 'Data arrived before the surface existed.', components: [] }
    }
    if (message.updateComponents) {
      if (!created) return { ok: false, error: 'Components arrived before the surface existed.', components: [] }
      components = message.updateComponents.components
    }
  }

  if (!created) return { ok: false, error: 'No surface was created.', components: [] }
  if (components.length === 0) {
    return { ok: true, error: null, components: [] }
  }
  if (!components.some((component) => component.id === 'root')) {
    return { ok: false, error: 'The surface has no root component.', components: [] }
  }
  return { ok: true, error: null, components }
}

export function a2uiCustomEventValue(message: A2uiMessage) {
  return { name: A2UI_EVENT_NAME, value: message }
}
