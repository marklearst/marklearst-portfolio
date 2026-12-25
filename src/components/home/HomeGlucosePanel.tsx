'use client'

import { useId, useMemo } from 'react'
import { useAnimatedSelection } from '@/hooks/useAnimatedSelection'
import {
  GLUCOSE_DEMO_END,
  GLUCOSE_DEMO_INTERVAL,
  GLUCOSE_DEMO_TRACE_START,
} from '@/lib/glucose-demo-model.mjs'
import type { GlucoseDemoScenario } from '@/lib/glucose-demo'
import type { HomeGlucoseSample } from '@/lib/home-glucose'
import { CircleCheckIcon } from '@/components/ui/Icon'
import styles from './HomeLivePanel.module.css'

const formatNumber = (value: number | null, digits = 0) => (
  value !== null && Number.isFinite(value) ? value.toFixed(digits) : '—'
)

// Same plot geometry as the GlucoseIQ case study chart: 40–260 mg/dL over the last 24 hours.
const plot = { left: 34, top: 12, width: 514, height: 128 }
const traceIntervals = (GLUCOSE_DEMO_END - GLUCOSE_DEMO_TRACE_START) / GLUCOSE_DEMO_INTERVAL
const xAt = (interval: number) => plot.left + (interval / traceIntervals) * plot.width
const yAt = (value: number) => plot.top + ((260 - value) / 220) * plot.height

function tracePaths(trace: HomeGlucoseSample['trace']) {
  const segments: { interval: number; d: string }[] = []
  let previous = -Infinity
  for (const [interval, value] of trace) {
    const point = `${xAt(interval).toFixed(2)},${yAt(value).toFixed(2)}`
    if (interval - previous > 1) segments.push({ interval, d: `M${point}` })
    else segments[segments.length - 1].d += ` L${point}`
    previous = interval
  }
  return segments
}

/**
 * The GlucoseIQ sample report from the case study, small enough for Home.
 * One tap switches the synthetic sample, and the metrics, the SVG trace, and the
 * data-sufficiency verdict all come from the same analyzeGlucose() report.
 */
