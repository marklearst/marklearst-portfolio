import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'

const root = path.resolve(import.meta.dirname, '../../..')
const trace = fs.readFileSync(path.join(root, 'src/components/inspector/InspectorTrace.tsx'), 'utf8')
const css = fs.readFileSync(path.join(root, 'src/components/inspector/InspectorTrace.module.css'), 'utf8')

test('the trace card header has the close button and no collapse control', () => {
  assert.match(trace, /aria-label='Stop inspecting'/)
  assert.doesNotMatch(trace, /collapseBtn|Minimize trace card|Expand trace card|data-minimized|minimized/)
  assert.doesNotMatch(css, /collapseBtn|data-minimized/)
})

test('the trace card hugs its content instead of stretching to the bottom edge', () => {
  const reader = css.match(/\.reader \{[^}]+\}/)?.[0] ?? ''
  assert.match(reader, /height:\s*auto/)
  assert.match(reader, /inset:\s*auto var\(--space-4\) auto auto/)
  assert.match(reader, /overflow:\s*auto/)
  assert.match(reader, /max-height:/)
  const narrow = css.match(/@media \(max-width: 959px\) \{[\s\S]*?\.reader \{[^}]+\}/)?.[0] ?? ''
  assert.match(narrow, /inset:\s*auto var\(--space-3\) calc\(/)
  assert.doesNotMatch(narrow, /max-height:\s*24dvh/)
})
