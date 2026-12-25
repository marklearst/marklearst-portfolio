import type { ReactNode } from 'react'
import styles from './InteractiveArticle.module.css'

type InteractiveArticleProps = {
  demo: ReactNode
  children: ReactNode
}

/**
 * Shared article frame for the interactive pieces. The working demo sits
 * above the explanation so a later article can reuse the same order.
 */
export function InteractiveArticle({ demo, children }: InteractiveArticleProps) {
  return (
    <div className={styles.shell}>
      <div className={styles.demo}>{demo}</div>
      <div className={styles.explanation}>{children}</div>
    </div>
  )
}
