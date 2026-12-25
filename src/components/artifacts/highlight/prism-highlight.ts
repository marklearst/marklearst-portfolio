/**
 * Colors code on the server with the same Prism grammar and theme the site's CodeBlock uses.
 *
 * Prism is imported statically so the bundler packs it into the server output. Looking it up at
 * runtime through react-syntax-highlighter's package.json worked during the build, but that file
 * is not part of the deployed function, so any artifact page rendered on request crashed with
 * "Cannot find module 'react-syntax-highlighter/package.json'".
 */

import type { CSSProperties } from 'react'
import PrismCore from 'prismjs/components/prism-core.js'
import 'prismjs/components/prism-clike.js'
import 'prismjs/components/prism-javascript.js'
import 'prismjs/components/prism-typescript.js'
import 'prismjs/components/prism-json.js'
import 'prismjs/components/prism-css.js'
import { codeTheme } from '@/components/content/code-theme'

export type CodeToken = { text: string; style?: CSSProperties }
export type CodeLines = CodeToken[][]
export type HighlightLanguage = 'typescript' | 'json' | 'css'

type PrismToken = {
  type: string
  alias?: string | string[]
  content: string | PrismToken | Array<string | PrismToken>
}
type PrismLike = {
  tokenize: (code: string, grammar: unknown) => Array<string | PrismToken>
  languages: Record<string, unknown>
}

const prism = PrismCore as unknown as PrismLike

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

export function highlightSource(code: string, language: HighlightLanguage): CodeLines {
  const flat: CodeToken[] = []
  flatten(prism.tokenize(code, prism.languages[language]), undefined, flat)
  const lines: CodeLines = [[]]
  for (const token of flat) {
    token.text.split('\n').forEach((part, index) => {
      if (index > 0) lines.push([])
      if (part) lines[lines.length - 1].push(token.style ? { text: part, style: token.style } : { text: part })
    })
  }
  return lines
}

export function highlightLines(code: string): CodeLines {
  return highlightSource(code, 'typescript')
}
