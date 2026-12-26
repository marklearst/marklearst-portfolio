import { EventType, type BaseEvent } from '@ag-ui/core'
import { EventEncoder } from '@ag-ui/encoder'
import {
  buildDataModelUpdate,
  buildMatchSurfaceComponents,
  buildProgressiveSurfaceUpdate,
  buildRoleSurfaceUpdate,
  createMatchSurfaceMessage,
} from './a2ui'
import { createGatewayExtractor } from './ai'
import { requestUsesModel } from './ai-flag'
import { A2UI_EVENT_NAME, MATCH_SURFACE_ID } from './config'
import { extractRequirementsDeterministic, sanitizeExtractedRequirements, type Extraction } from './extract'
import { readRole } from './role'
import { emptyResult, resultFromExtraction, runDeterministicMatch, type ModelExtraction } from './run'
import { clipJobText, jobTextIssue, looksLikeJobText } from './text'
import type { MatchMode, MatchResult } from './types'

export const MATCH_STEPS = [
  { id: 'read-job', label: 'Reading job description' },
  { id: 'identify-role', label: 'Identifying role focus' },
  { id: 'extract-requirements', label: 'Extracting requirements' },
  { id: 'check-evidence', label: 'Checking portfolio evidence' },
  { id: 'compose-surface', label: 'Scoring fit & composing surface' },
] as const

export type MatchStepId = (typeof MATCH_STEPS)[number]['id']

