/** Pull a marked region out of a source file. The markers stay in the file. */

export function excerptRegion(source: string, name: string): string {
  const start = `excerpt:${name}-start`
  const end = `excerpt:${name}-end`
  const from = source.indexOf(start)
  const to = source.indexOf(end)
  if (from < 0 || to < 0 || to <= from) {
    throw new Error(`Missing excerpt region ${name}`)
  }
  const body = source.slice(from + start.length, to)
  const lines = body.replace(/^[^\n]*\n/, '').replace(/\n[^\n]*$/, '').split('\n')
  const indent = Math.min(...lines.filter((line) => line.trim()).map((line) => line.match(/^ */)?.[0].length ?? 0))
  return lines.map((line) => line.slice(indent)).join('\n').trimEnd()
}

export const REVIEW_QUEUE_EXCERPTS = ['speed', 'chunk', 'confidence', 'fail'] as const
export type ReviewQueueExcerpt = (typeof REVIEW_QUEUE_EXCERPTS)[number]
