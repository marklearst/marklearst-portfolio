import { ORBIT_CLIP, ORBIT_PARTS } from './skydio-orbit-plate'

/** The four blueprint labels on the Skydio reveal, and the source line each one points at. */
export type SkydioPart = 'time' | 'displayName' | 'orbitSlider' | 'orbitProgress'

export const SKYDIO_PART_LABELS: Record<SkydioPart, string> = {
  time: 'state: time',
  displayName: 'config: displayName',
  orbitSlider: 'config: orbit-slider',
  orbitProgress: 'state: orbitProgress',
}

function plateX(x: number) {
  return (100 * (x - ORBIT_CLIP.x)) / ORBIT_CLIP.w
}

/**
 * Where each labeled part sits across the plate, in percent from the left.
 * The blueprint shows to the right of the seam, so a part is uncovered once the seam passes it.
 */
export const SKYDIO_PART_X: Record<SkydioPart, number> = {
  time: plateX(ORBIT_PARTS.timer.x + ORBIT_PARTS.timer.w / 2),
  displayName: plateX(ORBIT_PARTS.status.x + 25.5),
  orbitProgress: plateX(ORBIT_PARTS.handle.x + ORBIT_PARTS.handle.w / 2),
  orbitSlider: plateX(ORBIT_PARTS.track.x + ORBIT_PARTS.track.w),
}


/** Parts of the blueprint the seam has uncovered at this peel (percent of widget still showing). */
export function uncoveredSkydioParts(peel: number): SkydioPart[] {
  if (peel >= 100) return []
  return (Object.keys(SKYDIO_PART_X) as SkydioPart[])
    .filter(part => SKYDIO_PART_X[part] >= peel)
    .sort((a, b) => SKYDIO_PART_X[a] - SKYDIO_PART_X[b])
}

/**
 * Both excerpts are the ones published on the Skydio case study, unchanged:
 * the orbiting and waypoint entries of AutonomyWidget.configs.ts, and the provider that
 * carries the widget's state, including orbit progress.
 */
export const SKYDIO_HOME_CODE = `// AutonomyWidget.configs.ts (excerpt)
export const ACTION_CONFIGS: Record<ActionType, ActionConfig> = {
  'waypoint-mission': {
    displayName: 'Flying to Point 1',
    pausedName: 'Mission Paused',
    actionTooltip: 'ETA to Point 1',
    timerIcon: 'RouteIcon',
    buttons: [...WAYPOINT_BUTTONS],
    pausedButtons: [EXIT_MISSION_BUTTON],
  },
  orbiting: {
    displayName: 'Orbiting',
    pausedName: 'Orbit Paused',
    actionTooltip: 'Orbiting',
    timerIcon: 'OrbitIcon',
    buttons: [ORBIT_SLIDER_BUTTON],
    pausedButtons: [ORBIT_SLIDER_BUTTON],
  },
  // ...11 more mission states
}

// The provider is the state boundary.
<AutonomyWidgetProvider
  state={state}
  onStateChange={onStateChange}
  onAction={onAction}
  onOrbitProgressChange={onOrbitProgressChange}>
  <AutonomyWidget />
</AutonomyWidgetProvider>`

/** Which blueprint part a source line drives. Only lines inside the orbiting entry count for config. */
export function skydioLineParts(code: string): Array<SkydioPart | null> {
  let inOrbiting = false
  return code.split('\n').map((line) => {
    const text = line.trim()
    if (text.startsWith('orbiting: {')) inOrbiting = true
    else if (inOrbiting && text === '},') inOrbiting = false
    if (inOrbiting && text.startsWith('displayName:')) return 'displayName'
    if (inOrbiting && text.startsWith('buttons:')) return 'orbitSlider'
    if (text.startsWith('state={state}')) return 'time'
    if (text.startsWith('onOrbitProgressChange')) return 'orbitProgress'
    return null
  })
}
