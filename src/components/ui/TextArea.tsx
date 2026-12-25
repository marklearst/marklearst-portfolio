import type { ComponentProps } from 'react'
import styles from './TextArea.module.css'

export interface TextAreaProps extends ComponentProps<'textarea'> {
  label: string
  hint?: string
}

/** A labeled multi-line field. The label stays visible, including after paste. */
export function TextArea({ label, hint, id, className, ...props }: TextAreaProps) {
  const fieldId = id ?? 'text-area'
  const hintId = hint ? `${fieldId}-hint` : undefined
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={fieldId}>
        {label}
      </label>
      {hint && (
        <p className={styles.hint} id={hintId}>
          {hint}
        </p>
      )}
      <textarea
        {...props}
        id={fieldId}
        aria-describedby={hintId}
        className={className ? `${styles.input} ${className}` : styles.input}
      />
    </div>
  )
}
