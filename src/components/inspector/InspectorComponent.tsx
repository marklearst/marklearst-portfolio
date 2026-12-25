'use client'

import { useState } from 'react'
import contracts from '@/lib/inspector/generated/components.json'
import { sourceHref } from '@/lib/inspector/source-location'
import { useInspectorController } from './InspectorProvider'
import styles from './Inspector.module.css'

type ContractMap = typeof contracts
export type ComponentContractName = keyof ContractMap

const NAMES = Object.keys(contracts) as ComponentContractName[]

export function hasComponentContract(name: string | null | undefined): name is ComponentContractName {
  return Boolean(name && Object.prototype.hasOwnProperty.call(contracts, name))
}

function liveJsx(name: ComponentContractName, element: Element | null): string {
  const host = element?.closest('[data-component]') ?? element
  if (name === 'Button') {
    const variant = host?.getAttribute('data-variant') ?? 'primary'
    const size = host?.getAttribute('data-size') ?? 'md'
    return `<Button variant="${variant}" size="${size}">`
  }
  if (name === 'Segmented') {
    const label = host?.getAttribute('aria-label') ?? 'Options'
    const count = host?.querySelectorAll('[role="radio"]').length ?? 0
    return count > 0 ? `<Segmented label="${label}">{/* ${count} options */}</Segmented>` : `<Segmented label="${label}">`
  }
  if (name === 'Slider') {
    const input = host?.querySelector('input[type="range"]') as HTMLInputElement | null
    const min = input?.min || '0'
    const max = input?.max || '100'
    const value = input?.value || min
    return `<Slider min={${min}} max={${max}} value={${value}} />`
  }
  const chapters = host?.querySelectorAll('a[href^="#"]').length ?? 0
  return chapters > 0 ? `<ChapterNav label="In this case study" chapters={/* ${chapters} sections */} />` : '<ChapterNav label="In this case study" chapters={...} />'
}

interface InspectorComponentProps {
  componentName: string | null
  element: Element | null
  defaultOpen?: boolean
}

/** Real TypeScript component API contracts extracted at build time from the site source. */
export default function InspectorComponent({ componentName, element, defaultOpen = false }: InspectorComponentProps) {
  const controller = useInspectorController()
  const matched = hasComponentContract(componentName) ? componentName : null
  const [selected, setSelected] = useState<ComponentContractName>(matched ?? 'Button')
  const activeName = matched ?? selected
  const info = contracts[activeName]
  const fileName = info.file.split('/').pop() ?? `${activeName}.tsx`
  const href = sourceHref({ label: fileName, file: info.file, line: info.line }, controller.commit())

  return (
    <details className={styles.component} open={defaultOpen || undefined}>
      <summary>{matched ? `Component API · ${matched}` : `Component API (${NAMES.length})`}</summary>
      {!matched && (
        <div className={styles.componentTabs} role='tablist' aria-label='Site components'>
          {NAMES.map((name) => (
            <button
              key={name}
              type='button'
              role='tab'
              aria-selected={activeName === name}
              className={styles.componentTab}
              data-active={activeName === name || undefined}
              onClick={() => setSelected(name)}
            >
              {name}
            </button>
          ))}
        </div>
      )}
      <p className={styles.componentJsx}>
        <code>{liveJsx(activeName, matched ? element : null)}</code>
      </p>
      {info.description && <p className={styles.note}>{info.description.replace(/\s+/g, ' ')}</p>}
      <dl className={styles.props}>
        {info.props.map((prop) => (
          <div key={prop.name}>
            <dt>
              <code>{prop.name}</code>
              <span>{prop.type}{prop.default ? ` = ${prop.default}` : ''}</span>
            </dt>
            {prop.description && <dd>{prop.description}</dd>}
          </div>
        ))}
      </dl>
      <a href={href} target='_blank' rel='noopener noreferrer'>Open {fileName}</a>
    </details>
  )
}
