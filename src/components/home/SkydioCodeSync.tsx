'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import type { CodeLines } from '@/components/artifacts/highlight/prism-highlight'
import ProjectReveal from './ProjectReveal'
import type { ProjectRevealPair } from '@/data/project-reveals'
import { SKYDIO_PART_LABELS, uncoveredSkydioParts, type SkydioPart } from './skydio-code-sync'
import styles from './SkydioCodeSync.module.css'

/**
 * The Skydio reveal beside the real config it comes from. As the seam uncovers the blueprint,
 * the lines that drive each uncovered part light up in the code window.
 */
export default function SkydioCodeSync({
  pair,
  lines,
  parts,
  children,
}: {
  pair: ProjectRevealPair
  lines: CodeLines
  parts: Array<SkydioPart | null>
  children: ReactNode
}) {
  const [peel, setPeel] = useState(pair.rest)
  const onPeelChange = useCallback((next: number) => setPeel(next), [])
  const uncovered = uncoveredSkydioParts(peel)
  const lit = new Set(uncovered)
  const code = useRef<HTMLPreElement>(null)

  // Keep the lit lines in view when the window scrolls, without moving the page.
  useEffect(() => {
    const pre = code.current
    const first = pre?.querySelector<HTMLElement>('[data-marked]')
    if (!pre || !first || pre.scrollHeight <= pre.clientHeight) return
    const top = first.offsetTop - pre.clientHeight / 2 + first.offsetHeight / 2
    pre.scrollTo({ top: Math.max(0, top), behavior: 'instant' })
  }, [peel])

  return (
    <div className={styles.sync} data-work-preview-group=''>
      <div className={styles.revealHost}>
        <ProjectReveal pair={pair} onPeelChange={onPeelChange}>{children}</ProjectReveal>
      </div>
      <figure className={styles.window} data-work-swipe-ignore='' aria-label='Skydio config synced to the reveal'>
        <figcaption className={styles.bar}>
          <span className={styles.file}>AutonomyWidget.configs.ts</span>
          <span className={styles.state}>
            {uncovered.length === 0 ? 'Widget only' : `${uncovered.length} of 4 parts uncovered`}
          </span>
        </figcaption>
        <pre ref={code} className={styles.code} tabIndex={0} role='group' aria-label='Skydio config excerpt, TypeScript and JSX'>
          <code>
            {lines.map((tokens, index) => {
              const part = parts[index]
              const marked = part !== null && part !== undefined && lit.has(part)
              return (
                <span key={index} className={styles.line} data-marked={marked || undefined} data-part={part ?? undefined}>
                  {tokens.map((token, tokenIndex) => (
                    <span key={tokenIndex} style={token.style}>{token.text}</span>
                  ))}
                  {'\n'}
                </span>
              )
            })}
          </code>
        </pre>
        <ul className={styles.legend} aria-label='Blueprint labels and their source lines'>
          {(Object.keys(SKYDIO_PART_LABELS) as SkydioPart[]).map(part => (
            <li key={part} data-lit={lit.has(part) || undefined}>
              <span className={styles.dot} aria-hidden='true' />
              <code>{SKYDIO_PART_LABELS[part]}</code>
            </li>
          ))}
        </ul>
      </figure>
    </div>
  )
}
