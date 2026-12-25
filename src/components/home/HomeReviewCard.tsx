import type { Ref } from 'react'
import { Button } from '@/components/ui/Button'
import {
  REVIEW_CATEGORIES,
  formatAmount,
  formatConfidence,
  needsPerson,
  statusLabel,
  type SampleItem,
  type Suggestion,
} from '@/lib/review-queue'
import {
  canDecideHomeReview,
  homeReviewDecisionLines,
  homeReviewItem,
  homeReviewSuggestion,
  type HomeReviewSession,
} from '@/lib/home-review'
import styles from './HomeReviewCard.module.css'

type HomeReviewCardProps = {
  session: HomeReviewSession
  onAccept?: () => void
  onEdit?: () => void
  onDismiss?: () => void
  onUndo?: () => void
  onSaveEdit?: () => void
  onCancelEdit?: () => void
  onEditCategory?: (value: string) => void
  onEditNote?: (value: string) => void
  onStartAgain?: () => void
  cardRef?: Ref<HTMLDivElement>
  editSelectRef?: Ref<HTMLSelectElement>
  editButtonRef?: Ref<HTMLButtonElement>
  undoRef?: Ref<HTMLButtonElement>
  startAgainRef?: Ref<HTMLButtonElement>
}

function ReceiptHeading({ item }: { item: SampleItem }) {
  return (
    <p className={styles.heading} data-work-swipe-ignore=''>
      <span className={styles.merchant}>{item.merchant}</span>
      <span className={styles.amount}>{formatAmount(item.amount)}</span>
    </p>
  )
}

function SuggestionBody({
  item,
  suggestion,
  streamed,
  session,
}: {
  item: SampleItem
  suggestion: Suggestion
  streamed: string
  session: HomeReviewSession
}) {
  const person = needsPerson(suggestion.confidence) && session.phase !== 'streaming'
  return (
    <>
      <ReceiptHeading item={item} />
      <p className={styles.receipt} data-work-swipe-ignore=''>{item.receiptLine}</p>
      <p className={styles.category} data-work-swipe-ignore=''>
        Suggested category: {suggestion.category}
      </p>
      <p className={styles.confidence} data-work-swipe-ignore=''>
        Confidence {formatConfidence(suggestion.confidence)}
        {person ? '. A person should decide.' : ''}
      </p>
      <p className={styles.stream} aria-live='off' data-work-swipe-ignore=''>
        {streamed || (session.phase === 'streaming' ? 'Reading the sample receipt…' : suggestion.summary)}
      </p>
    </>
  )
}

/** Shared card for the server HTML and the live Home review. */
export default function HomeReviewCard({
  session,
  onAccept,
  onEdit,
  onDismiss,
  onUndo,
  onSaveEdit,
  onCancelEdit,
  onEditCategory,
  onEditNote,
  onStartAgain,
  cardRef,
  editSelectRef,
  editButtonRef,
  undoRef,
  startAgainRef,
}: HomeReviewCardProps) {
  const item = homeReviewItem(session)
  const suggestion = homeReviewSuggestion(session)
  const canDecide = canDecideHomeReview(session)
  const busy = session.phase === 'streaming'

  return (
    <div
      ref={cardRef}
      className={styles.card}
      tabIndex={-1}
      aria-busy={busy}
      data-inspect='AI expense review'
    >
      <p className={styles.sample} data-work-swipe-ignore=''>Sample data. Simulated AI.</p>
      {session.phase === 'done' ? (
        <div className={styles.summary} data-work-swipe-ignore=''>
          <p className={styles.summaryTitle}>What you decided</p>
          <ul className={styles.summaryList}>
            {homeReviewDecisionLines(session).map(({ item: decidedItem, decision }) => (
              <li key={decidedItem.id}>
                <span className={styles.merchant}>{decidedItem.merchant}</span>
                {' · '}
                {decision ? `${statusLabel(decision.kind)} · ${decision.category}` : 'No decision'}
              </li>
            ))}
          </ul>
          <div className={styles.actions}>
            <Button ref={startAgainRef} size='sm' variant='secondary' onClick={onStartAgain}>
              Start again
            </Button>
            <Button ref={undoRef} size='sm' variant='secondary' disabled={session.undoStack.length === 0} onClick={onUndo}>
              Undo
            </Button>
          </div>
        </div>
      ) : item && suggestion ? (
        <>
          <SuggestionBody item={item} suggestion={suggestion} streamed={session.streamed} session={session} />
          {session.editing ? (
            <form
              className={styles.edit}
              data-work-swipe-ignore=''
              onSubmit={(event) => {
                event.preventDefault()
                onSaveEdit?.()
              }}
            >
              <label className={styles.field}>
                <span>Category</span>
                <select
                  ref={editSelectRef}
                  value={session.editCategory}
                  onChange={(event) => onEditCategory?.(event.currentTarget.value)}
                >
                  {REVIEW_CATEGORIES.map((category) => <option key={category}>{category}</option>)}
                </select>
              </label>
              <label className={styles.field}>
                <span>Note</span>
                <textarea
                  value={session.editNote}
                  onChange={(event) => onEditNote?.(event.currentTarget.value)}
                  rows={2}
                />
              </label>
              <div className={styles.actions}>
                <Button size='sm' variant='secondary' type='submit'>Save edit</Button>
                <Button size='sm' variant='secondary' onClick={onCancelEdit}>Cancel</Button>
              </div>
            </form>
          ) : (
            <div className={styles.actions} data-work-swipe-ignore=''>
              <Button size='sm' variant='secondary' disabled={!canDecide} onClick={onAccept}>Accept</Button>
              <Button
                ref={editButtonRef}
                size='sm'
                variant='secondary'
                disabled={!canDecide}
                onClick={onEdit}
              >
                Edit
              </Button>
              <Button size='sm' variant='secondary' disabled={!canDecide} onClick={onDismiss}>Dismiss</Button>
              <Button
                ref={undoRef}
                size='sm'
                variant='secondary'
                disabled={session.undoStack.length === 0}
                onClick={onUndo}
              >
                Undo
              </Button>
            </div>
          )}
        </>
      ) : null}
    </div>
  )
}
