'use client'

import { createContext, use, type ReactNode } from 'react'
import {
  DEFAULT_REVIEW_QUEUE_SETTINGS,
  type ReviewQueueSettings,
} from '@/lib/review-queue-demo'

const ReviewQueueBootContext = createContext<ReviewQueueSettings>(DEFAULT_REVIEW_QUEUE_SETTINGS)

export function ReviewQueueBoot({
  initial,
  children,
}: {
  initial: ReviewQueueSettings
  children: ReactNode
}) {
  return (
    <ReviewQueueBootContext value={initial}>
      {children}
    </ReviewQueueBootContext>
  )
}

export function useReviewQueueBoot(): ReviewQueueSettings {
  return use(ReviewQueueBootContext)
}
