import type { ReactNode } from 'react'
import styles from './LiveStatus.module.css'

export function LiveStatus({ children }: { children: ReactNode }) {
  return (
    <p className={styles.status} role='status' aria-live='polite'>
      {children}
    </p>
  )
}
