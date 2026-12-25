/** Colors the review queue excerpts on the server with the same Prism grammar and theme the site's CodeBlock uses. */

import { createRequire } from 'node:module'
import path from 'node:path'
import type { CSSProperties } from 'react'
import { codeTheme } from '@/components/content/code-theme'

export type CodeToken = { text: string; style?: CSSProperties }
export type CodeLines = CodeToken[][]

type PrismToken = {
  type: string
  alias?: string | string[]
  content: string | PrismToken | Array<string | PrismToken>
}
type PrismLike = {
  tokenize: (code: string, grammar: unknown) => Array<string | PrismToken>
  languages: Record<string, unknown>
}

// Resolved from the project root, because the bundler rewrites import.meta.url.
const require = createRequire(path.join(process.cwd(), 'package.json'))
const fromHighlighter = createRequire(require.resolve('react-syntax-highlighter/package.json'))

function loadPrism(): PrismLike {
  const prism = fromHighlighter('prismjs/components/prism-core.js') as PrismLike
  for (const language of ['clike', 'javascript', 'typescript']) {
    fromHighlighter(`prismjs/components/prism-${language}.js`)
  }
  return prism
}

function styleFor(token: PrismToken): CSSProperties | undefined {
  const aliases = Array.isArray(token.alias) ? token.alias : token.alias ? [token.alias] : []
  let style: CSSProperties | undefined
  for (const name of [token.type, ...aliases]) {
    const found = codeTheme[name]
    if (found) style = { ...style, ...found }
  }
  return style
}

function flatten(nodes: Array<string | PrismToken>, inherited: CSSProperties | undefined, out: CodeToken[]) {
  for (const node of nodes) {
    if (typeof node === 'string') {
      out.push(inherited ? { text: node, style: inherited } : { text: node })
      continue
    }
    const merged = { ...inherited, ...styleFor(node) }
    const own = Object.keys(merged).length ? merged : undefined
    if (typeof node.content === 'string') {
      out.push(own ? { text: node.content, style: own } : { text: node.content })
    } else {
      flatten(Array.isArray(node.content) ? node.content : [node.content], own, out)
    }
  }
}

export function highlightLines(code: string): CodeLines {
  const prism = loadPrism()
  const flat: CodeToken[] = []
  flatten(prism.tokenize(code, prism.languages.typescript), undefined, flat)
  const lines: CodeLines = [[]]
  for (const token of flat) {
    token.text.split('\n').forEach((part, index) => {
      if (index > 0) lines.push([])
      if (part) lines[lines.length - 1].push(token.style ? { text: part, style: token.style } : { text: part })
    })
  }
  return lines
}
