import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import test from 'node:test'
import { productionIdent } from './build.mjs'

test('the inspector source map matches Next production CSS module names', () => {
  const ident = productionIdent('src/components/case-study/CaseStudyLayout.module.css', 'title')
  assert.match(ident, /^CaseStudyLayout_title__[\w-]{5}$/)
  const other = productionIdent('src/components/about/AboutLayout.module.css', 'title')
  assert.notEqual(ident, other)
})

test('generated inspector files are current', () => {
  const result = spawnSync(process.execPath, ['scripts/inspector/build.mjs', '--check'], { encoding: 'utf8' })
  assert.equal(result.status, 0, result.stderr || result.stdout)
})
