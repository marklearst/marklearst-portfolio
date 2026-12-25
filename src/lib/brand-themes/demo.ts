/**
 * URL parsing, booking validation, and state transitions for the
 * Same parts, three brands demo.
 */

import { normalizeHex, resolveBrandAccent } from './contrast'
import { BRAND_IDS, BRAND_TOKENS, type BrandId } from './tokens'

export const BOOKING_STATES = [
  'ready',
  'loading',
  'empty',
  'error',
  'sending',
  'reserved',
] as const

export type BookingState = (typeof BOOKING_STATES)[number]

export const BOOKING_STATE_LABELS: Record<BookingState, string> = {
  ready: 'Ready',
  loading: 'Loading times',
  empty: 'No times left',
  error: "Couldn't load",
  sending: 'Sending',
  reserved: 'Reserved',
}

export interface BrandThemeSettings {
  brand: BrandId
  state: BookingState
  color: string | null
}

export const DEFAULT_BRAND_THEME_SETTINGS: BrandThemeSettings = {
  brand: 'sparside',
  state: 'ready',
  color: null,
}

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

function asSearch(
  input: URLSearchParams | Record<string, string | string[] | undefined>,
): { get(name: string): string | null } {
  if (input instanceof URLSearchParams) return input
  return {
    get(name: string) {
      return firstValue(input[name]) ?? null
    },
  }
}

export function parseBrandThemeSearch(
  input: URLSearchParams | Record<string, string | string[] | undefined>,
): BrandThemeSettings {
  const search = asSearch(input)
  const rawBrand = search.get('brand')
  const rawState = search.get('state')
  const rawColor = search.get('color')

  const brand: BrandId = BRAND_IDS.includes(rawBrand as BrandId)
    ? (rawBrand as BrandId)
    : DEFAULT_BRAND_THEME_SETTINGS.brand

  const state: BookingState = BOOKING_STATES.includes(rawState as BookingState)
    ? (rawState as BookingState)
    : DEFAULT_BRAND_THEME_SETTINGS.state

  const normalized = normalizeHex(rawColor)
  let color: string | null = null
  if (normalized) {
    const t = BRAND_TOKENS[brand]
    const check = resolveBrandAccent({
      requestedHex: normalized,
      fallbackHex: t.accent.fill.$value,
      surfaceCanvas: t.surface.canvas.$value,
      surfaceCard: t.surface.card.$value,
      primaryInk: t.ink.primary.$value,
    })
    color = check.rejected ? null : check.fill
  }

  return { brand, state, color }
}

export function serializeBrandThemeSearch(settings: BrandThemeSettings): string {
  const params = new URLSearchParams()
  if (settings.brand !== DEFAULT_BRAND_THEME_SETTINGS.brand) {
    params.set('brand', settings.brand)
  }
  if (settings.state !== DEFAULT_BRAND_THEME_SETTINGS.state) {
    params.set('state', settings.state)
  }
  if (settings.color) {
    const defaultHex = BRAND_TOKENS[settings.brand].accent.fill.$value.toUpperCase()
    const normalized = normalizeHex(settings.color)
    if (normalized && normalized !== defaultHex) {
      params.set('color', normalized.slice(1))
    }
  }
  return params.toString()
}

export function validateGuestName(name: string): string | null {
  if (!name.trim()) return 'Enter a name for the reservation.'
  return null
}

export function clampPartySize(value: number): number {
  return Math.max(1, Math.min(6, Math.round(value)))
}

export type BookingAction =
  | { type: 'set-state'; state: BookingState }
  | { type: 'submit'; hasName: boolean }
  | { type: 'submit-complete' }
  | { type: 'retry' }
  | { type: 'retry-complete' }
  | { type: 'book-another' }

export function nextBookingState(current: BookingState, action: BookingAction): BookingState {
  switch (action.type) {
    case 'set-state':
      return action.state
    case 'submit':
      if (current !== 'ready' || !action.hasName) return current
      return 'sending'
    case 'submit-complete':
      return current === 'sending' ? 'reserved' : current
    case 'retry':
      return current === 'error' ? 'loading' : current
    case 'retry-complete':
      return current === 'loading' ? 'ready' : current
    case 'book-another':
      return current === 'reserved' ? 'ready' : current
  }
}