function pause(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve()
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function progressiveBatchEnds(total: number, maxFrames = 5): number[] {
  if (total <= 0) return []
  const frames = Math.min(total, maxFrames)
  const ends: number[] = []
  for (let i = 1; i <= frames; i += 1) {
    const end = Math.ceil((i * total) / frames)
    if (ends[ends.length - 1] !== end) ends.push(end)
  }
  return ends
}

export async function* matchEvents(options: {
  jobText: string
  useAi: boolean
  threadId: string
  runId: string
  model?: ModelExtraction | null
  stepDelayMs?: number
}): AsyncGenerator<BaseEvent> {
  const delayMs = options.stepDelayMs ?? 0
  const messageId = `${options.runId}-progress`

  yield {
    type: EventType.RUN_STARTED,
    threadId: options.threadId,
    runId: options.runId,
  }

  // Step 1: Read & validate job description
  yield { type: EventType.STEP_STARTED, stepName: 'read-job' }
  yield {
    type: EventType.TEXT_MESSAGE_START,
    messageId,
    role: 'assistant',
  }
  yield {
    type: EventType.TEXT_MESSAGE_CONTENT,
    messageId,
    delta: 'Reading the job description.',
  }

  const clipped = clipJobText(options.jobText)
  const issue = jobTextIssue(clipped)
  const useAi = requestUsesModel(options.useAi)
  await pause(delayMs)
  yield { type: EventType.STEP_FINISHED, stepName: 'read-job' }

  if (issue === 'empty' || issue === 'too-large') {
    const early = runDeterministicMatch(options.jobText)
    yield { type: EventType.STEP_STARTED, stepName: 'compose-surface' }
    yield { type: EventType.CUSTOM, name: 'match-result', value: early }
    yield { type: EventType.CUSTOM, name: A2UI_EVENT_NAME, value: createMatchSurfaceMessage() }
    yield {
      type: EventType.CUSTOM,
      name: A2UI_EVENT_NAME,
      value: {
        version: '1.0',
        updateComponents: {
          surfaceId: MATCH_SURFACE_ID,
          components: buildMatchSurfaceComponents(early),
        },
      },
    }
    yield { type: EventType.TEXT_MESSAGE_CONTENT, messageId, delta: ` ${early.message}` }
    yield { type: EventType.TEXT_MESSAGE_END, messageId }
    yield { type: EventType.STEP_FINISHED, stepName: 'compose-surface' }
    yield { type: EventType.RUN_FINISHED, threadId: options.threadId, runId: options.runId }
    return
  }

  // Step 2: Identify role focus & initialize A2UI surface
  yield { type: EventType.STEP_STARTED, stepName: 'identify-role' }
  const role = readRole(clipped)
  yield { type: EventType.CUSTOM, name: A2UI_EVENT_NAME, value: createMatchSurfaceMessage() }
  yield { type: EventType.CUSTOM, name: A2UI_EVENT_NAME, value: buildRoleSurfaceUpdate(role.line) }
  yield {
    type: EventType.CUSTOM,
    name: A2UI_EVENT_NAME,
    value: buildDataModelUpdate({ stage: 'role', roleFamily: role.family, roleLine: role.line }),
  }
  yield {
    type: EventType.TEXT_MESSAGE_CONTENT,
    messageId,
    delta: ` ${role.line}`,
  }
  await pause(delayMs)
  yield { type: EventType.STEP_FINISHED, stepName: 'identify-role' }

  // Step 3: Extract requirements (live AI stream when enabled, deterministic fallback otherwise)
  yield { type: EventType.STEP_STARTED, stepName: 'extract-requirements' }
  let extraction: Extraction | null = null
  let mode: MatchMode = 'fallback'
  let modeNote: string | undefined
  let nonJobEarly: MatchResult | null = null

  const deterministic = extractRequirementsDeterministic(clipped)

  if (useAi) {
    yield {
      type: EventType.TEXT_MESSAGE_CONTENT,
      messageId,
      delta: ' Streaming requirements from the model.',
    }
    const extractor = options.model ?? createGatewayExtractor()
    try {
      let rawFinal: unknown = null
      let lastReportedCount = 0

      if (extractor.extractStream) {
        for await (const partial of extractor.extractStream(clipped)) {
          rawFinal = partial
          const reqs =
            partial && typeof partial === 'object' && Array.isArray((partial as { requirements?: unknown[] }).requirements)
              ? (partial as { requirements: unknown[] }).requirements
              : []
          if (reqs.length >= lastReportedCount + 3) {
            lastReportedCount = reqs.length
            yield {
              type: EventType.CUSTOM,
              name: A2UI_EVENT_NAME,
              value: buildDataModelUpdate({ stage: 'extracting', extractedSoFar: reqs.length }),
            }
          }
        }
      } else {
        rawFinal = await extractor.extract(clipped)
      }

      const parsed = sanitizeExtractedRequirements(rawFinal)
      const postingLower = clipped.toLowerCase()
      if (parsed) {
        parsed.requirements = parsed.requirements.filter((item) => postingLower.includes(item.text.toLowerCase()))
        parsed.posting = clipped
        parsed.isJobDescription = parsed.requirements.length > 0
      }

      if (!parsed) {
        extraction = deterministic
        mode = 'fallback'
        modeNote = 'The model returned output this page could not use. A deterministic matcher produced this result instead.'
      } else if (!parsed.isJobDescription) {
        if (looksLikeJobText(clipped) && deterministic.isJobDescription) {
          extraction = deterministic
          mode = 'fallback'
          modeNote = 'The model did not return usable requirements. A deterministic matcher produced this result instead.'
        } else {
          nonJobEarly = emptyResult(
            'ai',
            'non-job',
            'This does not look like a job description. Paste a role with requirements, or try the invented sample.',
          )
        }
      } else {
        extraction = parsed
        mode = 'ai'
      }
    } catch {
      extraction = deterministic
      mode = 'fallback'
      modeNote = 'The model call failed, timed out, or hit a rate limit. A deterministic matcher produced this result instead.'
    }
  } else {
    yield {
      type: EventType.TEXT_MESSAGE_CONTENT,
      messageId,
      delta: ' Matching without the model.',
    }
    extraction = deterministic
    mode = 'fallback'
    await pause(delayMs)
  }

  yield {
    type: EventType.CUSTOM,
    name: A2UI_EVENT_NAME,
    value: buildDataModelUpdate({
      stage: 'extracted',
      mode,
      requirementCount: extraction?.requirements.length ?? 0,
      excludedCount: extraction?.excluded.length ?? 0,
    }),
  }
  yield { type: EventType.STEP_FINISHED, stepName: 'extract-requirements' }

  // Step 4: Check portfolio evidence progressively
  yield { type: EventType.STEP_STARTED, stepName: 'check-evidence' }
  const result = nonJobEarly ?? resultFromExtraction(extraction ?? deterministic, mode, modeNote)

  if (result.outcome === 'matched' && result.requirements.length > 0) {
    const batches = progressiveBatchEnds(result.requirements.length, 5)
    for (const end of batches) {
      const slice = result.requirements.slice(0, end)
      const scoredSlice = slice.filter((item) => !item.conversation && !item.aside)
      yield {
        type: EventType.CUSTOM,
        name: A2UI_EVENT_NAME,
        value: buildProgressiveSurfaceUpdate({
          roleLine: result.roleLine ?? role.line,
          requirements: slice,
        }),
      }
      yield {
        type: EventType.CUSTOM,
        name: A2UI_EVENT_NAME,
        value: buildDataModelUpdate({
          stage: 'checking',
          checked: end,
          total: result.requirements.length,
          shown: scoredSlice.filter((item) => item.status === 'backed').length,
          partial: scoredSlice.filter((item) => item.status === 'partial').length,
          missing: scoredSlice.filter((item) => item.status === 'missing').length,
        }),
      }
      await pause(delayMs)
    }
  }
  yield { type: EventType.STEP_FINISHED, stepName: 'check-evidence' }

  // Step 5: Compose final scored surface
  yield { type: EventType.STEP_STARTED, stepName: 'compose-surface' }
  yield {
    type: EventType.CUSTOM,
    name: 'match-result',
    value: result,
  }
  yield {
    type: EventType.CUSTOM,
    name: A2UI_EVENT_NAME,
    value: {
      version: '1.0',
      updateComponents: {
        surfaceId: MATCH_SURFACE_ID,
        components: buildMatchSurfaceComponents(result),
      },
    },
  }
  yield {
    type: EventType.CUSTOM,
    name: A2UI_EVENT_NAME,
    value: buildDataModelUpdate({
      stage: 'complete',
      percent: result.score?.percent ?? null,
      potential: result.score?.potential ?? null,
      total: result.requirements.length,
    }),
  }
  yield {
    type: EventType.TEXT_MESSAGE_CONTENT,
    messageId,
    delta: ` ${result.message}`,
  }
  yield { type: EventType.TEXT_MESSAGE_END, messageId }
  yield { type: EventType.STEP_FINISHED, stepName: 'compose-surface' }
  yield {
    type: EventType.RUN_FINISHED,
    threadId: options.threadId,
    runId: options.runId,
  }
}

export function encodeMatchStream(events: AsyncGenerator<BaseEvent>, accept?: string | null) {
  const encoder = new EventEncoder({ accept: accept ?? undefined })
  const stream = new ReadableStream({
    async start(controller) {
      const writer = new TextEncoder()
      try {
        for await (const event of events) {
          controller.enqueue(writer.encode(encoder.encodeSSE(event)))
        }
      } catch {
        const encoderSafe = new EventEncoder({ accept: accept ?? undefined })
        controller.enqueue(
          writer.encode(
            encoderSafe.encodeSSE({
              type: EventType.RUN_ERROR,
              message: 'The match could not be finished.',
            }),
          ),
        )
      } finally {
        controller.close()
      }
    },
  })
  return { stream, contentType: encoder.getContentType() }
}
