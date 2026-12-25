import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  DARK_INK,
  LIGHT_INK,
  NON_TEXT_CONTRAST_FLOOR,
  TEXT_CONTRAST_FLOOR,
  contrastRatio,
  normalizeHex,
  resolveBrandAccent,
} from './contrast.ts'
import { BRAND_IDS, BRAND_TOKENS, buildDemoStyle, diffTokenLineIndices } from './tokens.ts'
import {
  DEFAULT_BRAND_THEME_SETTINGS,
  clampPartySize,
  nextBookingState,
  parseBrandThemeSearch,
  serializeBrandThemeSearch,
  validateGuestName,
} from './demo.ts'
import fs from 'node:fs'
import path from 'node:path'

describe('brand-themes contrast and ink selection', () => {
  it('normalizes 3-digit and 6-digit hex codes and rejects junk', () => {
    assert.equal(normalizeHex('#f0a'), '#FF00AA')
    assert.equal(normalizeHex('145374'), '#145374')
    assert.equal(normalizeHex('not-a-color'), null)
    assert.equal(normalizeHex(''), null)
  })

  it('keeps white ink on dark brand fills', () => {
    const res = resolveBrandAccent({
      requestedHex: '#145374',
      fallbackHex: '#145374',
      surfaceCanvas: '#EDF2F7',
      surfaceCard: '#FFFFFF',
      primaryInk: '#0E1D2B',
    })
    assert.equal(res.rejected, false)
    assert.equal(res.ink, LIGHT_INK)
    assert.equal(res.inkKind, 'light')
    assert.ok(res.inkRatio >= TEXT_CONTRAST_FLOOR)
    assert.equal(res.ringSwitched, false)
  })

  it('swaps to dark ink on bright yellow and switches focus ring on light surfaces', () => {
    const res = resolveBrandAccent({
      requestedHex: '#F5D547',
      fallbackHex: '#145374',
      surfaceCanvas: '#EDF2F7',
      surfaceCard: '#FFFFFF',
      primaryInk: '#0E1D2B',
    })
    assert.equal(res.rejected, false)
    assert.equal(res.fill, '#F5D547')
    assert.equal(res.ink, DARK_INK)
    assert.equal(res.inkKind, 'dark')
    assert.ok(res.whiteRatio < 2)
    assert.ok(res.darkRatio > 12)
    assert.match(res.message, /White on #F5D547 is/)
    assert.match(res.message, /so the label is dark/)
    assert.equal(res.ringSwitched, true)
    assert.equal(res.ring, '#0E1D2B')
    assert.ok(res.ringRatio >= NON_TEXT_CONTRAST_FLOOR)
  })

  it('rejects a mid-luminance color where neither white nor dark ink reaches 4.5:1 and keeps the last safe color', () => {
    const res = resolveBrandAccent({
      requestedHex: '#7A7A7A',
      fallbackHex: '#2D5A3D',
      surfaceCanvas: '#EFE9DC',
      surfaceCard: '#FBF8F1',
      primaryInk: '#212A1C',
    })
    assert.equal(res.rejected, true)
    assert.ok(res.whiteRatio < TEXT_CONTRAST_FLOOR)
    assert.ok(res.darkRatio < TEXT_CONTRAST_FLOOR)
    assert.equal(res.fill, '#2D5A3D')
    assert.match(res.message, /Neither white/)
    assert.match(res.message, /Keeping #2D5A3D/)
  })
})

describe('brand-themes WCAG 2.2 AA contrast audit across all three brands', () => {
  for (const brandId of BRAND_IDS) {
    it(`${brandId}: text, controls, borders, and focus ring meet WCAG 2.2 AA`, () => {
      const t = BRAND_TOKENS[brandId]
      const { accent } = buildDemoStyle(brandId, null)

      const surfaces = [
        ['canvas', t.surface.canvas.$value],
        ['card', t.surface.card.$value],
        ['field', t.surface.field.$value],
        ['subtle', t.surface.subtle.$value],
      ]

      const inks = [
        ['primary', t.ink.primary.$value],
        ['secondary', t.ink.secondary.$value],
        ['muted', t.ink.muted.$value],
        ['error', t.ink.error.$value],
        ['success', t.ink.success.$value],
      ]

      for (const [surfaceName, surfaceHex] of surfaces) {
        for (const [inkName, inkHex] of inks) {
          const ratio = contrastRatio(inkHex, surfaceHex)
          assert.ok(
            ratio >= TEXT_CONTRAST_FLOOR,
            `${brandId}: ink.${inkName} (${inkHex}) on surface.${surfaceName} (${surfaceHex}) is ${ratio.toFixed(2)}:1 (< 4.5:1)`,
          )
        }
      }

      // Primary button label on default, hover, and active fills
      for (const [label, bg] of [
        ['fill', accent.fill],
        ['fillHover', accent.fillHover],
        ['fillActive', accent.fillActive],
      ]) {
        const ratio = contrastRatio(accent.ink, bg)
        assert.ok(
          ratio >= TEXT_CONTRAST_FLOOR,
          `${brandId}: accent.ink on ${label} (${bg}) is ${ratio.toFixed(2)}:1 (< 4.5:1)`,
        )
      }

      // Strong control border >= 3:1 against card and field
      for (const [surfaceName, surfaceHex] of [
        ['card', t.surface.card.$value],
        ['field', t.surface.field.$value],
      ]) {
        const borderRatio = contrastRatio(t.border.strong.$value, surfaceHex)
        assert.ok(
          borderRatio >= NON_TEXT_CONTRAST_FLOOR,
          `${brandId}: border.strong on ${surfaceName} is ${borderRatio.toFixed(2)}:1 (< 3.0:1)`,
        )
      }

      // Focus ring >= 3:1 against canvas and card
      for (const [surfaceName, surfaceHex] of [
        ['canvas', t.surface.canvas.$value],
        ['card', t.surface.card.$value],
      ]) {
        const ringRatio = contrastRatio(accent.ring, surfaceHex)
        assert.ok(
          ringRatio >= NON_TEXT_CONTRAST_FLOOR,
          `${brandId}: accent.ring on ${surfaceName} is ${ringRatio.toFixed(2)}:1 (< 3.0:1)`,
        )
      }

      // Target size invariant
      assert.equal(t.control.minHeight.$value, '44px')

      // Field treatment: the field must be identifiable against the screen surface.
      // A bordered or underlined field needs its border at 3:1. A filled field with no
      // border needs its fill at 3:1. Text and placeholder inside the field need 4.5:1.
      const surface = t.surface.card.$value
      const f = t.field
      const hasBorder = [f.sideWidth.$value, f.bottomWidth.$value].some((w) => parseFloat(w) > 0)
      if (hasBorder) {
        const borderRatio = contrastRatio(f.border.$value, surface)
        assert.ok(borderRatio >= NON_TEXT_CONTRAST_FLOOR, brandId + ': field border ' + f.border.$value + ' on surface is ' + borderRatio.toFixed(2) + ':1')
        const innerRatio = contrastRatio(f.border.$value, f.fill.$value)
        assert.ok(innerRatio >= NON_TEXT_CONTRAST_FLOOR, brandId + ': field border against field fill is ' + innerRatio.toFixed(2) + ':1')
      } else {
        const fillRatio = contrastRatio(f.fill.$value, surface)
        assert.ok(fillRatio >= NON_TEXT_CONTRAST_FLOOR, brandId + ': borderless field fill ' + f.fill.$value + ' on surface is ' + fillRatio.toFixed(2) + ':1')
      }
      for (const [name, bg] of [['fill', f.fill.$value], ['hover', f.hover.$value]]) {
        for (const [inkName, ink] of [['primary', t.ink.primary.$value], ['placeholder', f.placeholder.$value], ['detail', f.detail.$value]]) {
          const ratio = contrastRatio(ink, bg)
          assert.ok(ratio >= TEXT_CONTRAST_FLOOR, brandId + ': ' + inkName + ' on field ' + name + ' is ' + ratio.toFixed(2) + ':1')
        }
      }
      const errorEdge = contrastRatio(t.field.errorBorder.$value, surface)
      assert.ok(errorEdge >= NON_TEXT_CONTRAST_FLOOR, brandId + ': error border on surface is ' + errorEdge.toFixed(2) + ':1')
      if (!hasBorder) {
        const errorOnFill = contrastRatio(t.field.errorBorder.$value, f.fill.$value)
        assert.ok(errorOnFill >= NON_TEXT_CONTRAST_FLOOR, brandId + ': error underline on filled field is ' + errorOnFill.toFixed(2) + ':1')
      }
    })
  }
})

describe('brand-themes URL parsing and serialization', () => {
  it('parses valid brand, state, and color', () => {
    const parsed = parseBrandThemeSearch(new URLSearchParams('brand=nightband&state=error&color=5B2373'))
    assert.deepEqual(parsed, { brand: 'nightband', state: 'error', color: '#5B2373' })
  })

  it('falls back on junk brand, state, and invalid or unsafe color', () => {
    const junk = parseBrandThemeSearch(new URLSearchParams('brand=nope&state=broken&color=zzzz'))
    assert.deepEqual(junk, DEFAULT_BRAND_THEME_SETTINGS)

    const unsafeColor = parseBrandThemeSearch(new URLSearchParams('brand=briarpan&state=empty&color=7A7A7A'))
    assert.deepEqual(unsafeColor, { brand: 'briarpan', state: 'empty', color: null })
  })

  it('serializes only non-default values and round-trips', () => {
    assert.equal(serializeBrandThemeSearch(DEFAULT_BRAND_THEME_SETTINGS), '')
    const search = serializeBrandThemeSearch({ brand: 'briarpan', state: 'sending', color: '#F5D547' })
    assert.equal(search, 'brand=briarpan&state=sending&color=F5D547')
    assert.deepEqual(parseBrandThemeSearch(new URLSearchParams(search)), {
      brand: 'briarpan',
      state: 'sending',
      color: '#F5D547',
    })
  })
})

describe('brand-themes booking state logic and token diff', () => {
  it('validates guest name and clamps party size', () => {
    assert.equal(validateGuestName('   '), 'Enter a name for the reservation.')
    assert.equal(validateGuestName('Sam'), null)
    assert.equal(clampPartySize(0), 1)
    assert.equal(clampPartySize(9), 6)
    assert.equal(clampPartySize(3), 3)
  })

  it('transitions booking states predictably', () => {
    assert.equal(nextBookingState('ready', { type: 'submit', hasName: false }), 'ready')
    assert.equal(nextBookingState('ready', { type: 'submit', hasName: true }), 'sending')
    assert.equal(nextBookingState('sending', { type: 'submit-complete' }), 'reserved')
    assert.equal(nextBookingState('reserved', { type: 'book-another' }), 'ready')
    assert.equal(nextBookingState('error', { type: 'retry' }), 'loading')
    assert.equal(nextBookingState('loading', { type: 'retry-complete' }), 'ready')
  })

  it('marks differing token lines while leaving fixed tokens unmarked', () => {
    const dir = path.join(process.cwd(), 'src/lib/brand-themes/tokens')
    const raw = {
      sparside: fs.readFileSync(path.join(dir, 'sparside.tokens.json'), 'utf8'),
      briarpan: fs.readFileSync(path.join(dir, 'briarpan.tokens.json'), 'utf8'),
      nightband: fs.readFileSync(path.join(dir, 'nightband.tokens.json'), 'utf8'),
    }
    const diff = diffTokenLineIndices('sparside', raw)
    assert.ok(diff.length > 15)
    const lines = raw.sparside.split('\n')
    const minHeightIndex = lines.findIndex((line) => line.includes('"44px"'))
    assert.ok(minHeightIndex >= 0)
    assert.equal(diff.includes(minHeightIndex), false, '44px minHeight is shared and should not be marked as differing')
  })
})
