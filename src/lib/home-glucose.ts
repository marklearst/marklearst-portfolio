import { getGlucoseDemoData, type GlucoseDemoScenario } from './glucose-demo'

export const HOME_GLUCOSE_SCENARIOS: { id: GlucoseDemoScenario; label: string }[] = [
  { id: 'complete', label: 'Complete data' },
  { id: 'missing', label: 'Missing readings' },
  { id: 'empty', label: 'No data' },
]

export type HomeGlucoseSample = ReturnType<typeof getHomeGlucoseSamples>[number]

/**
 * The same synthetic samples the GlucoseIQ case study runs through analyzeGlucose(),
 * reduced to what the Home panel draws: the report numbers and the last 24 hours.
 * Computed at build time, so the analysis code never ships to Home.
 */
export function getHomeGlucoseSamples() {
  return HOME_GLUCOSE_SCENARIOS.map(({ id, label }) => {
    const { report, trace, latest } = getGlucoseDemoData(id)
    const range = report.timeInRange
    return {
      id,
      label,
      trace,
      latest,
      valid: report.valid,
      meanGlucose: report.meanGlucose,
      gmi: report.gmi,
      cv: report.cv,
      timeInRange: range?.inRange.percentage ?? null,
      below: range ? range.veryLow.percentage + range.low.percentage : null,
      above: range ? range.high.percentage + range.veryHigh.percentage : null,
      activePercent: report.dataSufficiency.activePercent,
      meetsCGMStandard: report.dataSufficiency.meetsCGMStandard,
      daysOfData: report.dataSufficiency.daysOfData,
      totalReadings: report.dataSufficiency.totalReadings,
    }
  })
}
