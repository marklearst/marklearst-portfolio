import { matchAiEnabled, requestUsesModel } from '@/lib/match/ai-flag'
import { MATCH_LIMITS } from '@/lib/match/config'
import { clientKey, takeRateLimit } from '@/lib/match/rate-limit'
import { encodeMatchStream, matchEvents } from '@/lib/match/stream'
import { clipJobText, jobTextIssue } from '@/lib/match/text'

export const runtime = 'nodejs'
// raw: Next.js reads this route limit as a literal number of seconds.
export const maxDuration = 30

export async function GET() {
  return Response.json({
    aiAvailable: matchAiEnabled(),
    model: matchAiEnabled() ? 'configured' : null,
    maxChars: MATCH_LIMITS.maxChars,
  })
}

export async function POST(request: Request) {
  const limit = takeRateLimit(clientKey(request))
  if (!limit.ok) {
    return Response.json(
      { error: 'Too many matches from this network. Wait a few minutes and try again.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } },
    )
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: 'Send a job description as JSON.' }, { status: 400 })
  }

  const record = body && typeof body === 'object' ? (body as Record<string, unknown>) : {}
  const jobText = typeof record.jobText === 'string' ? clipJobText(record.jobText) : ''
  const useAi = requestUsesModel(record.useAi)
  const issue = jobTextIssue(jobText)
  if (issue === 'empty') {
    return Response.json({ error: 'Paste a job description first.' }, { status: 400 })
  }
  if (issue === 'too-large') {
    return Response.json({ error: 'That job description is too long.' }, { status: 413 })
  }

  const threadId = 'match'
  const runId = `run-${Date.now().toString(36)}`
  const { stream, contentType } = encodeMatchStream(
    matchEvents({ jobText, useAi, threadId, runId, stepDelayMs: 55 }),
    request.headers.get('accept'),
  )

  return new Response(stream, {
    headers: {
      'Content-Type': contentType,
      'Cache-Control': 'no-store',
    },
  })
}
