'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import styles from '@/components/home/FeaturedWork.module.css'

export default function HomeReviewPreview({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(false)
  const [Demo, setDemo] = useState<typeof import('./HomeReviewDemo').default | null>(null)

  useEffect(() => {
    const panel = root.current?.closest('[data-work-project]')
    if (!panel) return
    const sync = () => setActive(panel.getAttribute('data-active') === 'true')
    sync()
    const observer = new MutationObserver(sync)
    observer.observe(panel, { attributes: true, attributeFilter: ['data-active'] })
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!active || Demo) return
    let cancelled = false
    // Interactive review code loads only after this tab is chosen.
    void import('./HomeReviewDemo').then((module) => {
      if (!cancelled) setDemo(() => module.default)
    })
    return () => {
      cancelled = true
    }
  }, [active, Demo])

  return (
    <div
      ref={root}
      className={styles.livePreview}
      data-work-preview=''
    >
      <div className={styles.liveStage}>
        {Demo ? <Demo active={active} /> : children}
      </div>
    </div>
  )
}
