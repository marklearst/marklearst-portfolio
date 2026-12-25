'use client'

import { useId, useState, type CSSProperties } from 'react'
import { useAnimatedSelection } from '@/hooks/useAnimatedSelection'
import {
  HAILSTORM_COLORS,
  HAILSTORM_SOURCE,
  HAILSTORM_STATES,
  HAILSTORM_SURFACE,
  HAILSTORM_VARIANTS,
  hailstormPaint,
  type HailstormState,
  type HailstormVariantId,
} from '@/lib/hailstorm-home'
import styles from './HomeLivePanel.module.css'

const ratio = (value: number) => `${value.toFixed(2)}:1`

function Verdict({ pass, children }: { pass: boolean; children: string }) {
  return <span className={styles.checkVerdict} data-fail={!pass || undefined}>{children}</span>
}

/**
 * Hailstorm's Button, rebuilt on Home from the fork's published classes and tokens.
 * Pick a variant and a state, or hover, focus, and press the specimen itself; the
 * contrast checks are measured from the same token values the Button paints with.
 */
export default function HomeHailstormPanel() {
  const id = useId()
  const { value: variantId, select } = useAnimatedSelection<HailstormVariantId>('primary')
  const [state, setState] = useState<HailstormState>('rest')
  const [hovered, setHovered] = useState(false)
  const [focusVisible, setFocusVisible] = useState(false)
  const [presses, setPresses] = useState(0)

  // Direct interaction with the specimen wins over the state buttons while it lasts.
  const shown: HailstormState = state === 'disabled' ? 'disabled' : focusVisible ? 'focus' : hovered ? 'hover' : state
  const { variant, paint, fill, labelRatio, ring, border } = hailstormPaint(variantId, shown)
  const disabled = shown === 'disabled'

  const specimenStyle = {
    '--hs-bg': paint.background ? HAILSTORM_COLORS[paint.background] : 'transparent',
    '--hs-fg': HAILSTORM_COLORS[paint.text],
    '--hs-border': paint.border ? HAILSTORM_COLORS[paint.border] : 'transparent',
    '--hs-ring': ring ? HAILSTORM_COLORS[ring.token] : 'transparent',
    '--hs-surface': HAILSTORM_COLORS[HAILSTORM_SURFACE],
  } as CSSProperties

  function chooseState(next: HailstormState) {
    setState(next)
    setHovered(false)
    setFocusVisible(false)
  }

  return (
    <div className={styles.frame} data-work-preview=''>
      <section className={styles.panel} aria-label='Hailstorm Button states and contrast, live on Home' data-hailstorm-variant={variant.id} data-hailstorm-state={shown}>
        <header className={styles.header}>
          <span className={styles.product}>Hailstorm</span>
          <span className={styles.mode}>Button · React 19 · Tailwind v4 tokens</span>
        </header>

        <div className={styles.hailstormControls}>
          <div className={styles.choices} role='group' aria-label='Choose a Button variant'>
            {HAILSTORM_VARIANTS.map(entry => (
              <button
                key={entry.id}
                type='button'
                aria-pressed={entry.id === variantId}
                aria-controls={`${id}-specimen`}
                onClick={event => select(entry.id, event.detail > 0)}
              >
                {entry.label}
              </button>
            ))}
          </div>
          <div className={`${styles.choices} ${styles.stateChoices}`} role='group' aria-label='Choose a Button state'>
            {HAILSTORM_STATES.map(entry => (
              <button
                key={entry.id}
                type='button'
                aria-pressed={entry.id === state}
                aria-controls={`${id}-specimen`}
                onClick={() => chooseState(entry.id)}
              >
                {entry.label}
              </button>
            ))}
          </div>
        </div>

        <div id={`${id}-specimen`} className={styles.result}>
          <div className={styles.specimenStage}>
            <div className={styles.specimenCanvas} style={specimenStyle}>
              <button
                type='button'
                className={styles.hailstormButton}
                data-ring={ring ? '' : undefined}
                data-underline={paint.underline || undefined}
                disabled={disabled}
                onPointerEnter={event => { if (event.pointerType === 'mouse') setHovered(true) }}
                onPointerLeave={() => setHovered(false)}
                onFocus={event => setFocusVisible(event.currentTarget.matches(':focus-visible'))}
                onBlur={() => setFocusVisible(false)}
                onClick={() => setPresses(count => count + 1)}
              >
                {variant.label} button
              </button>
            </div>
            <p className={styles.specimenHint}>
              {disabled
                ? 'Disabled buttons leave the tab order and ignore clicks.'
                : presses > 0
                  ? `Clicked ${presses} ${presses === 1 ? 'time' : 'times'}. Hover, Tab to it, or press it again.`
                  : 'Hover it, Tab to it, or press it.'}
            </p>
            <pre className={styles.variantClasses}><code>{variant.classes}</code></pre>
          </div>

          <div className={styles.outcome}>
            <p className={styles.verdict}>
              <span>{variant.label} · {HAILSTORM_STATES.find(entry => entry.id === shown)?.label}</span>
            </p>
            <ul className={styles.checks}>
              <li>
                <span className={styles.checkName}>Label contrast</span>
                <span className={styles.checkValue}>
                  <code>{paint.text}</code> on <code>{fill}</code>
                  <strong>{ratio(labelRatio)}</strong>
                </span>
                {disabled
                  ? <span className={styles.checkVerdict} data-exempt=''>Disabled controls are exempt</span>
                  : <Verdict pass={labelRatio >= 4.5}>{labelRatio >= 4.5 ? 'Passes AA normal text (4.5:1)' : 'Below AA normal text (4.5:1)'}</Verdict>}
              </li>
              {ring && (
                <li>
                  <span className={styles.checkName}>Focus ring <code>{ring.token}</code></span>
                  <span className={styles.checkValue}>
                    vs surface <strong>{ratio(ring.againstSurface)}</strong> · vs fill <strong>{ratio(ring.againstFill)}</strong>
                  </span>
                  <Verdict pass={ring.againstSurface >= 3}>
                    {ring.againstSurface >= 3 ? 'Ring reaches 3:1 against the surface' : 'Ring below 3:1 against the surface'}
                  </Verdict>
                </li>
              )}
              {border && !ring && (
                <li>
                  <span className={styles.checkName}>Border <code>{border.token}</code></span>
                  <span className={styles.checkValue}>vs surface <strong>{ratio(border.againstSurface)}</strong></span>
                  {disabled
                    ? <span className={styles.checkVerdict} data-exempt=''>Disabled controls are exempt</span>
                    : <Verdict pass={border.againstSurface >= 3}>{border.againstSurface >= 3 ? 'Reaches 3:1 non-text contrast' : 'Below 3:1 non-text contrast'}</Verdict>}
                </li>
              )}
              <li>
                <span className={styles.checkName}>Keyboard</span>
                <span className={styles.checkValue}>
                  {disabled ? 'Skipped: native disabled' : shown === 'focus' ? 'Focused: 2px ring from focus:ring-2' : 'Native button: Tab reaches it, Enter and Space press it'}
                </span>
              </li>
            </ul>
            <p className={styles.reason}>
              <span className={styles.ruleId}>Tokens from <code>{HAILSTORM_SOURCE.tokens}</code> · classes from <code>{HAILSTORM_SOURCE.button}</code></span>
            </p>
          </div>
        </div>
        <p className='sr-only' role='status' aria-live='polite'>
          {variant.label}, {shown}. Label contrast {ratio(labelRatio)}.
        </p>
      </section>
    </div>
  )
}
