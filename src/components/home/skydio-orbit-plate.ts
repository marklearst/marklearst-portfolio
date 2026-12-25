/** Viewport boxes from the Orbit Mode story at 1280×720, and the close-up clip. */
export const ORBIT_CLIP = { x: 480, y: 270, w: 320, h: 180 } as const

export const ORBIT_PARTS = {
  widget: { x: 520, y: 316, w: 240, h: 88 },
  timer: { x: 529, y: 324, w: 32, h: 32 },
  status: { x: 569, y: 330, w: 102, h: 20 },
  collapse: { x: 679, y: 324, w: 32, h: 32 },
  pause: { x: 719, y: 324, w: 32, h: 32 },
  decrease: { x: 529, y: 363, w: 32, h: 32 },
  increase: { x: 719, y: 363, w: 32, h: 32 },
  track: { x: 573, y: 377, w: 134, h: 4 },
  reference: { x: 634, y: 373, w: 12, h: 12 },
  handle: { x: 668, y: 367, w: 24, h: 24 },
} as const

export const ORBIT_DIVIDER_Y = 362

export type OrbitBox = { x: number; y: number; w: number; h: number }

/** Map a viewport box into the close-up plate, in clip pixels. */
export function plateBox(box: OrbitBox, clip = ORBIT_CLIP): OrbitBox {
  return {
    x: box.x - clip.x,
    y: box.y - clip.y,
    w: box.w,
    h: box.h,
  }
}

export function platePercent(box: OrbitBox, clip = ORBIT_CLIP) {
  const local = plateBox(box, clip)
  return {
    x: 100 * local.x / clip.w,
    y: 100 * local.y / clip.h,
    w: 100 * local.w / clip.w,
    h: 100 * local.h / clip.h,
  }
}
