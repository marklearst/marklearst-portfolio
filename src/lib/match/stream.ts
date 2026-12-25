import { EventType, type BaseEvent } from '@ag-ui/core'
import { EventEncoder } from '@ag-ui/encoder'
import { A2UI_EVENT_NAME } from './config'
import { buildMatchSurface } from './a2ui'
import { createGatewayExtractor } from './ai'
import { requestUsesModel } from './ai-flag'
import { runMatch } from './run'

export async function* matchEvents(options: {
  jobText: string
  useAi: boolean
  threadId: string
  runId: string
}): AsyncGenerator<BaseEvent> {
  yield {
    type: EventType.RUN_STARTED,
    threadId: options.threadId,
    runId: options.runId,
  }
  yield { type: EventType.STEP_STARTED, stepName: 'read-job' }
  yield {
    type: EventType.TEXT_MESSAGE_START,
    messageId: `${options.runId}-progress`,
    role: 'assistant',
  }
  yield {
    type: EventType.TEXT_MESSAGE_CONTENT,
    messageId: `${options.runId}-progress`,
    delta: 'Reading the job description.',
  }

  const useAi = requestUsesModel(options.useAi)
  yield { type: EventType.STEP_FINISHED, stepName: 'read-job' }
  yield { type: EventType.STEP_STARTED, stepName: 'match-evidence' }
  yield {
    type: EventType.TEXT_MESSAGE_CONTENT,
    messageId: `${options.runId}-progress`,
    delta: useAi ? ' Matching requirements to published work.' : ' Matching without the model.',
  }

  const result = await runMatch({
    jobText: options.jobText,
    useAi,
    model: useAi ? createGatewayExtractor() : null,
  })

  yield { type: EventType.STEP_FINISHED, stepName: 'match-evidence' }
  yield { type: EventType.STEP_STARTED, stepName: 'render-result' }

  yield {
    type: EventType.CUSTOM,
    name: 'match-result',
    value: result,
  }

  for (const message of buildMatchSurface(result)) {
    yield {
      type: EventType.CUSTOM,
      name: A2UI_EVENT_NAME,
      value: message,
    }
  }

  yield {
    type: EventType.TEXT_MESSAGE_CONTENT,
    messageId: `${options.runId}-progress`,
    delta: ` ${result.message}`,
  }
  yield { type: EventType.TEXT_MESSAGE_END, messageId: `${options.runId}-progress` }
  yield { type: EventType.STEP_FINISHED, stepName: 'render-result' }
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
