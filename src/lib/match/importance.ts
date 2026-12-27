import { buildMatchSurface } from './a2ui'
import { scoreRequirements } from './score'
import type { Importance, MatchResult } from './types'

export interface ImportanceEdit {
  result: MatchResult
  surface: unknown[]
  status: string
  /** Queue generation the edit belongs to. Older generations were replaced by a new run or a reset. */
  generation: number
}

/**
 * Returns the result with one requirement's importance changed and its score recomputed.
 * The same requirement text can appear once, so only rows with that text change.
 */
export function applyImportance(result: MatchResult, text: string, importance: Importance): MatchResult {
  const requirements = result.requirements.map((row) => (row.text === text ? { ...row, importance } : row))
  const score = scoreRequirements(requirements, { family: result.roleFamily })
  return { ...result, requirements, score }
}

/**
 * Tracks the latest importance edits while their results-surface updates are still
 * pending in a transition. Each edit builds on the previous queued edit instead of
 * the last committed result, so quick edits to different requirements all survive.
 * Replacing the result (a new run or Reset importance) starts a new
 * generation, and edits queued before it are dropped instead of landing afterwards.
 * A failed run clears the result when it starts, so its queue is already empty.
 */
export function createImportanceQueue() {
  let queued: MatchResult | null = null
  let generation = 0

  return {
    /** Adopt a result set outside the queue and invalidate edits still pending from before. */
    replace(next: MatchResult | null) {
      queued = next
      generation += 1
    },
    /** Apply an edit on top of the latest queued result, falling back to the committed one. */
    edit(committed: MatchResult, text: string, importance: Importance): ImportanceEdit {
      const next = applyImportance(queued ?? committed, text, importance)
      queued = next
      return {
        result: next,
        surface: buildMatchSurface(next),
        status: `Updated ${text} to ${importance}. Main result ${next.score?.percent ?? 0}%.`,
        generation,
      }
    },
    /** True while an edit still belongs to the current result. */
    isCurrent(editGeneration: number) {
      return editGeneration === generation
    },
    get generation() {
      return generation
    },
  }
}

export type ImportanceQueue = ReturnType<typeof createImportanceQueue>
