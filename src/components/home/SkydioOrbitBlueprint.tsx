import type { CSSProperties } from 'react'
import { ORBIT_CLIP, ORBIT_DIVIDER_Y, ORBIT_MARKS, ORBIT_PARTS, ORBIT_TIME, plateBox, plateCenter, platePercent } from './skydio-orbit-plate'
import styles from './ProjectReveal.module.css'

const widget = plateBox(ORBIT_PARTS.widget)
const status = plateBox(ORBIT_PARTS.status)
const pause = plateBox(ORBIT_PARTS.pause)
const track = plateBox(ORBIT_PARTS.track)
const reference = plateBox(ORBIT_PARTS.reference)
const handle = plateBox(ORBIT_PARTS.handle)
const collapseIcon = plateBox(ORBIT_MARKS.collapseIcon)
const pauseIcon = plateBox(ORBIT_MARKS.pauseIcon)
const decreaseIcon = plateBox(ORBIT_MARKS.decreaseIcon)
const increaseIcon = plateBox(ORBIT_MARKS.increaseIcon)
const statusType = platePercent(ORBIT_MARKS.statusType)
const timeType = platePercent(ORBIT_MARKS.timeType)
const dividerY = ORBIT_DIVIDER_Y - ORBIT_CLIP.y
const timerCenter = plateCenter(ORBIT_PARTS.timer)
const trackCenter = plateCenter(ORBIT_PARTS.track)
const handleCenter = plateCenter(ORBIT_PARTS.handle)
const referenceCenter = plateCenter(ORBIT_PARTS.reference)
const wordCenterX = status.x + 25.5

const STOP_SIGN = [
  'M1.3149 9.90107C1.16401 9.71249 1.07216 9.52998 1 9.3414L2.05623 9.08589C2.18744 9.29881 2.33833 9.49957 2.52858 9.62123H3.0731C3.0731 9.62123 3.15839 9.57257 3.25679 9.47523C3.36176 9.3779 3.41425 9.31098 3.41425 9.3049V8.81214C3.41425 8.81214 3.40769 8.76955 3.388 8.76347L1.89222 8.17946C1.37395 8.05171 1.12465 7.60153 1.12465 7.18178V6.73161C1.12465 6.50043 1.15089 6.34227 1.32146 6.12935C1.45923 5.94684 1.74789 5.67917 1.93158 5.56359C2.1612 5.4115 2.33177 5.38108 2.58107 5.38108H3.02718C3.6045 5.38108 4.03749 5.81909 4.25398 6.10501C4.40487 6.30576 4.49672 6.4761 4.56888 6.66469L3.51265 6.92019C3.38144 6.70727 3.23711 6.50652 3.0403 6.38485H2.60731C2.60731 6.38485 2.52202 6.4396 2.42362 6.53085C2.32521 6.6221 2.26617 6.6951 2.26617 6.70119V7.13919C2.26617 7.1757 2.29241 7.18786 2.29241 7.18786L3.79475 7.78404C4.30647 7.91179 4.56232 8.36196 4.56232 8.78172V9.27448C4.56232 9.50565 4.53608 9.66382 4.36551 9.87674C4.22774 10.0592 3.93908 10.3269 3.75539 10.4425C3.52577 10.5946 3.3552 10.625 3.1059 10.625H2.54171C1.96439 10.625 1.53796 10.187 1.3149 9.90107ZM7.47516 6.42135H6.75352V10.5763H5.612V6.42135H4.88379V5.41758H7.47516V6.42135ZM8.63636 10.4425C8.43955 10.3147 8.15089 10.0471 8.02624 9.87674C7.86223 9.66382 7.82943 9.50565 7.82943 9.27448V6.72552C7.82943 6.49435 7.85567 6.33618 8.02624 6.12326C8.16401 5.94076 8.45267 5.67309 8.63636 5.5575C8.86598 5.40542 9.03655 5.375 9.28585 5.375H9.83037C10.0797 5.375 10.2502 5.39933 10.4798 5.5575C10.6767 5.68525 10.9653 5.95293 11.09 6.12326C11.254 6.33618 11.2868 6.49435 11.2868 6.72552V9.27448C11.2868 9.50565 11.2605 9.66382 11.09 9.87674C10.9522 10.0592 10.6635 10.3269 10.4798 10.4425C10.2502 10.5946 10.0797 10.625 9.83037 10.625H9.28585C9.03655 10.625 8.86598 10.6007 8.63636 10.4425ZM9.11528 9.46915C9.22024 9.56648 9.29241 9.61515 9.29897 9.61515H9.80412C9.80412 9.61515 9.88941 9.56648 9.98782 9.46915C10.0928 9.37181 10.1453 9.3049 10.1453 9.29881V6.70119C10.1453 6.70119 10.0862 6.6221 9.98782 6.53085C9.88941 6.4396 9.81068 6.38485 9.80412 6.38485H9.29897C9.29897 6.38485 9.21368 6.4396 9.11528 6.53085C9.01031 6.62819 8.95783 6.6951 8.95783 6.70119V9.29881C8.95783 9.29881 9.01031 9.3779 9.11528 9.46915ZM15 6.7681V7.3217C15 7.55287 14.9738 7.71104 14.8032 7.92396C14.6654 8.10646 14.3768 8.37413 14.1931 8.48972C13.9634 8.6418 13.7929 8.67222 13.5436 8.67222H12.9531V10.5763H11.8182V5.41758H13.5436C13.7929 5.41758 13.9634 5.44192 14.1931 5.60009C14.3899 5.72784 14.672 5.99551 14.8032 6.16585C14.9672 6.37877 15 6.53693 15 6.7681ZM13.865 6.74377C13.865 6.74377 13.806 6.66469 13.7076 6.57344C13.6092 6.48218 13.5305 6.42743 13.5239 6.42743H12.9531V7.66845H13.5239C13.5239 7.66845 13.6092 7.61979 13.7076 7.52245C13.806 7.42512 13.865 7.3582 13.865 7.35211V6.74377Z',
  'M13.6875 4.0625H2.3125L4.9375 1H11.0625L13.6875 4.0625Z',
  'M13.6875 11.9375H2.3125L4.9375 15H11.0625L13.6875 11.9375Z',
]

