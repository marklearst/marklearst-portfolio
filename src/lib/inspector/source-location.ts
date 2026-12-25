import map from './generated/css-modules.json'
import type { SourceLocation } from './types'

const DEV_CLASS = /^(.+)-module__[\w-]+__(.+)$/

interface ModuleRecord {
  file: string
  name: string
  classes: Record<string, { line: number; ident: string }>
}

const modules = (map as unknown as { modules: ModuleRecord[]; byIdent: Record<string, { file: string; local: string; line: number }> }).modules
const byIdent = (map as unknown as { byIdent: Record<string, { file: string; local: string; line: number }> }).byIdent
const byName = new Map<string, ModuleRecord[]>()
for (const entry of modules) {
  byName.set(entry.name, [...(byName.get(entry.name) ?? []), entry])
}

function locate(file: string, local: string, line: number): SourceLocation {
  const base = file.split('/').at(-1) ?? file
  return { label: `${base} .${local}`, file, line }
}

function fromDev(moduleName: string, local: string, classNames: readonly string[]): SourceLocation | null {
  const candidates = (byName.get(moduleName) ?? []).filter((entry) => entry.classes[local])
  if (candidates.length === 1) {
    const match = candidates[0]
    return locate(match.file, local, match.classes[local].line)
  }
  if (candidates.length < 2) return null
  // Two files share a name. Keep the one whose other classes also sit on this element.
  const scored = candidates.map((entry) => ({
    entry,
    hits: classNames.filter((name) => {
      const dev = DEV_CLASS.exec(name)
      return Boolean(dev && dev[1] === moduleName && entry.classes[dev[2]])
        || Object.values(entry.classes).some((item) => item.ident === name)
    }).length,
  })).sort((a, b) => b.hits - a.hits)
  if (scored[0].hits > 0 && scored[0].hits !== scored[1]?.hits) {
    const match = scored[0].entry
    return locate(match.file, local, match.classes[local].line)
  }
  return null
}

/** A unique file and line for this element's CSS module class, or null when the match is not reliable. */
export function sourceLocation(element: Element): SourceLocation | null {
  const classNames = [...element.classList]
  for (const name of classNames) {
    const built = byIdent[name]
    if (built) return locate(built.file, built.local, built.line)
  }
  for (const name of classNames) {
    const dev = DEV_CLASS.exec(name)
    if (!dev) continue
    const found = fromDev(dev[1], dev[2], classNames)
    if (found) return found
  }
  return null
}

export function sourceHref(location: SourceLocation, commit: string | null) {
  const ref = commit && /^[0-9a-f]{7,40}$/i.test(commit) ? commit : 'main'
  return `https://github.com/marklearst/marklearst-portfolio/blob/${ref}/${location.file}#L${location.line}`
}
