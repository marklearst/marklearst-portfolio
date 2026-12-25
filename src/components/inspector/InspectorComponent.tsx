'use client'

import contract from '@/lib/inspector/generated/components.json'
import { sourceHref } from '@/lib/inspector/source-location'
import { useInspectorController } from './InspectorProvider'
import styles from './Inspector.module.css'

const BUTTON = contract.Button

/** The Button contract, taken from the TypeScript source at build time. Collapsed so tokens stay first. */
export default function InspectorComponent({ element }: { element: Element | null }) {
  const controller = useInspectorController()
  if (!element) return null
  const variant = element.getAttribute('data-variant') ?? 'primary'
  const size = element.getAttribute('data-size') ?? 'md'
  const href = sourceHref({ label: 'Button.tsx', file: BUTTON.file, line: BUTTON.line }, controller.commit())
  return (
    <details className={styles.component}>
      <summary>Component</summary>
      <p className={styles.componentJsx}>
        <code>{`<Button variant="${variant}" size="${size}">`}</code>
      </p>
      {BUTTON.description && <p className={styles.note}>{BUTTON.description.replace(/\s+/g, ' ')}</p>}
      <dl className={styles.props}>
        {BUTTON.props.map((prop) => (
          <div key={prop.name}>
            <dt>
              <code>{prop.name}</code>
              <span>{prop.type}{prop.default ? ` = ${prop.default}` : ''}</span>
            </dt>
            {prop.description && <dd>{prop.description}</dd>}
          </div>
        ))}
      </dl>
      <a href={href} target='_blank' rel='noopener noreferrer'>Open Button.tsx</a>
    </details>
  )
}
