import { MATCH_LIMITS } from './config'

const hits = new Map<string, number[]>()

export function clientKey(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for')
  if (forwarded) return forwarded.split(',')[0]?.trim() || 'unknown'
  return request.headers.get('x-real-ip') || 'unknown'
}

export function takeRateLimit(key: string, now = Date.now()): { ok: boolean; retryAfterSec: number } {
  const windowStart = now - MATCH_LIMITS.rateLimitWindowMs
  const recent = (hits.get(key) ?? []).filter((stamp) => stamp > windowStart)
  if (recent.length >= MATCH_LIMITS.rateLimitMax) {
    hits.set(key, recent)
    const retryAfterSec = Math.max(1, Math.ceil((recent[0]! + MATCH_LIMITS.rateLimitWindowMs - now) / 1000))
    return { ok: false, retryAfterSec }
  }
  recent.push(now)
  hits.set(key, recent)
  return { ok: true, retryAfterSec: 0 }
}

export function resetRateLimitForTests() {
  hits.clear()
}
