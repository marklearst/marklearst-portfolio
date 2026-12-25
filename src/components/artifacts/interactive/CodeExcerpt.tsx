import CodeBlock from '@/components/content/CodeBlock'
import DisclosureSummary from '@/components/ui/DisclosureSummary'
import styles from './CodeExcerpt.module.css'

type CodeExcerptProps = {
  title: string
  code: string
  language?: string
}

/** A short excerpt from the running component, closed until someone asks for it. */
export function CodeExcerpt({ title, code, language = 'tsx' }: CodeExcerptProps) {
  return (
    <details className={styles.excerpt}>
      <DisclosureSummary>{title}</DisclosureSummary>
      <div className={styles.body}>
        <CodeBlock code={code.trim()} language={language} />
      </div>
    </details>
  )
}
