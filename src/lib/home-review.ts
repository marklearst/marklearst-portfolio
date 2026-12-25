/** Compact three-receipt review for Home. Same sample rows and decisions as the full queue. */

import {
  SAMPLE_ITEMS,
  applyDecision,
  decisionFromSuggestion,
  emptySnapshot,
  formatConfidence,
  needsPerson,
  suggestionFor,
  type Decision,
  type QueueSnapshot,
  type SampleItem,
  type Suggestion,
} from './review-queue'

// One high-confidence office receipt, one low-confidence print job, one shipping receipt.
export const HOME_REVIEW_IDS = ['exp-104', 'exp-107', 'exp-110'] as const

export type HomeReviewPhase = 'reading' | 'streaming' | 'ready' | 'needs-person' | 'done'

export type HomeReviewUndo = {
  index: number
  snapshot: QueueSnapshot
  phase: HomeReviewPhase
  streamed: string
}

export type HomeReviewSession = {
  index: number
  phase: HomeReviewPhase
  streamed: string
  snapshot: QueueSnapshot
  undoStack: HomeReviewUndo[]
  editing: boolean
  editCategory: string
  editNote: string
}

export function homeReviewItems(): SampleItem[] {
  return HOME_REVIEW_IDS.map((id) => {
    const item = SAMPLE_ITEMS.find((entry) => entry.id === id)
    if (!item) throw new Error(`Missing sample receipt ${id}`)
    return item
  })
}

function itemAt(index: number): SampleItem {
  const item = homeReviewItems()[index]
  if (!item) throw new Error(`No home review receipt at ${index}`)
  return item
}

function suggestionAt(index: number): Suggestion {
  return suggestionFor(itemAt(index), 'mixed')
}

function readyPhase(suggestion: Suggestion): HomeReviewPhase {
  return needsPerson(suggestion.confidence) ? 'needs-person' : 'ready'
}

function readyAnnouncement(item: SampleItem, suggestion: Suggestion): string {
  return needsPerson(suggestion.confidence)
    ? `Suggestion ready for ${item.merchant}. Confidence ${formatConfidence(suggestion.confidence)}. A person should decide.`
    : `Suggestion ready for ${item.merchant}. ${suggestion.category}, confidence ${formatConfidence(suggestion.confidence)}.`
}

/** Split a sample receipt line at its semicolon. Do not invent prices. */
export function receiptLines(line: string): string[] {
  return line.split(';').map((part) => part.trim()).filter(Boolean)
}

export function suggestionRevealed(session: HomeReviewSession): boolean {
  return session.phase === 'streaming' || session.phase === 'ready' || session.phase === 'needs-person'
}

/** First receipt is already complete, so the panel can be read before any stream. */
export function createHomeReviewSession(): HomeReviewSession {
  const suggestion = suggestionAt(0)
  return {
    index: 0,
    phase: readyPhase(suggestion),
    streamed: suggestion.summary,
    snapshot: emptySnapshot(),
    undoStack: [],
    editing: false,
    editCategory: '',
    editNote: '',
  }
}

export function homeReviewItem(session: HomeReviewSession): SampleItem | null {
  if (session.phase === 'done') return null
  return itemAt(session.index)
}

export function homeReviewSuggestion(session: HomeReviewSession): Suggestion | null {
  if (session.phase === 'done') return null
  return suggestionAt(session.index)
}

export function canDecideHomeReview(session: HomeReviewSession): boolean {
  return (session.phase === 'ready' || session.phase === 'needs-person') && !session.editing
}

