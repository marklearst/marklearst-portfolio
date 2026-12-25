import map from './generated/css-modules.json'
import type { SourceLocation } from './types'

const DEV_CLASS = /^(.+)-module__[\w-]+__(.+)$/
const PRODUCTION_CLASS = /^(.+)_([^_]+)__.+$/

interface ModuleRecord {
  file: string
  name: string
  classes: Record<string, number>
  idents?: Record<string, string>
}

const modules: ModuleRecord[] = Object.entries(map as Record<string, { name: string; classes: Record<string, number>; idents?: Record<string, string> }>).map(([file, entry]) => ({
  file,
  name: entry.name,
  classes: entry.classes,
  idents: entry.idents,
}))

const byName = new Map<string, ModuleRecord[]>()
const byIdent = new Map<string, { file: string; local: string; line: number }>()
for (const entry of modules) {
  byName.set(entry.name, [...(byName.get(entry.name) ?? []), entry])
  for (const [local, ident] of Object.entries(entry.idents ?? {})) {
    byIdent.set(ident, { file: entry.file, local, line: entry.classes[local] })
  }
}

function locate(file: string, local: string, line: number): SourceLocation {
  const base = file.split('/').at(-1) ?? file
  return { label: `${base} .${local}`, file, line }
}

function pick(candidates: ModuleRecord[], local: string, classNames: readonly string[]): SourceLocation | null {
  const matches = candidates.filter((entry) => entry.classes[local] != null)
  if (matches.length === 1) return locate(matches[0].file, local, matches[0].classes[local])
  if (matches.length < 2) return null
  const scored = matches.map((entry) => ({
    entry,
    hits: classNames.filter((name) => {
      const dev = DEV_CLASS.exec(name)
      if (dev && dev[1] === entry.name && entry.classes[dev[2]] != null) return true
      const production = PRODUCTION_CLASS.exec(name)
      return Boolean(production && production[1] === entry.name && entry.classes[production[2]] != null)
        || Object.values(entry.idents ?? {}).includes(name)
    }).length,
  })).sort((a, b) => b.hits - a.hits)
  if (scored[0].hits > 0 && scored[0].hits !== scored[1]?.hits) {
    const match = scored[0].entry
    return locate(match.file, local, match.classes[local])
  }
  return null
}

/** A unique file and line for this element's CSS module class, or null when the match is not reliable. */
export function sourceLocation(element: Element): SourceLocation | null {
  const classNames = [...element.classList]
  for (const name of classNames) {
    const stored = byIdent.get(name)
    if (stored) return locate(stored.file, stored.local, stored.line)
  }
  for (const name of classNames) {
    const production = PRODUCTION_CLASS.exec(name)
    if (production) {
      const found = pick(byName.get(production[1]) ?? [], production[2], classNames)
      if (found) return found
    }
    const dev = DEV_CLASS.exec(name)
    if (!dev) continue
    const found = pick(byName.get(dev[1]) ?? [], dev[2], classNames)
    if (found) return found
  }
  return null
}

export function sourceHref(location: SourceLocation, commit: string | null) {
  const ref = commit && /^[0-9a-f]{7,40}$/i.test(commit) ? commit : 'main'
  return `https://github.com/marklearst/marklearst-portfolio/blob/${ref}/${location.file}#L${location.line}`
}
