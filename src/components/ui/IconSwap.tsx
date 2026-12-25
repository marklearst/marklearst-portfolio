import type { ReactNode } from 'react'
import styles from './IconSwap.module.css'

/**
 * Two icons that share one slot. When `swapped` changes, the leaving icon
 * shrinks and blurs out while the arriving one sharpens into place, so a
 * state change such as Copy to Copied reads as one icon becoming the other.
 * Both icons are decorative; the control's own label carries the state.
 */
export function IconSwap({ swapped, from, to }: { swapped: boolean; from: ReactNode; to: ReactNode }) {
  return (
    <span className={styles.swap} data-swapped={swapped || undefined} aria-hidden='true'>
      <span className={styles.from}>{from}</span>
      <span className={styles.to}>{to}</span>
    </span>
  )
}