export default function HomeGlucosePanel({ samples }: { samples: HomeGlucoseSample[] }) {
  const id = useId()
  const { value: selectedId, select } = useAnimatedSelection<GlucoseDemoScenario>('complete')
  const sample = samples.find(entry => entry.id === selectedId) ?? samples[0]
  const paths = useMemo(() => tracePaths(sample.trace), [sample.trace])
  const { valid } = sample
  const incomplete = valid && !sample.meetsCGMStandard

  const bands = [
    { label: 'Below 70', value: sample.below, color: 'var(--component-glucose-low)' },
    { label: '70–180', value: sample.timeInRange, color: 'var(--component-glucose-inRange)' },
    { label: 'Above 180', value: sample.above, color: 'var(--component-glucose-high)' },
  ]

  const status = !valid
    ? 'No readings to analyze'
    : sample.meetsCGMStandard
      ? 'Enough data for a 14-day report'
      : 'Usable readings. Incomplete coverage.'
  const statusDetail = !valid
    ? 'Values stay empty until readings are available.'
    : incomplete
      ? 'Eight hours are missing each day. The trace keeps those gaps.'
      : 'All expected readings are present in this synthetic sample.'

  const chartSummary = !valid
    ? 'No glucose readings are available. The chart is empty.'
    : `The final 24 hours of a 14-day synthetic sample, in mg/dL. ${sample.trace.length} readings are shown.${selectedId === 'missing' ? ' The line is interrupted from 06:00 to 14:00 UTC because readings are missing.' : ''}`

  return (
    <div className={styles.frame} data-work-preview=''>
      <section className={styles.panel} aria-label='GlucoseIQ sample report, live on Home' data-glucose-scenario={selectedId}>
        <header className={styles.header}>
          <span className={styles.product}>GlucoseIQ</span>
          <span className={styles.mode}>analyzeGlucose() · synthetic data</span>
        </header>

        <div className={styles.choices} role='group' aria-label='Choose a sample data scenario'>
          {samples.map(entry => (
            <button
              key={entry.id}
              type='button'
              aria-pressed={entry.id === selectedId}
              aria-controls={`${id}-report`}
              onClick={event => select(entry.id, event.detail > 0)}
            >
              {entry.label}
            </button>
          ))}
        </div>

        <div id={`${id}-report`} className={`${styles.result} ${styles.glucoseResult}`}>
          <div className={styles.glucoseMetrics}>
            <dl className={styles.metricGrid}>
              <div className={styles.metricPrimary}>
                <dt>Time in range <span>70–180</span></dt>
                <dd>{formatNumber(sample.timeInRange, 1)}{valid && <span>%</span>}</dd>
              </div>
              <div>
                <dt><abbr title='Glucose Management Indicator'>GMI</abbr></dt>
                <dd>{formatNumber(sample.gmi, 1)}{valid && <span>%</span>}</dd>
              </div>
              <div>
                <dt>Variability <abbr title='Coefficient of variation'>CV</abbr></dt>
                <dd>{formatNumber(sample.cv, 1)}{valid && <span>%</span>}</dd>
              </div>
              <div>
                <dt>14-day mean</dt>
                <dd>{formatNumber(sample.meanGlucose, 1)}{valid && <span>mg/dL</span>}</dd>
              </div>
            </dl>

            <div className={styles.distribution}>
              <div className={styles.rangeBar} aria-hidden='true'>
                {bands.map(band => (
                  <span key={band.label} style={{ width: `${band.value ?? 0}%`, backgroundColor: band.color }} />
                ))}
              </div>
              <dl className={styles.rangeLegend}>
                {bands.map(band => (
                  <div key={band.label}>
                    <dt><i aria-hidden='true' style={{ backgroundColor: band.color }} />{band.label}</dt>
                    <dd>{valid ? `${formatNumber(band.value, 1)}%` : '—'}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>

          <figure className={styles.glucoseChart}>
            <figcaption className={styles.chartLabel}>
              <span>Last 24 hours</span>
              <span>mg/dL · UTC</span>
            </figcaption>
            <svg viewBox={`0 0 560 ${plot.height + 40}`} role='img' aria-labelledby={`${id}-chart-title ${id}-chart-desc`}>
              <title id={`${id}-chart-title`}>Synthetic glucose trace</title>
              <desc id={`${id}-chart-desc`}>{chartSummary}</desc>
              <rect className={styles.targetZone} x={plot.left} y={yAt(180)} width={plot.width} height={yAt(70) - yAt(180)} />
              {[250, 180, 70].map(value => (
                <g key={value}>
                  <line className={styles.gridLine} x1={plot.left} x2={plot.left + plot.width} y1={yAt(value)} y2={yAt(value)} strokeDasharray={value === 250 ? undefined : '3 5'} />
                  <text x='26' y={yAt(value) + 4} textAnchor='end'>{value}</text>
                </g>
              ))}
              {[0, 6, 12, 18, 24].map(hour => (
                <text key={hour} x={plot.left + (hour / 24) * plot.width} y={plot.height + 34} textAnchor={hour === 0 ? 'start' : hour === 24 ? 'end' : 'middle'}>
                  {String(hour === 24 ? 0 : hour).padStart(2, '0')}:00
                </text>
              ))}
              {paths.map(path => <path key={path.interval} className={styles.traceLine} d={path.d} vectorEffect='non-scaling-stroke' />)}
              {selectedId === 'missing' && (
                <text className={styles.chartAnnotation} x={plot.left + (10 / 24) * plot.width} y={plot.height / 2 + 16} textAnchor='middle'>Missing readings</text>
              )}
              {!valid && (
                <text className={styles.chartAnnotation} x={plot.left + plot.width / 2} y={plot.height / 2 + 16} textAnchor='middle'>No readings in this sample</text>
              )}
            </svg>
          </figure>
        </div>

        <p className={styles.sufficiency} data-incomplete={incomplete || undefined} data-empty={!valid || undefined}>
          <span className={styles.sufficiencyIcon} aria-hidden='true'>
            {valid && !incomplete ? <CircleCheckIcon size={18} /> : '!'}
          </span>
          <span className={styles.sufficiencyText}>
            <strong>{status}</strong>
            <span>{statusDetail}</span>
          </span>
          <span className={styles.coverage}>
            {valid ? `${formatNumber(sample.activePercent, 1)}%` : '—'}
            <span>active · {sample.totalReadings.toLocaleString('en-US')} readings</span>
          </span>
        </p>
        <p className='sr-only' role='status' aria-live='polite'>
          {sample.label}: {status}. Time in range {valid ? `${formatNumber(sample.timeInRange, 1)}%` : 'not available'}.
        </p>
      </section>
    </div>
  )
}
