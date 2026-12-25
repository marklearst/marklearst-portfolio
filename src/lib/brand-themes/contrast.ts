/**
 * WCAG 2.1 contrast calculation and safe ink / focus-ring selection
 * for the Same parts, three brands demo.
 */

export const LIGHT_INK = '#FFFFFF'
export const DARK_INK = '#111214'
export const TEXT_CONTRAST_FLOOR = 4.5
export const NON_TEXT_CONTRAST_FLOOR = 3.0

export function normalizeHex(raw: string | null | undefined): string | null {
  if (!raw) return null
  const trimmed = raw.trim().replace(/^#/, '')
  if (/^[0-9a-fA-F]{3}$/.test(trimmed)) {
    const expanded = trimmed
      .split('')
      .map((ch) => ch + ch)
      .join('')
    return `#${expanded.toUpperCase()}`
  }
  if (/^[0-9a-fA-F]{6}$/.test(trimmed)) {
    return `#${trimmed.toUpperCase()}`
  }
  return null
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = normalizeHex(hex)
  if (!clean) throw new Error(`Invalid hex color: ${hex}`)
  return [
    parseInt(clean.slice(1, 3), 16),
    parseInt(clean.slice(3, 5), 16),
    parseInt(clean.slice(5, 7), 16),
  ]
}

function rgbToHex(r: number, g: number, b: number): string {
  const toByte = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')
  return `#${toByte(r)}${toByte(g)}${toByte(b)}`.toUpperCase()
}

function srgbToLinear(channel: number): number {
  const c = channel / 255
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex)
  return 0.2126 * srgbToLinear(r) + 0.7152 * srgbToLinear(g) + 0.0722 * srgbToLinear(b)
}

export function contrastRatio(hexA: string, hexB: string): number {
  const a = relativeLuminance(hexA)
  const b = relativeLuminance(hexB)
  const lighter = Math.max(a, b)
  const darker = Math.min(a, b)
  return (lighter + 0.05) / (darker + 0.05)
}

export function formatRatio(ratio: number): string {
  return `${ratio.toFixed(1)}:1`
}

function mixHex(hex: string, target: string, amount: number): string {
  const [r1, g1, b1] = hexToRgb(hex)
  const [r2, g2, b2] = hexToRgb(target)
  return rgbToHex(
    r1 + (r2 - r1) * amount,
    g1 + (g2 - g1) * amount,
    b1 + (b2 - b1) * amount,
  )
}

function stateShade(fill: string, ink: string, amount: number): string {
  const target = ink === LIGHT_INK ? '#000000' : '#FFFFFF'
  const candidate = mixHex(fill, target, amount)
  if (contrastRatio(candidate, ink) >= TEXT_CONTRAST_FLOOR) return candidate
  const opposite = target === '#000000' ? '#FFFFFF' : '#000000'
  const alt = mixHex(fill, opposite, amount)
  return contrastRatio(alt, ink) >= TEXT_CONTRAST_FLOOR ? alt : fill
}

export interface AccentResolution {
  requested: string
  fill: string
  fillHover: string
  fillActive: string
  ink: string
  inkKind: 'light' | 'dark'
  inkRatio: number
  whiteRatio: number
  darkRatio: number
  ring: string
  ringSwitched: boolean
  ringRatio: number
  rejected: boolean
  message: string
  ringMessage: string
}

export interface ResolveAccentInput {
  requestedHex: string
  fallbackHex: string
  surfaceCanvas: string
  surfaceCard: string
  primaryInk: string
}

export function resolveBrandAccent(input: ResolveAccentInput): AccentResolution {
  const fallback = normalizeHex(input.fallbackHex) ?? '#145374'
  const requested = normalizeHex(input.requestedHex) ?? fallback

  const whiteRatio = contrastRatio(LIGHT_INK, requested)
  const darkRatio = contrastRatio(DARK_INK, requested)
  const whitePasses = whiteRatio >= TEXT_CONTRAST_FLOOR
  const darkPasses = darkRatio >= TEXT_CONTRAST_FLOOR

  const rejected = !whitePasses && !darkPasses
  const fill = rejected ? fallback : requested

  const activeWhite = contrastRatio(LIGHT_INK, fill)
  const activeDark = contrastRatio(DARK_INK, fill)
  const useLightInk = activeWhite >= TEXT_CONTRAST_FLOOR && activeWhite >= activeDark
  const ink = useLightInk ? LIGHT_INK : DARK_INK
  const inkKind: 'light' | 'dark' = useLightInk ? 'light' : 'dark'
  const inkRatio = useLightInk ? activeWhite : activeDark

  let message: string
  if (rejected) {
    message = `Neither white (${formatRatio(whiteRatio)}) nor dark ink (${formatRatio(darkRatio)}) reaches 4.5:1 on ${requested}. Keeping ${fill}.`
  } else if (inkKind === 'dark' && !whitePasses) {
    message = `White on ${fill} is ${formatRatio(whiteRatio)}, so the label is dark: ${formatRatio(darkRatio)}.`
  } else if (inkKind === 'dark') {
    message = `Dark ink on ${fill} is ${formatRatio(darkRatio)} (higher than white at ${formatRatio(whiteRatio)}).`
  } else {
    message = `White on ${fill} is ${formatRatio(whiteRatio)}.`
  }

  const ringOnCanvas = contrastRatio(fill, input.surfaceCanvas)
  const ringOnCard = contrastRatio(fill, input.surfaceCard)
  const fillRingMin = Math.min(ringOnCanvas, ringOnCard)
  const ringSwitched = fillRingMin < NON_TEXT_CONTRAST_FLOOR
  const ring = ringSwitched ? input.primaryInk : fill
  const ringRatio = ringSwitched
    ? Math.min(contrastRatio(input.primaryInk, input.surfaceCanvas), contrastRatio(input.primaryInk, input.surfaceCard))
    : fillRingMin

  const ringMessage = ringSwitched
    ? `Focus ring switched to primary ink (${formatRatio(ringRatio)}) because ${fill} is ${formatRatio(fillRingMin)} on the surface.`
    : `Focus ring uses ${fill} (${formatRatio(ringRatio)} on the surface).`

  return {
    requested,
    fill,
    fillHover: stateShade(fill, ink, 0.14),
    fillActive: stateShade(fill, ink, 0.24),
    ink,
    inkKind,
    inkRatio,
    whiteRatio,
    darkRatio,
    ring,
    ringSwitched,
    ringRatio,
    rejected,
    message,
    ringMessage,
  }
}
