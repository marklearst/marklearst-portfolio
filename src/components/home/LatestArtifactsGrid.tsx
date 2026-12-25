'use client'

import { useEffect, useRef, useState, type CSSProperties } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowRightIcon } from '@/components/ui/Icon'
import ArtifactMicroPreview from './ArtifactMicroPreview'
import styles from './LatestArtifacts.module.css'

export interface LatestArtifactItem {
  slug: string
  title: string
  summary: string
  publishedAt: string
}

const formatDate = (iso: string) => new Intl.DateTimeFormat('en-US', {
  month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC',
}).format(new Date(iso))

export default function LatestArtifactsGrid({ items }: { items: LatestArtifactItem[] }) {
  const list = useRef<HTMLUListElement>(null)
  const router = useRouter()
  // Cards render visible on the server. Motion is only added once the client can watch for them.
  const [reveal, setReveal] = useState<'none' | 'waiting' | 'in'>('none')

  useEffect(() => {
    const node = list.current
    if (!node) return
    if (node.getBoundingClientRect().top < window.innerHeight) return
    setReveal('waiting')
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      setReveal('in')
      observer.disconnect()
    }, { rootMargin: '0px 0px -10% 0px' })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  return (
    <ul ref={list} className={styles.grid} data-reveal={reveal}>
      {items.map((item, index) => {
        const href = `/artifacts/${item.slug}`
        const warm = () => router.prefetch(href)
        return (
          <li key={item.slug} className={styles.card} style={{ '--i': index } as CSSProperties}>
            <div className={styles.preview}>
              <ArtifactMicroPreview slug={item.slug} />
            </div>
            <div className={styles.body}>
              <time dateTime={item.publishedAt}>{formatDate(item.publishedAt)}</time>
              <h3>
                <Link href={href} className={styles.titleLink} onMouseEnter={warm} onMouseDown={warm} onFocus={warm} onTouchStart={warm}>
                  {item.title}
                </Link>
              </h3>
              <p>{item.summary}</p>
              <span className={styles.open} aria-hidden='true'>Open artifact <ArrowRightIcon size={16} /></span>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
