import { calculateDemoContrast } from './a11y-demo'

/**
 * Hailstorm's published tokens and Button classes, read from the fork Mark maintains
 * (src/styles/index.css and src/components/button/button.tsx). The Home panel paints
 * the Button from these values and measures contrast from the same hex values.
 */
export const HAILSTORM_SOURCE = {
  tokens: 'src/styles/index.css',
  button: 'src/components/button/button.tsx',
  version: '6.0.0-beta.2',
} as const

export const HAILSTORM_COLORS = {
  'neutral-0': '#ffffff',
  'neutral-100': '#eceef3',
  'neutral-300': '#c1c4d6',
  'neutral-400': '#b0b1c9',
  'neutral-500': '#9c9bb9',
  'neutral-600': '#8784a7',
  'neutral-700': '#747191',
  'neutral-800': '#5f5d76',
  'primary-200': '#c1d5fc',
  'primary-500': '#4072f1',
  'primary-600': '#3259e7',
  'danger-100': '#fce4e4',
  'danger-400': '#ed7c7c',
  'danger-500': '#e15252',
  'danger-600': '#d14343',
  'danger-700': '#ac2929',
} as const

export type HailstormColor = keyof typeof HAILSTORM_COLORS

export const HAILSTORM_STATES = [
  { id: 'rest', label: 'Rest' },
  { id: 'hover', label: 'Hover' },
  { id: 'focus', label: 'Focus' },
  { id: 'disabled', label: 'Disabled' },
] as const

export type HailstormState = (typeof HAILSTORM_STATES)[number]['id']

type Paint = {
  background: HailstormColor | null
  text: HailstormColor
  border?: HailstormColor
  ring?: HailstormColor
  underline?: boolean
}

type Variant = {
  id: string
  label: string
  /** The variant's classes as written in button.tsx. */
  classes: string
  states: Record<HailstormState, Paint>
}

export const HAILSTORM_VARIANTS: Variant[] = [
  {
    id: 'primary',
    label: 'Primary',
    classes: 'bg-primary-500 text-neutral-0 hover:bg-primary-600 active:bg-primary-600 focus:ring-2 focus:ring-primary-200 focus:bg-primary-600 disabled:bg-primary-200',
    states: {
      rest: { background: 'primary-500', text: 'neutral-0' },
      hover: { background: 'primary-600', text: 'neutral-0' },
      focus: { background: 'primary-600', text: 'neutral-0', ring: 'primary-200' },
      disabled: { background: 'primary-200', text: 'neutral-0' },
    },
  },
  {
    id: 'secondary',
    label: 'Secondary',
    classes: 'text-neutral-700 bg-neutral-0 border border-neutral-400 hover:border-neutral-600 hover:text-neutral-800 active:bg-neutral-100 focus:ring-2 focus:ring-primary-200 focus:text-neutral-800 disabled:text-neutral-500 disabled:border-neutral-300 disabled:bg-neutral-0',
    states: {
      rest: { background: 'neutral-0', text: 'neutral-700', border: 'neutral-400' },
      hover: { background: 'neutral-0', text: 'neutral-800', border: 'neutral-600' },
      focus: { background: 'neutral-0', text: 'neutral-800', border: 'neutral-400', ring: 'primary-200' },
      disabled: { background: 'neutral-0', text: 'neutral-500', border: 'neutral-300' },
    },
  },
  {
    id: 'minimal',
    label: 'Minimal',
    classes: 'text-neutral-700 hover:bg-neutral-100 hover:text-neutral-800 active:bg-neutral-200 focus:ring-2 focus:ring-primary-200 focus:text-neutral-800 disabled:text-neutral-500 disabled:bg-neutral-0 underline',
    states: {
      rest: { background: null, text: 'neutral-700', underline: true },
      hover: { background: 'neutral-100', text: 'neutral-800', underline: true },
      focus: { background: null, text: 'neutral-800', ring: 'primary-200', underline: true },
      disabled: { background: 'neutral-0', text: 'neutral-500', underline: true },
    },
  },
  {
    id: 'danger',
    label: 'Danger',
    classes: 'text-neutral-0 bg-danger-500 hover:bg-danger-500 active:bg-danger-700 focus:ring-2 focus:ring-danger-100 focus:bg-danger-600 disabled:bg-danger-100',
    states: {
      rest: { background: 'danger-500', text: 'neutral-0' },
      hover: { background: 'danger-500', text: 'neutral-0' },
      focus: { background: 'danger-600', text: 'neutral-0', ring: 'danger-100' },
      disabled: { background: 'danger-100', text: 'neutral-0' },
    },
  },
]

export type HailstormVariantId = (typeof HAILSTORM_VARIANTS)[number]['id']

/** The surface the specimen sits on: Hailstorm's white. */
export const HAILSTORM_SURFACE: HailstormColor = 'neutral-0'

export function hailstormPaint(variantId: string, state: HailstormState) {
  const variant = HAILSTORM_VARIANTS.find(entry => entry.id === variantId) ?? HAILSTORM_VARIANTS[0]
  const paint = variant.states[state]
  const fill = paint.background ?? HAILSTORM_SURFACE
  const labelRatio = calculateDemoContrast(HAILSTORM_COLORS[paint.text], HAILSTORM_COLORS[fill])
  const ring = paint.ring
    ? {
        token: paint.ring,
        againstSurface: calculateDemoContrast(HAILSTORM_COLORS[paint.ring], HAILSTORM_COLORS[HAILSTORM_SURFACE]),
        againstFill: calculateDemoContrast(HAILSTORM_COLORS[paint.ring], HAILSTORM_COLORS[fill]),
      }
    : null
  const border = paint.border
    ? { token: paint.border, againstSurface: calculateDemoContrast(HAILSTORM_COLORS[paint.border], HAILSTORM_COLORS[HAILSTORM_SURFACE]) }
    : null
  return { variant, paint, fill, labelRatio, ring, border }
}
