import type { CheckSummary } from './types'

export type InspectInput = 'touch' | 'mouse' | 'keyboard'

/** The verb that matches the input the visitor is using. */
export function inspectPrompt(input: InspectInput): string {
  if (input === 'touch') return 'Tap an element to see how it is styled.'
  if (input === 'keyboard') return 'Tab to an element to see how it is styled.'
  return 'Point to an element to see how it is styled.'
}

export function inspectOnAnnouncement(input: InspectInput): string {
  return `Inspect on. ${inspectPrompt(input)} Escape stops inspecting.`
}

export function inspectInput(keyboard: boolean, touch: boolean): InspectInput {
  if (keyboard) return 'keyboard'
  if (touch) return 'touch'
  return 'mouse'
}

/** One line on the first result, using the check that ran for this deploy. */
export function inspectWhy(check: Pick<CheckSummary, 'tokens'>): string {
  return `Primitree, my token tool, checks all ${check.tokens} of these named values on every deploy.`
}
