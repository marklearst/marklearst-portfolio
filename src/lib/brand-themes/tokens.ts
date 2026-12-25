/**
 * Scoped DTCG token loader, CSS variable builder, and cross-brand diff marker
 * for the Same parts, three brands demo.
 */

import sparside from './tokens/sparside.tokens.json'
import briarpan from './tokens/briarpan.tokens.json'
import nightband from './tokens/nightband.tokens.json'
import { resolveBrandAccent, type AccentResolution } from './contrast'

export const BRAND_IDS = ['sparside', 'briarpan', 'nightband'] as const
export type BrandId = (typeof BRAND_IDS)[number]

export interface TimeSlot {
  id: string
  time: string
  detail: string
  seatsLeft: number
}

export interface BrandCopy {
  id: BrandId
  name: string
  kind: string
  bookingTitle: string
  subtitle: string
  location: string
  basePrice: number
  guestSingular: string
  guestPlural: string
  extraLabel: string
  extraPrice: number
  actionLabel: string
  slots: readonly TimeSlot[]
}

export const BRAND_COPY: Record<BrandId, BrandCopy> = {
  sparside: {
    id: 'sparside',
    name: 'Sparside Ferry',
    kind: 'Harbor crossing (invented)',
    bookingTitle: 'East Pier to Gull Point',
    subtitle: '35-minute passenger crossing. Boarding closes 5 minutes before departure.',
    location: 'Pier 4, East Basin',
    basePrice: 14,
    guestSingular: 'rider',
    guestPlural: 'riders',
    extraLabel: 'Bring a bicycle (+$4)',
    extraPrice: 4,
    actionLabel: 'Reserve crossing',
    slots: [
      { id: 'slot-1', time: '08:15', detail: 'Deck A · Express', seatsLeft: 11 },
      { id: 'slot-2', time: '10:30', detail: 'Deck A · Standard', seatsLeft: 6 },
      { id: 'slot-3', time: '13:45', detail: 'Deck B · Standard', seatsLeft: 18 },
      { id: 'slot-4', time: '17:10', detail: 'Deck A · Commuter', seatsLeft: 3 },
    ],
  },
  briarpan: {
    id: 'briarpan',
    name: 'Briarpan Nursery',
    kind: 'Greenhouse workshop (invented)',
    bookingTitle: 'Herb & cutting bench',
    subtitle: 'One hour in the south glasshouse. Soil, snips, and starter trays included.',
    location: 'South Glasshouse, Bench 2',
    basePrice: 22,
    guestSingular: 'spot',
    guestPlural: 'spots',
    extraLabel: 'Take-home clay pot (+$8)',
    extraPrice: 8,
    actionLabel: 'Reserve bench',
    slots: [
      { id: 'slot-1', time: '09:30', detail: 'Morning misting · 6 benches', seatsLeft: 4 },
      { id: 'slot-2', time: '11:30', detail: 'Midday sun · 6 benches', seatsLeft: 5 },
      { id: 'slot-3', time: '14:00', detail: 'Afternoon shade · 6 benches', seatsLeft: 2 },
      { id: 'slot-4', time: '16:30', detail: 'Late light · 6 benches', seatsLeft: 6 },
    ],
  },
  nightband: {
    id: 'nightband',
    name: 'Nightband Radio',
    kind: 'Late studio tour (invented)',
    bookingTitle: 'Live booth & tape room',
    subtitle: '45-minute walkthrough during the late broadcast. Headphones provided at check-in.',
    location: 'Studio B, 4th Floor',
    basePrice: 18,
    guestSingular: 'pass',
    guestPlural: 'passes',
    extraLabel: 'Vinyl lathe demo (+$6)',
    extraPrice: 6,
    actionLabel: 'Reserve pass',
    slots: [
      { id: 'slot-1', time: '21:00', detail: 'Booth B · Early set', seatsLeft: 5 },
      { id: 'slot-2', time: '22:15', detail: 'Booth B · Tape archive', seatsLeft: 3 },
      { id: 'slot-3', time: '23:30', detail: 'Booth A · Midnight desk', seatsLeft: 2 },
      { id: 'slot-4', time: '00:45', detail: 'Booth A · Dead-air session', seatsLeft: 4 },
    ],
  },
}

export type BrandTokenDocument = typeof sparside

export const BRAND_TOKENS: Record<BrandId, BrandTokenDocument> = {
  sparside,
  briarpan,
  nightband,
}

export const COLOR_SWATCHES = [
  { label: 'Bright yellow', hex: '#F5D547' },
  { label: 'Deep plum', hex: '#5B2373' },
  { label: 'Mid gray', hex: '#7A7A7A' },
] as const

