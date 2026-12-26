import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const dir = path.dirname(new URL(import.meta.url).pathname)
const workBrowserSrc = fs.readFileSync(path.join(dir, 'WorkBrowser.tsx'), 'utf8')
const featuredCssSrc = fs.readFileSync(path.join(dir, 'FeaturedWork.module.css'), 'utf8')

test('WorkBrowser sets hidden on inactive tabpanels so they cannot stack or bleed', () => {
  assert.match(workBrowserSrc, /hidden={value !== item.id}/)
  assert.match(workBrowserSrc, /data-active={value === item.id}/)
  assert.match(workBrowserSrc, /inert={value !== item.id}/)
})

test('FeaturedWork.module.css hides inactive panels with display: none and anchors .panels', () => {
  assert.match(featuredCssSrc, /\.panels\s*\{[^}]*position:\s*relative/)
  assert.match(featuredCssSrc, /\.panel\[hidden\][\s\S]*?display:\s*none;/)
})
