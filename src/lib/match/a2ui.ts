import { EVIDENCE_BY_ID, isEvidenceHref } from '../../data/evidence'
import { A2UI_EVENT_NAME, MATCH_CATALOG_ID, MATCH_SURFACE_ID } from './config'
import type { MatchResult } from './types'

export const MATCH_CATALOG = {
  catalogId: MATCH_CATALOG_ID,
  version: '1.0',
  components: {
    Column: { required: ['children'] },
    Text: { required: ['text'] },
    MatchScore: { required: ['percent', 'explanation'] },
    Requirement: { required: ['text', 'status', 'reason'] },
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

function strongestWork(result: MatchResult): Array<{ href: string; title: string }> {
  const counts = new Map<string, { href: string; title: string; count: number }>()
  for (const requirement of result.requirements) {
    if (requirement.status !== 'backed' || !requirement.href || !requirement.evidenceTitle) continue
    if (!isEvidenceHref(requirement.href)) continue
    const current = counts.get(requirement.href)
    if (current) current.count += 1
    else counts.set(requirement.href, { href: requirement.href, title: requirement.evidenceTitle, count: 1 })
  }
  return [...counts.values()]
    .sort((a, b) => b.count - a.count || a.title.localeCompare(b.title))
    .slice(0, 3)
    .map(({ href, title }) => ({ href, title }))
}

export function buildMatchSurface(result: MatchResult): A2uiMessage[] {
  const strongest = strongestWork(result)
  const components: A2uiComponent[] = [
    {
      id: 'root',
      component: 'Column',
      children: ['score', 'strongest', 'shown', 'partial', 'missing', 'more'],
    },
    { id: 'notice', component: 'Notice', text: result.message },
    { id: 'mode', component: 'Text', text: result.modeNote },
  ]

  if (result.score) {
    components.push({
      id: 'score',
      component: 'MatchScore',
      percent: result.score.percent,
      explanation: `${result.score.percent}% of the scored requirements are backed by published work on this site. Required items count twice as much as nice-to-haves. A partial match counts half.`,
    })
  } else {
    components.push({
      id: 'score',
      component: 'Notice',
      text: result.message || 'No percentage is shown until there are scored requirements.',
    })
  }

  const strongestIds: string[] = []
  strongest.forEach((item, index) => {
    const id = `strong-${index + 1}`
    strongestIds.push(id)
    components.push({
      id,
      component: 'EvidenceLink',
      href: item.href,
      label: item.title,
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

  const groups: Array<{ id: string; status: 'backed' | 'partial' | 'missing'; label: string }> = [
    { id: 'shown', status: 'backed', label: 'Shown' },
    { id: 'partial', status: 'partial', label: 'Partly shown' },
    { id: 'missing', status: 'missing', label: 'Not shown' },
  ]

  for (const group of groups) {
    const ids: string[] = []
    result.requirements.forEach((requirement, index) => {
      if (requirement.status !== group.status) return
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
        status: STATUS_LABEL[requirement.status],
        reason: requirement.reason,
        kind: requirement.kind === 'required' ? 'Required' : 'Nice to have',
        children,
      })
      components.push({ id: `${id}-reason`, component: 'Text', text: requirement.reason })
      if (requirement.href && requirement.evidenceId && isEvidenceHref(requirement.href)) {
        components.push({
          id: `${id}-link`,
          component: 'EvidenceLink',
          href: requirement.href,
          label: requirement.evidenceTitle ?? 'Published work',
        })
      }
    })
    components.push({ id: `${group.id}-label`, component: 'Text', text: group.label })
    components.push({
      id: group.id,
      component: 'Column',
      children: ids.length > 0 ? [`${group.id}-label`, ...ids] : [`${group.id}-label`, `${group.id}-empty`],
    })
    if (ids.length === 0) {
      components.push({
        id: `${group.id}-empty`,
        component: 'Text',
        text: group.status === 'missing' ? 'No gaps in the scored requirements.' : 'None.',
      })
    }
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

  return [
    {
      version: '1.0',
      createSurface: { surfaceId: MATCH_SURFACE_ID, catalogId: MATCH_CATALOG_ID },
    },
    {
      version: '1.0',
      updateComponents: { surfaceId: MATCH_SURFACE_ID, components },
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
