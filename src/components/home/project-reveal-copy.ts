export const REVEAL_CAPTION = 'The live widget, and whether each part comes from its config file or the app\'s state.'

export const REVEAL_BLUEPRINT_TEXT = 'Blueprint of the same widget. Config sets the status displayName Orbiting and the orbit-slider row. State sets the timer from time, the handle from orbitProgress 80, and the collapse control from expanded.'

export function revealValueText(peel: number) {
  const front = Math.round(peel)
  if (front <= 0) return 'Blueprint'
  if (front >= 100) return 'Widget'
  return `${front}% widget, ${100 - front}% blueprint`
}

export function revealButtonLabel(peel: number) {
  return peel > 0 ? 'Show blueprint' : 'Show widget'
}

export const REVEAL_CONTROL_NAME = 'Seam between the widget and the blueprint'
