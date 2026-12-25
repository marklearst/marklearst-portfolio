import styles from './StatusText.module.css'

export function StatusText({
  tone,
  children,
}: {
  tone: 'backed' | 'partial' | 'missing' | 'neutral'
  children: string
}) {
  return (
    <span className={styles.status} data-tone={tone}>
      {children}
    </span>
  )
}