const STOP_SIGN_PLAIN = [
  'M4.15 4.2H11.85L13.55 6.15V9.85L11.85 11.8H4.15L2.45 9.85V6.15Z',
  'M13.6875 4.0625H2.3125L4.9375 1H11.0625L13.6875 4.0625Z',
  'M13.6875 11.9375H2.3125L4.9375 15H11.0625L13.6875 11.9375Z',
]

function Chevron({ icon, dir }: { icon: { x: number; y: number; w: number; h: number }; dir: 'up' | 'left' | 'right' }) {
  const cx = icon.x + icon.w / 2
  const cy = icon.y + icon.h / 2
  const d = dir === 'up'
    ? `M${cx - 5.2} ${cy + 2.6} L${cx} ${cy - 2.6} L${cx + 5.2} ${cy + 2.6}`
    : dir === 'left'
      ? `M${cx + 1.6} ${cy - 5.2} L${cx - 3.4} ${cy} L${cx + 1.6} ${cy + 5.2} M${cx + 5.4} ${cy - 5.2} L${cx + 0.4} ${cy} L${cx + 5.4} ${cy + 5.2}`
      : `M${cx - 1.6} ${cy - 5.2} L${cx + 3.4} ${cy} L${cx - 1.6} ${cy + 5.2} M${cx - 5.4} ${cy - 5.2} L${cx - 0.4} ${cy} L${cx - 5.4} ${cy + 5.2}`
  return <path data-plate-part={dir === 'up' ? 'collapse' : dir === 'left' ? 'decrease' : 'increase'} d={d} />
}

function pct(value: number, span: number) {
  return `${100 * value / span}%`
}

