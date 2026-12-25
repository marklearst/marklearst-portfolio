import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { computedTypePx, DEFAULT_SELECTION, editedGraph, FONT_SIZES, tokenGraph } from './graph.ts'
import { applyPatch, formatPatch, patchesFor } from './token-edits.ts'
import { productionIdent } from '../../../scripts/inspector/build.mjs'
import map from './generated/css-modules.json' with { type: 'json' }

test('a copied type-size patch changes the parsed token file to the value the graph resolves', async () => {
  const file = JSON.parse(await readFile(new URL('../../tokens/semantic.tokens.json', import.meta.url), 'utf8'))
  const patches = patchesFor({ references: { 'semantic.type.title.size': 'font.size.500' }, dimensions: {}, hue: null }, 23, 23)
  assert.equal(patches[0].file, 'src/tokens/semantic.tokens.json')
  assert.equal(patches[0].from, '{font.size.600}')
  assert.equal(patches[0].to, '{font.size.500}')
  assert.equal(patches[1].file, 'src/tokens/css-adapter.json')
  assert.equal(patches[1].path, 'tailwind.--text-title')
  assert.match(String(patches[1].to.css), /^clamp\(/)
  assert.notEqual(patches[1].to.css, patches[1].from.css)
  applyPatch(file, patches[0].path, patches[0].to)
  assert.equal(file.semantic.type.title.size.$value, '{font.size.500}')
  const resolved = editedGraph({ references: { 'semantic.type.title.size': 'font.size.500' } })
    .chain('semantic.type.title.size', DEFAULT_SELECTION)
  assert.equal(resolved?.steps.at(-1)?.path, 'font.size.500')
  assert.equal(resolved?.value.text, tokenGraph().chain('font.size.500', DEFAULT_SELECTION)?.value.text)
  assert.match(formatPatch(patches), /semantic\.type\.title\.size/)
  assert.match(formatPatch(patches), /css-adapter\.json/)
})

test('each type step changes the computed size at 390 and 1440', () => {
  const roles = [
    ['semantic.type.title.size', 'font.size.600'],
    ['semantic.type.heading.size', 'font.size.500'],
    ['semantic.type.body.size', 'font.size.300'],
    ['semantic.type.ui.size', 'font.size.200'],
    ['semantic.type.specimen.size', 'font.size.800'],
    ['semantic.type.display.size', 'font.size.700'],
  ]
  for (const width of [390, 1440]) {
    for (const [role, built] of roles) {
      const before = computedTypePx(role, built, width)
      for (const step of FONT_SIZES) {
        if (step === built) continue
        const next = computedTypePx(role, step, width)
        assert.notEqual(next, before, `${role} ${built} to ${step} at ${width}`)
      }
    }
  }
})

test('a copied spacing patch writes the DTCG pixel value the page uses', async () => {
  const file = JSON.parse(await readFile(new URL('../../tokens/base.tokens.json', import.meta.url), 'utf8'))
  const patches = patchesFor({ references: {}, dimensions: { 'space.4': { value: 20, unit: 'px' } }, hue: null }, 23, 23)
  applyPatch(file, 'space.4', patches[0].to)
  assert.deepEqual(file.space['4'].$value, { value: 20, unit: 'px' })
  const resolved = editedGraph({ dimensions: { 'space.4': { value: 20, unit: 'px' } } }).chain('space.4', DEFAULT_SELECTION)
  assert.equal(resolved?.value.text, '20px')
})

test('production class names stay unique across files that share a local name', () => {
  const title = Object.entries(map).filter(([, entry]) => entry.classes.title != null)
  assert.ok(title.length > 1)
  const idents = title.map(([file]) => productionIdent(file, 'title'))
  assert.equal(new Set(idents).size, idents.length)
  for (const [file, entry] of title) {
    const ident = productionIdent(file, 'title')
    assert.match(ident, new RegExp(`^${entry.name}_title__`))
    assert.equal(typeof entry.classes.title, 'number')
  }
})
