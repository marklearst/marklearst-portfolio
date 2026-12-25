'use client'

import { useId } from 'react'
import { useAnimatedSelection } from '@/hooks/useAnimatedSelection'
import { PRIMITREE_DEMO } from '@/lib/primitree-demo'
import { getPrimitreeCssExcerpt } from '@/lib/primitree-demo-display'
import { ArrowRightIcon, CircleCheckIcon, CircleXIcon } from '@/components/ui/Icon'
import styles from './HomeLivePanel.module.css'

type ScenarioId = (typeof PRIMITREE_DEMO.scenarios)[number]['id']

/** The semantic.action value as written in the recorded tokens.json. */
function semanticValue(scenario: (typeof PRIMITREE_DEMO.scenarios)[number]) {
  const value = scenario.tokens.semantic.action.$value
  return typeof value === 'string' ? '\n        ' + JSON.stringify(value) : `{\n        "hex": ${JSON.stringify(value.hex)}\n      }`
}

const choices: Record<ScenarioId, string> = { literal: 'Literal color', reference: 'Base reference' }

/**
 * The recorded Primitree CLI runs from the case study, small enough for Home.
 * One tap switches semantic.action between a literal color and a base reference,
 * and the build stops or passes exactly as the recorded run did.
 */
export default function HomePrimitreePanel() {
  const id = useId()
  const { value: selectedId, select } = useAnimatedSelection<ScenarioId>('literal')
  const scenario = PRIMITREE_DEMO.scenarios.find(entry => entry.id === selectedId)!
  const blocked = scenario.build.exitCode !== 0
  const finding = scenario.checkReport.findings[0]
  const value = scenario.tokens.semantic.action.$value
  const literal = typeof value !== 'string'
  const shown = literal ? value.hex : value
  const cyan = scenario.tokens.color.cyan.$value.hex
  const css = getPrimitreeCssExcerpt(scenario.css)
  const declaration = css?.split('\n').find(line => line.trim().startsWith('--semantic-action:'))?.trim()

  return (
    <div className={styles.frame} data-work-preview=''>
      <section className={styles.panel} aria-label='Primitree layer rule, live on Home'>
        <header className={styles.header}>
          <span className={styles.product}>Primitree</span>
          <span className={styles.mode}>CLI {PRIMITREE_DEMO.provenance.version} · recorded runs</span>
        </header>

        <p className={styles.rule}>
          <span className={styles.ruleLabel}>Layer rule</span>
          <code>semantic</code>
          <ArrowRightIcon size={14} />
          <code>base</code>
          <span className={styles.ruleText}>Semantic tokens must reference the base layer.</span>
        </p>

        <div className={styles.choices} role='group' aria-label='Choose the semantic token value'>
          {PRIMITREE_DEMO.scenarios.map(entry => (
            <button
              key={entry.id}
              type='button'
              aria-pressed={entry.id === selectedId}
              aria-controls={`${id}-result`}
              onClick={event => select(entry.id, event.detail > 0)}
            >
              {choices[entry.id]}
            </button>
          ))}
        </div>

        <div id={`${id}-result`} className={styles.result} data-blocked={blocked || undefined}>
          <div className={styles.source}>
            <span className={styles.caption}>tokens.json</span>
            <pre className={styles.code}><code>{'{' + '\n  "semantic": {\n    "action": {\n      "$type": "color",\n      "$value": ' + semanticValue(scenario) + '\n    }\n  }\n}'}</code></pre>
          </div>
          <div className={styles.outcome}>
            <p className={styles.verdict}>
              {blocked ? <CircleXIcon size={20} /> : <CircleCheckIcon size={20} />}
              <span>{blocked ? 'Build stopped' : 'Build passed'}</span>
              <span className={styles.exit}>exit {scenario.build.exitCode}</span>
            </p>
            {blocked && finding ? (
              <p className={styles.reason}>
                <code>semantic.action</code> holds <code>{shown}</code> directly instead of pointing at <code>color.cyan</code>.
                <span className={styles.ruleId}>{finding.ruleId} · {finding.message}</span>
              </p>
            ) : (
              <p className={styles.reason}>
                <code>semantic.action</code> references <code>{shown}</code>, which resolves to <code>{cyan}</code>.
                {declaration && <code className={styles.declaration}>{declaration}</code>}
              </p>
            )}
          </div>
        </div>
        <p className='sr-only' role='status' aria-live='polite'>
          {blocked ? 'Build stopped.' : 'Build passed.'} exit {scenario.build.exitCode}.
        </p>
      </section>
    </div>
  )
}
