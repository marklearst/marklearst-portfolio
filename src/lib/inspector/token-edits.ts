import { authoredValue, cssVar, DEFAULT_SELECTION, FONT_SIZES, fluidAdapterChange, hasToken, tokenGraph, tokenSource, type GraphEdits } from './graph'
import { rebrandLiterals } from './rebrand'
import type { ResolvedChain, TokenChange } from './types'

export type EditKind = TokenChange['kind']

export interface TokenEdits {
  references: Record<string, string>
  dimensions: Record<string, { value: number; unit: 'px' }>
  hue: number | null
}

export const emptyEdits = (): TokenEdits => ({ references: {}, dimensions: {}, hue: null })

const RADIUS_MAX = 24

export function graphEdits(edits: TokenEdits, brandLiterals: GraphEdits['literals']): GraphEdits {
  return {
    literals: brandLiterals ?? null,
    dimensions: Object.keys(edits.dimensions).length ? edits.dimensions : null,
    references: Object.keys(edits.references).length ? edits.references : null,
  }
}

export function fontSizeScale() {
  return FONT_SIZES.map((path) => ({
    path,
    text: tokenGraph().chain(path, DEFAULT_SELECTION)!.value.text,
  }))
}

export function builtPixels(path: string): number {
  const value = tokenGraph().resolve(path, DEFAULT_SELECTION) as { value: number; unit: string }
  if (value.unit === 'px') return value.value
  return Math.round(value.value * 16)
}

export function spaceRange(path: string) {
  const built = builtPixels(path)
  return { min: Math.max(0, Math.round(built / 2)), max: Math.round(built * 2), built }
}

export function radiusRange() {
  return { min: 0, max: RADIUS_MAX }
}

/** The editable token at the end of a chain, if this property can be changed. */
export function editableOf(propertyId: string, chain: ResolvedChain): { kind: EditKind; path: string; role: string } | null {
  const last = chain.steps.at(-1)?.path
  const first = chain.steps[0]?.path
  if (!last || !first) return null
  if (propertyId === 'size' && last.startsWith('font.size.')) {
    const role = [...chain.steps].reverse().find((step) => /^semantic\.type\.[^.]+\.size$/.test(step.path))
    return role ? { kind: 'type', path: role.path, role: role.path } : null
  }
  if (propertyId === 'radius' && last.startsWith('radius.')) return { kind: 'radius', path: last, role: first }
  if ((propertyId === 'padding' || propertyId === 'gap' || propertyId === 'margin') && last.startsWith('space.')) {
    return { kind: 'space', path: last, role: first }
  }
  if (chain.steps.some((step) => step.path === 'semantic.color.accent.primary' || step.path === 'semantic.color.accent.text' || step.path.startsWith('color.brand.'))) {
    return { kind: 'accent', path: 'semantic.color.accent.primary', role: first }
  }
  return null
}

export function changeList(edits: TokenEdits, hue: number, builtHue: number): TokenChange[] {
  const graph = tokenGraph()
  const changes: TokenChange[] = []
  for (const [path, target] of Object.entries(edits.references)) {
    const original = graph.chain(path, DEFAULT_SELECTION)?.steps.at(-1)?.path ?? path
    if (target === original) continue
    changes.push({ id: `type:${path}`, kind: 'type', path, original, current: target })
  }
  for (const [path, value] of Object.entries(edits.dimensions)) {
    const original = graph.chain(path, DEFAULT_SELECTION)?.value.text ?? ''
    const current = `${value.value}px`
    if (current === original) continue
    changes.push({
      id: `${path.startsWith('radius.') ? 'radius' : 'space'}:${path}`,
      kind: path.startsWith('radius.') ? 'radius' : 'space',
      path,
      original,
      current,
    })
  }
  if (edits.hue !== null && hue !== builtHue) {
    changes.push({
      id: 'accent',
      kind: 'accent',
      path: 'semantic.color.accent.primary',
      original: graph.chain('semantic.color.accent.primary', DEFAULT_SELECTION)!.value.text,
      current: String(hue),
    })
  }
  return changes
}

export function dtcgDimension(px: number) {
  return { $type: 'dimension', $value: { value: px, unit: 'px' } }
}

export interface TokenPatch {
  file: string
  path: string
  from: unknown
  to: unknown
}

/** The DTCG edits a visitor would paste into the token files. */
export function patchesFor(edits: TokenEdits, hue: number, builtHue: number): TokenPatch[] {
  const patches: TokenPatch[] = []
  for (const [path, target] of Object.entries(edits.references)) {
    const source = tokenSource(path)
    if (!source) continue
    patches.push({ file: source.file, path, from: authoredValue(path), to: `{${target}}` })
    const fluid = fluidAdapterChange(path, target)
    if (fluid) {
      patches.push({
        file: 'src/tokens/css-adapter.json',
        path: `tailwind.${fluid.alias}`,
        from: { token: path, css: fluid.from },
        to: { token: path, css: fluid.to },
      })
    }
  }
  for (const [path, value] of Object.entries(edits.dimensions)) {
    const source = tokenSource(path)
    if (!source) continue
    patches.push({
      file: source.file,
      path,
      from: authoredValue(path),
      to: { value: value.value, unit: 'px' },
    })
  }
  if (edits.hue !== null && hue !== builtHue) {
    for (const [path, color] of Object.entries(rebrandLiterals(hue))) {
      const source = tokenSource(path)
      if (!source) continue
      patches.push({
        file: source.file,
        path,
        from: authoredValue(path),
        to: { colorSpace: color.colorSpace, components: color.components, hex: color.hex },
      })
    }
  }
  return patches
}

export function formatPatch(patches: readonly TokenPatch[]): string {
  return `${JSON.stringify(patches, null, 2)}\n`
}

/** Apply a copied patch to a parsed token file. Used by the test that checks the page and the file agree. */
export function applyPatch(document: Record<string, unknown>, path: string, value: unknown) {
  const parts = path.split('.')
  let node: Record<string, unknown> = document
  for (const part of parts.slice(0, -1)) {
    const next = node[part]
    if (!next || typeof next !== 'object') throw new Error(`No token at ${path}`)
    node = next as Record<string, unknown>
  }
  const leaf = node[parts.at(-1)!]
  if (!leaf || typeof leaf !== 'object') throw new Error(`No token at ${path}`)
  ;(leaf as { $value: unknown }).$value = value
}

export function clampDimension(kind: 'radius' | 'space', path: string, px: number) {
  const rounded = Math.round(px)
  if (kind === 'radius') return Math.min(RADIUS_MAX, Math.max(0, rounded))
  const { min, max } = spaceRange(path)
  return Math.min(max, Math.max(min, rounded))
}

export function nextFontSize(current: string, direction: -1 | 1) {
  const index = FONT_SIZES.indexOf(current)
  if (index < 0) return current
  return FONT_SIZES[Math.min(FONT_SIZES.length - 1, Math.max(0, index + direction))]
}

export function cssName(path: string) {
  return cssVar(path)
}

export function known(path: string) {
  return hasToken(path)
}
