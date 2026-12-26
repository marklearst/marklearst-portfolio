import { MATCH_LIMITS } from './config'
import { extractRequirementsDeterministic, sanitizeExtractedRequirements, type Extraction } from './extract'
import { potentialNotes, scoreExtracted } from './score'
import { clipJobText, jobTextIssue, looksLikeJobText } from './text'
import type { MatchMode, MatchResult } from './types'

export interface ModelExtraction {
  extract(jobText: string): Promise<unknown>
  extractStream?(jobText: string): AsyncGenerator<unknown>
}

export const FALLBACK_NOTE =
  'The model was not used. This result comes from a deterministic matcher that reads the job text and compares it with published work on this site.'

export const AI_NOTE =
  'A model read the job description into requirements. The percentage was calculated in code from those requirements and the evidence on this site.'

export function emptyResult(mode: MatchMode, outcome: MatchResult['outcome'], message: string): MatchResult {
  return {
    outcome,
    mode,
    modeNote: mode === 'ai' ? AI_NOTE : FALLBACK_NOTE,
    requirements: [],
    excluded: [],
    score: null,
    message,
  }
}

export function resultFromExtraction(extraction: Extraction, mode: MatchMode, note?: string): MatchResult {
  if (!extraction.isJobDescription) {
    return emptyResult(
      mode,
      'non-job',
      'This does not look like a job description. Paste a role with requirements, or try the invented sample.',
    )
  }
  const { scored, score, role } = scoreExtracted(extraction.requirements, extraction.posting ?? '')
  if (!score && scored.length > 0) {
    return {
      outcome: 'matched',
      mode,
      modeNote: note ?? (mode === 'ai' ? AI_NOTE : FALLBACK_NOTE),
      requirements: scored,
      excluded: extraction.excluded,
      score: null,
      message: 'Too little of this posting could be judged to score it fairly. Paste more of the role, or try the invented sample.',
      roleLine: role.line,
      roleFamily: role.family,
    }
  }
  if (extraction.incomplete) {
    return {
      outcome: 'matched',
      mode,
      modeNote: note ?? (mode === 'ai' ? AI_NOTE : FALLBACK_NOTE),
      requirements: scored,
      excluded: extraction.excluded,
      score: null,
      message: 'Too little of this posting could be read to score it fairly.',
      roleLine: role.line,
      roleFamily: role.family,
    }
  }
  return {
    outcome: 'matched',
    mode,
    modeNote: note ?? (mode === 'ai' ? AI_NOTE : FALLBACK_NOTE),
    requirements: scored,
    excluded: extraction.excluded,
    score,
    roleLine: role.line,
    roleFamily: role.family,
    potentialNotes: score?.potential != null ? potentialNotes(scored) : [],
    message: score
      ? `${score.percent}% of the scored requirements are backed by published work on this site.${
          extraction.omitted > 0
            ? ` The model returned more requirements than this page scores, so ${extraction.omitted} ${extraction.omitted === 1 ? 'was' : 'were'} left out.`
            : ''
        }`
      : 'No scored requirements were found.',
  }
}

export function runDeterministicMatch(jobText: string): MatchResult {
  const issue = jobTextIssue(jobText)
  if (issue === 'empty') {
    return emptyResult('fallback', 'empty', 'Paste a job description, drop a file, or try the invented sample.')
  }
  if (issue === 'too-large') {
    return emptyResult(
      'fallback',
      'too-large',
      `That text is longer than ${MATCH_LIMITS.maxChars.toLocaleString('en-US')} characters. Shorten it and try again.`,
    )
  }
  return resultFromExtraction(extractRequirementsDeterministic(clipJobText(jobText)), 'fallback')
}

export async function runMatch(options: {
  jobText: string
  useAi: boolean
  model?: ModelExtraction | null
}): Promise<MatchResult> {
  const fallback = runDeterministicMatch(options.jobText)
  if (fallback.outcome !== 'matched' && fallback.outcome !== 'non-job') return fallback
  if (!options.useAi || !options.model) return fallback.outcome === 'matched' ? fallback : runDeterministicMatch(options.jobText)

  try {
    const raw = await options.model.extract(clipJobText(options.jobText))
    const parsed = sanitizeExtractedRequirements(raw)
    const posting = clipJobText(options.jobText).toLowerCase()
    if (parsed) {
      parsed.requirements = parsed.requirements.filter((item) => posting.includes(item.text.toLowerCase()))
      parsed.posting = clipJobText(options.jobText)
      parsed.isJobDescription = parsed.requirements.length > 0
    }
    if (!parsed) {
      const recovered = runDeterministicMatch(options.jobText)
      return {
        ...recovered,
        mode: 'fallback',
        modeNote:
          'The model returned output this page could not use. A deterministic matcher produced this result instead.',
      }
    }
    if (!parsed.isJobDescription) {
      if (looksLikeJobText(options.jobText) && fallback.outcome === 'matched') {
        return {
          ...fallback,
          mode: 'fallback',
          modeNote:
            'The model did not return usable requirements. A deterministic matcher produced this result instead.',
        }
      }
      return emptyResult('ai', 'non-job', 'This does not look like a job description. Paste a role with requirements, or try the invented sample.')
    }
    return resultFromExtraction(parsed, 'ai')
  } catch {
    const recovered = runDeterministicMatch(options.jobText)
    return {
      ...recovered,
      mode: 'fallback',
      modeNote:
        'The model call failed, timed out, or hit a rate limit. A deterministic matcher produced this result instead.',
    }
  }
}
