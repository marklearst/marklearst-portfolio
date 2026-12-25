import { ORBIT_CLIP, ORBIT_DIVIDER_Y, ORBIT_PARTS, plateBox } from './skydio-orbit-plate'
import styles from './ProjectReveal.module.css'

const widget = plateBox(ORBIT_PARTS.widget)
const timer = plateBox(ORBIT_PARTS.timer)
const status = plateBox(ORBIT_PARTS.status)
const collapse = plateBox(ORBIT_PARTS.collapse)
const pause = plateBox(ORBIT_PARTS.pause)
const decrease = plateBox(ORBIT_PARTS.decrease)
const increase = plateBox(ORBIT_PARTS.increase)
const track = plateBox(ORBIT_PARTS.track)
const reference = plateBox(ORBIT_PARTS.reference)
const handle = plateBox(ORBIT_PARTS.handle)
const dividerY = ORBIT_DIVIDER_Y - ORBIT_CLIP.y

function Box({ box, part, round }: { box: { x: number; y: number; w: number; h: number }; part: string; round?: boolean }) {
  return <rect data-plate-part={part} x={box.x} y={box.y} width={box.w} height={box.h} rx={round ? box.h / 2 : 8} />
}

export default function SkydioOrbitBlueprint() {
  return (
    <div className={styles.blueprint}>
      <svg className={styles.drawing} viewBox={`0 0 ${ORBIT_CLIP.w} ${ORBIT_CLIP.h}`} aria-hidden='true'>
        <Box box={widget} part='widget' />
        <line data-plate-part='divider' x1={widget.x} y1={dividerY} x2={widget.x + widget.w} y2={dividerY} />
        <circle data-plate-part='timer' cx={timer.x + timer.w / 2} cy={timer.y + timer.h / 2} r={timer.w / 2} />
        <rect data-plate-part='status' x={status.x} y={status.y} width={status.w} height={status.h} rx={2} />
        <Box box={collapse} part='collapse' round />
        <Box box={pause} part='pause' round />
        <Box box={decrease} part='decrease' round />
        <Box box={increase} part='increase' round />
        <rect data-plate-part='track' x={track.x} y={track.y} width={track.w} height={track.h} rx={track.h / 2} />
        <circle data-plate-part='reference' cx={reference.x + reference.w / 2} cy={reference.y + reference.h / 2} r={reference.w / 2} />
        <circle data-plate-part='handle' cx={handle.x + handle.w / 2} cy={handle.y + handle.h / 2} r={handle.w / 2} />
        <path className={styles.leader} d={`M${timer.x + timer.w / 2} 28 V${timer.y}`} />
        <path className={styles.leader} d={`M${status.x + 24} 28 V${status.y}`} />
        <path className={`${styles.leader} ${styles.wideOnly}`} d={`M${collapse.x + collapse.w / 2} 28 V${collapse.y}`} />
        <path className={`${styles.leader} ${styles.wideOnly}`} d={`M${track.x + track.w / 2} ${track.y + track.h} V152`} />
        <path className={styles.leader} d={`M${handle.x + handle.w / 2} ${handle.y + handle.h} V152`} />
      </svg>
      <p className={`${styles.label} ${styles.labelTime}`}><span>State</span> <code>time</code></p>
      <p className={`${styles.label} ${styles.labelStatus}`}><span>Config</span> <code>displayName</code> Orbiting</p>
      <p className={`${styles.label} ${styles.labelExpanded}`}><span>State</span> <code>expanded</code></p>
      <p className={`${styles.label} ${styles.labelSlider}`}><span>Config</span> <code>orbit-slider</code></p>
      <p className={`${styles.label} ${styles.labelProgress}`}><span>State</span> <code>orbitProgress</code> 80</p>
    </div>
  )
}