export function buildDemoStyle(
  brandId: BrandId,
  accentOverride: string | null,
  lastSafeAccent?: string | null,
): { vars: Record<string, string>; accent: AccentResolution } {
  const t = BRAND_TOKENS[brandId]
  const fallbackHex = lastSafeAccent ?? t.accent.fill.$value
  const requestedHex = accentOverride ?? t.accent.fill.$value

  const accent = resolveBrandAccent({
    requestedHex,
    fallbackHex,
    surfaceCanvas: t.surface.canvas.$value,
    surfaceCard: t.surface.card.$value,
    primaryInk: t.ink.primary.$value,
  })

  const vars: Record<string, string> = {
    '--demo-color-scheme': t.surface.scheme.$value,
    '--demo-surface-canvas': t.surface.canvas.$value,
    '--demo-surface-card': t.surface.card.$value,
    '--demo-surface-field': t.surface.field.$value,
    '--demo-surface-subtle': t.surface.subtle.$value,
    '--demo-surface-subtle-hover': t.surface.subtleHover.$value,
    '--demo-ink-primary': t.ink.primary.$value,
    '--demo-ink-secondary': t.ink.secondary.$value,
    '--demo-ink-muted': t.ink.muted.$value,
    '--demo-ink-error': t.ink.error.$value,
    '--demo-ink-success': t.ink.success.$value,
    '--demo-accent-fill': accent.fill,
    '--demo-accent-fill-hover': accent.fillHover,
    '--demo-accent-fill-active': accent.fillActive,
    '--demo-accent-ink': accent.ink,
    '--demo-accent-ring': accent.ring,
    '--demo-border-color': t.border.color.$value,
    '--demo-border-strong': t.border.strong.$value,
    '--demo-border-error': t.border.error.$value,
    '--demo-border-width': t.border.width.$value,
    '--demo-accent-bar': t.border.accentBar.$value,
    '--demo-font-heading': t.font.heading.$value,
    '--demo-font-body': t.font.body.$value,
    '--demo-font-heading-size': t.font.headingSize.$value,
    '--demo-font-heading-weight': String(t.font.headingWeight.$value),
    '--demo-font-heading-tracking': t.font.headingTracking.$value,
    '--demo-font-label-weight': String(t.font.labelWeight.$value),
    '--demo-font-button-weight': String(t.font.buttonWeight.$value),
    '--demo-radius-frame': t.radius.frame.$value,
    '--demo-radius-card': t.radius.card.$value,
    '--demo-radius-control': t.radius.control.$value,
    '--demo-radius-button': t.radius.button.$value,
    '--demo-space-frame': t.space.frame.$value,
    '--demo-space-card': t.space.card.$value,
    '--demo-space-section': t.space.section.$value,
    '--demo-space-field': t.space.field.$value,
    '--demo-space-control-x': t.space.controlX.$value,
    '--demo-control-min-height': t.control.minHeight.$value,
    '--demo-wordmark-font': t.wordmark.font.$value,
    '--demo-wordmark-size': t.wordmark.size.$value,
    '--demo-wordmark-weight': String(t.wordmark.weight.$value),
    '--demo-wordmark-tracking': t.wordmark.tracking.$value,
    '--demo-wordmark-transform': t.wordmark.transform.$value,
    '--demo-wordmark-style': t.wordmark.style.$value,
    '--demo-wordmark-second-line': t.wordmark.secondLine.$value,
    '--demo-wordmark-second-scale': t.wordmark.secondScale.$value,
    '--demo-wordmark-second-tracking': t.wordmark.secondTracking.$value,
    '--demo-mark-ferry': t.wordmark.markFerry.$value,
    '--demo-mark-leaf': t.wordmark.markLeaf.$value,
    '--demo-mark-signal': t.wordmark.markSignal.$value,
    '--demo-wordmark-rule': t.wordmark.rule.$value,
    '--demo-wordmark-rule-color': t.wordmark.ruleColor.$value,
    '--demo-field-fill': t.field.fill.$value,
    '--demo-field-hover': t.field.hover.$value,
    '--demo-field-border': t.field.border.$value,
    '--demo-field-placeholder': t.field.placeholder.$value,
    '--demo-field-detail': t.field.detail.$value,
    '--demo-field-error-border': t.field.errorBorder.$value,
    '--demo-field-side-width': t.field.sideWidth.$value,
    '--demo-field-bottom-width': t.field.bottomWidth.$value,
    '--demo-field-radius': t.field.radius.$value,
    '--demo-field-pad-x': t.field.padX.$value,
  }

  return { vars, accent }
}

/**
 * Returns 0-based line indices in the active brand's raw JSON file whose
 * "$value" differs from at least one of the other two brands on the same line.
 */
export function diffTokenLineIndices(
  active: BrandId,
  rawByBrand: Record<BrandId, string>,
): number[] {
  const activeLines = rawByBrand[active].split('\n')
  const otherLines = BRAND_IDS.filter((id) => id !== active).map((id) => rawByBrand[id].split('\n'))
  const marked: number[] = []
  for (let i = 0; i < activeLines.length; i++) {
    const line = activeLines[i]
    if (!line.includes('"$value"')) continue
    const trimmed = line.trim()
    if (otherLines.some((lines) => (lines[i] ?? '').trim() !== trimmed)) {
      marked.push(i)
    }
  }
  return marked
}
