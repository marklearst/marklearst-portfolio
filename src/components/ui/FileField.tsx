'use client'

import { useId, useRef, useState, type DragEvent } from 'react'
import { Button } from './Button'
import styles from './FileField.module.css'

export interface FileFieldProps {
  label: string
  hint?: string
  accept: string
  disabled?: boolean
  onFile: (file: File) => void
}

/** A file button plus a drop target. Keyboard users get the same button. */
export function FileField({ label, hint, accept, disabled, onFile }: FileFieldProps) {
  const inputId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [active, setActive] = useState(false)

  const take = (file: File | undefined) => {
    if (!file || disabled) return
    onFile(file)
  }

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setActive(false)
    take(event.dataTransfer.files[0])
  }

  return (
    <div
      className={styles.drop}
      data-active={active || undefined}
      onDragEnter={(event) => {
        event.preventDefault()
        if (!disabled) setActive(true)
      }}
      onDragOver={(event) => {
        event.preventDefault()
      }}
      onDragLeave={() => setActive(false)}
      onDrop={onDrop}
    >
      <p className={styles.label}>{label}</p>
      {hint && <p className={styles.hint}>{hint}</p>}
      <input
        ref={inputRef}
        id={inputId}
        className={styles.input}
        type='file'
        accept={accept}
        disabled={disabled}
        tabIndex={-1}
        aria-hidden='true'
        onChange={(event) => {
          take(event.target.files?.[0])
          event.target.value = ''
        }}
      />
      <Button type='button' variant='secondary' disabled={disabled} onClick={() => inputRef.current?.click()}>
        Choose a file
      </Button>
    </div>
  )
}