export function decideHomeReview(
  session: HomeReviewSession,
  kind: Decision['kind'],
  edited?: { category: string; note: string },
): { session: HomeReviewSession; announcement: string } {
  const item = homeReviewItem(session)
  const suggestion = homeReviewSuggestion(session)
  const open = session.phase === 'ready' || session.phase === 'needs-person'
  if (!item || !suggestion || !open) return { session, announcement: '' }
  if (kind === 'edited' ? !session.editing : session.editing) {
    return { session, announcement: '' }
  }
  const decision = decisionFromSuggestion(suggestion, kind, edited)
  const snapshot = applyDecision(session.snapshot, decision)
  const undoStack = [...session.undoStack, {
    index: session.index,
    snapshot: session.snapshot,
    phase: session.phase,
    streamed: session.streamed,
  }]
  const announcement =
    kind === 'accepted' ? `Accepted ${decision.category} for ${item.merchant}.`
      : kind === 'edited' ? `Saved an edited category for ${item.merchant}.`
        : `Dismissed the suggestion for ${item.merchant}.`

  const nextIndex = session.index + 1
  if (nextIndex >= HOME_REVIEW_IDS.length) {
    return {
      session: {
        ...session,
        snapshot,
        undoStack,
        phase: 'done',
        streamed: '',
        editing: false,
      },
      announcement,
    }
  }

  // The next suggestion streams only because the visitor just decided.
  return {
    session: {
      ...session,
      index: nextIndex,
      snapshot,
      undoStack,
      phase: 'reading',
      streamed: '',
      editing: false,
      editCategory: '',
      editNote: '',
    },
    announcement,
  }
}

/** The category and mark arrive, then the reason can stream. */
export function beginHomeReviewReason(session: HomeReviewSession): HomeReviewSession {
  if (session.phase !== 'reading') return session
  return { ...session, phase: 'streaming', streamed: '' }
}

export function undoHomeReview(
  session: HomeReviewSession,
): { session: HomeReviewSession; announcement: string } {
  const previous = session.undoStack.at(-1)
  if (!previous) return { session, announcement: '' }
  const suggestion = suggestionAt(previous.index)
  const restoreStreaming = previous.phase === 'streaming' || previous.phase === 'reading'
  return {
    session: {
      ...session,
      index: previous.index,
      snapshot: previous.snapshot,
      phase: restoreStreaming ? readyPhase(suggestion) : previous.phase,
      streamed: restoreStreaming ? suggestion.summary : previous.streamed,
      undoStack: session.undoStack.slice(0, -1),
      editing: false,
    },
    announcement: 'Undid the last decision.',
  }
}

export function restartHomeReview(): HomeReviewSession {
  return createHomeReviewSession()
}

export function beginHomeReviewEdit(session: HomeReviewSession): HomeReviewSession {
  const suggestion = homeReviewSuggestion(session)
  if (!suggestion || !canDecideHomeReview(session)) return session
  const decision = session.snapshot.decisions[suggestion.itemId]
  return {
    ...session,
    editing: true,
    editCategory: decision?.category ?? suggestion.category,
    editNote: decision?.note || suggestion.summary,
  }
}

export function cancelHomeReviewEdit(session: HomeReviewSession): HomeReviewSession {
  return { ...session, editing: false }
}

export function setHomeReviewEdit(
  session: HomeReviewSession,
  edit: { category?: string; note?: string },
): HomeReviewSession {
  return {
    ...session,
    editCategory: edit.category ?? session.editCategory,
    editNote: edit.note ?? session.editNote,
  }
}

export function applyHomeReviewChunk(session: HomeReviewSession, chunk: string): HomeReviewSession {
  if (session.phase !== 'streaming') return session
  return { ...session, streamed: chunk }
}

export function completeHomeReviewStream(
  session: HomeReviewSession,
): { session: HomeReviewSession; announcement: string } {
  const item = homeReviewItem(session)
  const suggestion = homeReviewSuggestion(session)
  if (!item || !suggestion || session.phase !== 'streaming') {
    return { session, announcement: '' }
  }
  return {
    session: {
      ...session,
      phase: readyPhase(suggestion),
      streamed: suggestion.summary,
    },
    announcement: readyAnnouncement(item, suggestion),
  }
}

/** Leaving the tab stops a stream and shows the full suggestion, without starting another. */
export function settleHomeReviewStream(session: HomeReviewSession): HomeReviewSession {
  if (session.phase !== 'streaming' && session.phase !== 'reading') return session
  const suggestion = homeReviewSuggestion(session)
  if (!suggestion) return session
  return {
    ...session,
    phase: readyPhase(suggestion),
    streamed: suggestion.summary,
  }
}

export function homeReviewDecisionLines(session: HomeReviewSession): Array<{
  item: SampleItem
  decision: Decision | undefined
}> {
  return homeReviewItems().map((item) => ({
    item,
    decision: session.snapshot.decisions[item.id],
  }))
}
