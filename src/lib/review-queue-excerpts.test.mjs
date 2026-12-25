import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { excerptRegion, REVIEW_QUEUE_EXCERPTS } from './review-queue-excerpts.ts'

const ROOT = process.cwd()
const DEMO = fs.readFileSync(path.join(ROOT, 'src/components/artifacts/review-queue/ReviewQueueDemo.tsx'), 'utf8')
const LIB = fs.readFileSync(path.join(ROOT, 'src/lib/review-queue.ts'), 'utf8')
const ARTICLE = fs.readFileSync(path.join(ROOT, 'src/content/artifacts/ai-review-queue.mdx'), 'utf8')
const SOURCES = `${DEMO}\n${LIB}`

function normalize(code) {
  return code.replace(/\r\n/g, '\n').split('\n').map((line) => line.trimEnd()).join('\n').trim()
}

function compact(code) {
  return normalize(code).replace(/\s+/g, ' ')
}

function articleExcerpts(mdx) {
  const excerpts = []
  const pattern = /<CodeExcerpt[\s\S]*?code=\{`([\s\S]*?)`\}/g
  for (const match of mdx.matchAll(pattern)) {
    excerpts.push(match[1].replace(/\\`/g, '`').replace(/\\\$/g, '$'))
  }
  return excerpts
}

test('every shown review-queue excerpt is still in the source', () => {
  const shown = articleExcerpts(ARTICLE)
  for (const name of REVIEW_QUEUE_EXCERPTS) {
    if (DEMO.includes(`excerpt:${name}-start`) || LIB.includes(`excerpt:${name}-start`)) {
      shown.push(excerptRegion(DEMO.includes(`excerpt:${name}-start`) ? DEMO : LIB, name))
    }
  }
  assert.ok(shown.length > 0, 'the article or the demo should show at least one excerpt')
  const haystack = compact(SOURCES)
  for (const excerpt of shown) {
    const needle = compact(excerpt)
    assert.ok(needle.length > 0, 'an excerpt was empty')
    assert.ok(
      haystack.includes(needle),
      `shown excerpt is no longer in ReviewQueueDemo.tsx or review-queue.ts:\n${excerpt}`,
    )
  }
})

test('the streaming excerpt uses streamSuggestionChunks, matching the running demo', () => {
  assert.match(DEMO, /streamSuggestionChunks\(/)
  const shown = articleExcerpts(ARTICLE).join('\n')
  const generated = DEMO.includes('excerpt:chunk-start') ? excerptRegion(DEMO, 'chunk') : ''
  const text = `${shown}\n${generated}`
  assert.match(text, /streamSuggestionChunks/)
  assert.doesNotMatch(text, /for \(const chunk of chunks\)/)
})
