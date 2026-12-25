export const REVEAL_CAPTION = 'See what drives each part: the config file or the app\'s state.'

export const REVEAL_BLUEPRINT_TEXT = 'Blueprint of the same widget. config: displayName. config: orbit-slider. state: time. state: orbitProgress.'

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
