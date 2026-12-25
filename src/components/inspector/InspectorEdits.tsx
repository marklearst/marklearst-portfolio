'use client'

import { useId } from 'react'
import { Slider } from '@/components/ui/Slider'
import {
  builtPixels,
  editableOf,
  fontSizeScale,
  radiusRange,
  spaceRange,
} from '@/lib/inspector/token-edits'
import { DEFAULT_SELECTION, tokenGraph } from '@/lib/inspector/graph'
import type { PropertyReport, TokenChange } from '@/lib/inspector/types'
import { useInspector, useInspectorController } from './InspectorProvider'
import styles from './Inspector.module.css'

function shownSize(value: string | null | undefined) {
  if (!value) return ''
  const px = Number.parseFloat(value)
  return Number.isFinite(px) ? `${Number(px.toFixed(2))}px` : value
}

function currentBase(role: string, changes: readonly TokenChange[]) {
  return changes.find((change) => change.kind === 'type' && change.path === role)?.current
    ?? tokenGraph().chain(role, DEFAULT_SELECTION)?.steps.at(-1)?.path
    ?? role
}

function currentPx(path: string, changes: readonly TokenChange[]) {
  const change = changes.find((entry) => entry.path === path && (entry.kind === 'radius' || entry.kind === 'space'))
  return change ? Number.parseInt(change.current, 10) : builtPixels(path)
}

export function PropertyEdit({ property }: { property: PropertyReport }) {
  const controller = useInspectorController()
  const changes = useInspector((state) => state.changes)
  const brand = useInspector((state) => state.brand)
  const chain = property.chains.find((entry) => editableOf(property.id, entry))
  if (!chain) return null
  const editable = editableOf(property.id, chain)
  if (!editable) return null
  const change = changes.find((entry) => entry.path === editable.path || (editable.kind === 'accent' && entry.kind === 'accent'))

  if (editable.kind === 'type') {
    const scale = fontSizeScale()
    const current = currentBase(editable.path, changes)
    const index = Math.max(0, scale.findIndex((step) => step.path === current))
    const step = scale[index]
    const roleName = editable.path.split('.')[2] ?? 'Type'
    const label = roleName === 'ui' ? 'UI size' : `${roleName[0].toUpperCase()}${roleName.slice(1)} size`
    return (
      <div className={styles.edit}>
        <div className={styles.stepper}>
          <button
            type='button'
            className={styles.step}
            data-dock-focus={`edit:${editable.path}:down`}
            aria-label={`Smaller ${label}`}
            disabled={index <= 0}
            onClick={() => controller.setTypeSize(editable.path, scale[index - 1].path)}
          >
            −
          </button>
          <p className={styles.editValue}>
            <code>{step.path}</code>
            <span>{shownSize(property.computed) || step.text}</span>
          </p>
          <button
            type='button'
            className={styles.step}
            data-dock-focus={`edit:${editable.path}:up`}
            aria-label={`Larger ${label}`}
            disabled={index >= scale.length - 1}
            onClick={() => controller.setTypeSize(editable.path, scale[index + 1].path)}
          >
            +
          </button>
        </div>
        {change && (
          <p className={styles.was}>
            was {change.original}
            <button type='button' className={styles.textButton} data-dock-focus={`reset:${change.id}`} onClick={() => controller.resetChange(change.id)}>
              Reset
            </button>
          </p>
        )}
      </div>
    )
  }

  if (editable.kind === 'radius' || editable.kind === 'space') {
    return <DimensionEdit kind={editable.kind} path={editable.path} change={change} />
  }

  return <AccentEdit change={change} hue={brand.hue} hex={brand.hex} />
}

function DimensionEdit({ kind, path, change }: { kind: 'radius' | 'space'; path: string; change?: TokenChange }) {
  const controller = useInspectorController()
  const changes = useInspector((state) => state.changes)
  const id = useId()
  const range = kind === 'radius' ? radiusRange() : spaceRange(path)
  const value = currentPx(path, changes)
  const name = kind === 'radius' ? `Corner radius, ${path}` : `Spacing, ${path}`
  return (
    <div className={styles.edit}>
      <label className={styles.editLabel} htmlFor={id}>{kind === 'radius' ? 'Radius' : 'Spacing'}</label>
      <Slider
        id={id}
        data-dock-focus={`edit:${path}`}
        min={range.min}
        max={range.max}
        step={1}
        value={value}
        onValueChange={(next) => controller.setDimension(path, next)}
        onPointerUp={() => controller.settleEdit(path)}
        onKeyUp={() => controller.settleEdit(path)}
        aria-label={name}
        aria-valuetext={`${name}, ${value}px`}
      />
      {change && (
        <p className={styles.was}>
          was {change.original}
          <button type='button' className={styles.textButton} data-dock-focus={`reset:${change.id}`} onClick={() => controller.resetChange(change.id)}>
            Reset
          </button>
        </p>
      )}
    </div>
  )
}

function AccentEdit({ change, hue, hex }: { change?: TokenChange; hue: number; hex: string }) {
  const controller = useInspectorController()
  const id = useId()
  return (
    <div className={styles.edit}>
      <label className={styles.editLabel} htmlFor={id}>Accent hue</label>
      <Slider
        id={id}
        data-dock-focus='edit:accent'
        min={0}
        max={controller.brand.max}
        step={1}
        value={hue}
        onValueChange={controller.setBrand}
        onPointerUp={() => controller.settleEdit('semantic.color.accent.primary')}
        onKeyUp={() => controller.settleEdit('semantic.color.accent.primary')}
        aria-label='Accent hue'
        aria-valuetext={`Hue ${hue}, ${hex}`}
      />
      {change && (
        <p className={styles.was}>
          was {change.original}
          <button type='button' className={styles.textButton} data-dock-focus='reset:accent' onClick={() => controller.resetChange('accent')}>
            Reset
          </button>
        </p>
      )}
    </div>
  )
}

export function ChangeBar() {
  const controller = useInspectorController()
  const changes = useInspector((state) => state.changes)
  if (!changes.length) return null
  return (
    <div className={styles.changeBar}>
      <p>{changes.length} {changes.length === 1 ? 'change' : 'changes'}</p>
      <button type='button' className={styles.textButton} data-dock-focus='copy-changes' onClick={() => void controller.copyChanges()}>
        Copy changes
      </button>
      <button type='button' className={styles.textButton} data-dock-focus='reset-all' onClick={() => controller.resetChanges()}>
        Reset all
      </button>
    </div>
  )
}