export default function SkydioOrbitBlueprint() {
  return (
    <div
      className={styles.blueprint}
      style={{
        '--time-x': pct(timerCenter.x, ORBIT_CLIP.w),
        '--time-edge': pct(timerCenter.y - ORBIT_MARKS.ringRadius, ORBIT_CLIP.h),
        '--status-x': pct(wordCenterX, ORBIT_CLIP.w),
        '--status-edge': pct(status.y + ORBIT_MARKS.statusInkTop, ORBIT_CLIP.h),
        '--track-x': pct(track.x + track.w, ORBIT_CLIP.w),
        '--track-edge': pct(track.y + track.h, ORBIT_CLIP.h),
        '--handle-x': pct(handleCenter.x, ORBIT_CLIP.w),
        '--handle-edge': pct(handle.y + handle.h, ORBIT_CLIP.h),
      } as CSSProperties}
    >
      <svg className={styles.drawing} viewBox={`0 0 ${ORBIT_CLIP.w} ${ORBIT_CLIP.h}`} aria-hidden='true'>
        <defs>
          <mask id='orbit-track-gaps'>
            <rect className={styles.maskKeep} width={ORBIT_CLIP.w} height={ORBIT_CLIP.h} />
            <circle className={styles.maskCut} cx={referenceCenter.x} cy={referenceCenter.y} r={reference.w / 2 - 0.6} />
            <circle className={styles.maskCut} cx={handleCenter.x} cy={handleCenter.y} r={handle.w / 2 - 0.6} />
          </mask>
        </defs>
        <rect data-plate-part='widget' x={widget.x} y={widget.y} width={widget.w} height={widget.h} rx={ORBIT_MARKS.widgetRadius} />
        <line data-plate-part='divider' x1={widget.x} y1={dividerY} x2={widget.x + widget.w} y2={dividerY} />
        <circle data-plate-part='timer' cx={timerCenter.x} cy={timerCenter.y} r={ORBIT_MARKS.ringRadius} />
        <Chevron icon={collapseIcon} dir='up' />
        <rect data-plate-part='pause' x={pause.x} y={pause.y} width={pause.w} height={pause.h} rx={ORBIT_MARKS.pauseRadius} />
        <g data-plate-part='stop' className={styles.stopDetail} transform={`translate(${pauseIcon.x} ${pauseIcon.y})`}>
          {STOP_SIGN.map(d => <path key={d} d={d} />)}
        </g>
        <g data-plate-part='stop-plain' className={styles.stopPlain} transform={`translate(${pauseIcon.x} ${pauseIcon.y})`}>
          {STOP_SIGN_PLAIN.map(d => <path key={d} d={d} />)}
        </g>
        <Chevron icon={decreaseIcon} dir='left' />
        <Chevron icon={increaseIcon} dir='right' />
        <g mask='url(#orbit-track-gaps)'>
          <rect data-plate-part='track' x={track.x} y={track.y} width={track.w} height={track.h} rx={track.h / 2} />
          <line data-plate-part='progress' x1={referenceCenter.x} y1={trackCenter.y} x2={handleCenter.x} y2={trackCenter.y} />
        </g>
        <circle data-plate-part='reference' cx={referenceCenter.x} cy={referenceCenter.y} r={reference.w / 2} />
        <circle data-plate-part='handle' cx={handleCenter.x} cy={handleCenter.y} r={handle.w / 2} />
      </svg>
      <span
        className={`${styles.glyph} ${styles.glyphStatus}`}
        style={{ left: `${statusType.x}%`, top: `${statusType.y}%`, width: `${statusType.w}%`, height: `${statusType.h}%`, fontSize: `${100 * ORBIT_MARKS.statusType.size / ORBIT_CLIP.w}cqw`, lineHeight: `${100 * ORBIT_MARKS.statusType.line / ORBIT_CLIP.w}cqw` }}
      >Orbiting</span>
      <span
        className={`${styles.glyph} ${styles.glyphTime}`}
        style={{ left: `${timeType.x}%`, top: `${timeType.y}%`, width: `${timeType.w}%`, height: `${timeType.h}%`, fontSize: `${100 * ORBIT_MARKS.timeType.size / ORBIT_CLIP.w}cqw`, lineHeight: `${100 * ORBIT_MARKS.timeType.line / ORBIT_CLIP.w}cqw` }}
      >{ORBIT_TIME}</span>
      <span className={`${styles.leader} ${styles.leaderTime} ${styles.wideOnly}`} />
      <span className={`${styles.leader} ${styles.leaderStatus}`} />
      <span className={`${styles.leader} ${styles.leaderSlider} ${styles.wideOnly}`} />
      <span className={`${styles.leader} ${styles.leaderProgress}`} />
      <p className={`${styles.label} ${styles.labelTime} ${styles.wideOnly}`}>state: time</p>
      <p className={`${styles.label} ${styles.labelStatus}`}>config: displayName</p>
      <p className={`${styles.label} ${styles.labelSlider} ${styles.wideOnly}`}>config: orbit-slider</p>
      <p className={`${styles.label} ${styles.labelProgress}`}>state: orbitProgress</p>
    </div>
  )
}
