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
  HOME_REVIEW_IDS,
  canDecideHomeReview,
  homeReviewDecisionLines,
  homeReviewItem,
  homeReviewSuggestion,
  receiptLines,
  suggestionRevealed,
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
  receiptRef?: Ref<HTMLElement>
  editSelectRef?: Ref<HTMLSelectElement>
  editButtonRef?: Ref<HTMLButtonElement>
  undoRef?: Ref<HTMLButtonElement>
  startAgainRef?: Ref<HTMLButtonElement>
  slotRef?: (id: string, node: HTMLLIElement | null) => void
}

function formatReceiptDate(value: string) {
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`))
}

function shortMerchant(merchant: string) {
  return merchant.split(' ')[0] ?? merchant
}

function ReceiptSheet({
  item,
  marked,
  decision,
  receiptRef,
}: {
  item: SampleItem
  marked: boolean
  decision?: string
  receiptRef?: Ref<HTMLElement>
}) {
  const lines = receiptLines(item.receiptLine)
  return (
    <article ref={receiptRef} className={styles.receipt} data-work-swipe-ignore='' data-receipt={item.id}>
      <p className={styles.receiptHead}>
        <span className={styles.receiptMerchant}>{item.merchant}</span>
        <span className={styles.receiptAmount}>{formatAmount(item.amount)}</span>
      </p>
      {decision && <p className={styles.receiptDecision}>{decision}</p>}
      <p className={styles.receiptDate}>{formatReceiptDate(item.submitted)}</p>
      <ul className={styles.receiptLines}>
        {lines.map((line) => (
          <li key={line} className={marked ? styles.receiptLineMarked : styles.receiptLine}>
            <span>{line}</span>
          </li>
        ))}
      </ul>
      {marked && <p className={styles.usedLabel}>Used for this suggestion</p>}
      <p className={styles.receiptTotal}>
        <span>Total</span>
        <span className={styles.figure}>{formatAmount(item.amount)}</span>
      </p>
    </article>
  )
}

function ProgressRow({
  session,
  slotRef,
}: {
  session: HomeReviewSession
  slotRef?: (id: string, node: HTMLLIElement | null) => void
}) {
  const current = homeReviewItem(session)
  return (
    <ol className={styles.progress} aria-label='Sample receipts in this review'>
      {homeReviewDecisionLines(session).map(({ item, decision }) => {
        const state = decision
          ? statusLabel(decision.kind)
          : current?.id === item.id ? 'Now' : 'Waiting'
        return (
          <li
            key={item.id}
            ref={slotRef ? (node) => slotRef(item.id, node) : undefined}
            className={styles.progressItem}
            data-current={current?.id === item.id || undefined}
            data-receipt={item.id}
          >
            <span className={styles.progressMerchant}>{shortMerchant(item.merchant)}</span>
            <span className={styles.progressState}>{state}</span>
          </li>
        )
      })}
    </ol>
  )
}

function SuggestionSide({
  suggestion,
  session,
}: {
  suggestion: Suggestion
  session: HomeReviewSession
}) {
  const revealed = suggestionRevealed(session)
  const person = needsPerson(suggestion.confidence)
  if (!revealed) {
    return <p className={styles.reading} data-work-swipe-ignore=''>Reading the sample receipt…</p>
  }
  return (
    <>
      <div className={styles.verdict} data-work-swipe-ignore=''>
        <p className={styles.category}>{suggestion.category}</p>
        <p className={styles.confidence}>
          {person ? 'Low confidence' : 'Confidence'} {formatConfidence(suggestion.confidence)}
        </p>
      </div>
      <p
        className={styles.needsPerson}
        data-work-swipe-ignore=''
        data-empty={person ? undefined : ''}
        aria-hidden={person ? undefined : true}
      >
        {person ? 'A person should decide' : '\u00a0'}
      </p>
      <p className={styles.reason} aria-live='off' data-work-swipe-ignore=''>
        {session.phase === 'streaming' ? session.streamed : suggestion.summary}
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
  receiptRef,
  editSelectRef,
  editButtonRef,
  undoRef,
  startAgainRef,
  slotRef,
}: HomeReviewCardProps) {
  const item = homeReviewItem(session)
  const suggestion = homeReviewSuggestion(session)
  const canDecide = canDecideHomeReview(session)
  const busy = session.phase === 'reading' || session.phase === 'streaming'
  const canUndo = session.undoStack.length > 0
  const marked = Boolean(suggestion && suggestionRevealed(session))

  return (
    <div
      ref={cardRef}
      className={styles.card}
      tabIndex={-1}
      aria-busy={busy}
      data-inspect='AI expense review'
    >
      <div className={styles.header}>
        <p className={styles.sample} data-work-swipe-ignore=''>Sample data. Simulated AI.</p>
        {session.phase !== 'done' && (
          <p className={styles.counter} data-review-counter='' data-work-swipe-ignore=''>
            {session.index + 1} of {HOME_REVIEW_IDS.length}
          </p>
        )}
        <span className={styles.undoSlot}>
          {canUndo && (
            <Button ref={undoRef} size='sm' variant='ghost' onClick={onUndo}>Undo</Button>
          )}
        </span>
      </div>
      {session.phase === 'done' ? (
        <div className={styles.finished} data-work-swipe-ignore=''>
          <ul className={styles.finishedList} aria-label='What you decided'>
            {homeReviewDecisionLines(session).map(({ item: decidedItem, decision }) => (
              <li key={decidedItem.id} className={styles.finishedItem} data-receipt={decidedItem.id}>
                <ReceiptSheet
                  item={decidedItem}
                  marked={false}
                  decision={decision ? `${statusLabel(decision.kind)} · ${decision.category}` : 'No decision'}
                />
              </li>
            ))}
          </ul>
          <div className={styles.finishedActions}>
            <Button ref={startAgainRef} size='sm' variant='secondary' onClick={onStartAgain}>
              Start again
            </Button>
          </div>
        </div>
      ) : item && suggestion ? (
        <>
          <div className={styles.stage}>
            <ReceiptSheet item={item} marked={marked} receiptRef={receiptRef} />
            <div className={styles.suggestion}>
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
                      rows={1}
                    />
                  </label>
                  <div className={styles.editActions}>
                    <Button size='sm' variant='secondary' type='submit'>Save edit</Button>
                    <Button size='sm' variant='secondary' onClick={onCancelEdit}>Cancel</Button>
                  </div>
                </form>
              ) : (
                <>
                  <SuggestionSide suggestion={suggestion} session={session} />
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
                  </div>
                </>
              )}
            </div>
          </div>
          <ProgressRow session={session} slotRef={slotRef} />
        </>
      ) : null}
    </div>
  )
}
