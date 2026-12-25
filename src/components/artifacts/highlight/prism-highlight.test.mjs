import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { highlightLines, highlightSource } from './prism-highlight.ts'

const SRC = path.join(process.cwd(), 'src')

function sourceFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) return sourceFiles(full)
    return /\.(ts|tsx|mts|mjs|js)$/.test(entry.name) ? [full] : []
  })
}

test('server highlighting colors TypeScript, JSON, and CSS without reading node_modules at runtime', () => {
  const ts = highlightLines("const count: number = 1\n")
  assert.equal(ts.length, 2)
  assert.ok(ts[0].some((token) => token.style), 'TypeScript keywords get a color')
  assert.equal(ts[0].map((token) => token.text).join(''), 'const count: number = 1')

  const json = highlightSource('{\n  "color": "#fff"\n}', 'json')
  assert.equal(json.length, 3)
  assert.ok(json[1].some((token) => token.style), 'JSON keys get a color')

  const css = highlightSource('.card { color: red; }', 'css')
  assert.ok(css[0].some((token) => token.style), 'CSS properties get a color')
})

test('no server module resolves a package from disk at runtime, which the deployed function cannot do', () => {
  const offenders = sourceFiles(SRC).filter((file) => {
    if (file.endsWith('.test.mjs')) return false
    const text = fs.readFileSync(file, 'utf8')
    return /createRequire\s*\(/.test(text) || /require\.resolve\(\s*['"][^'"]*package\.json/.test(text)
  })
  assert.deepEqual(offenders.map((file) => path.relative(process.cwd(), file)), [])
})
