import { readFileSync } from 'node:fs'
import path from 'node:path'
import { excerptRegion, REVIEW_QUEUE_EXCERPTS, type ReviewQueueExcerpt } from '@/lib/review-queue-excerpts'
import ReviewQueueDemo from './ReviewQueueDemo'

function readSource(relativePath: string) {
  return readFileSync(path.join(process.cwd(), relativePath), 'utf8')
}

export default function ReviewQueue() {
  const demo = readSource('src/components/artifacts/review-queue/ReviewQueueDemo.tsx')
  const lib = readSource('src/lib/review-queue.ts')
  const excerpts = Object.fromEntries(
    REVIEW_QUEUE_EXCERPTS.map((name) => [
      name,
      excerptRegion(demo.includes(`excerpt:${name}-start`) ? demo : lib, name),
    ]),
  ) as Record<ReviewQueueExcerpt, string>

  return <ReviewQueueDemo excerpts={excerpts} />
}
