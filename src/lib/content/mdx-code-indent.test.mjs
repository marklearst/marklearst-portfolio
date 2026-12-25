import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import remarkGfm from 'remark-gfm'
import remarkMdx from 'remark-mdx'
import remarkParse from 'remark-parse'
import { unified } from 'unified'
import remarkRestoreMdxTemplateIndent from './remark-restore-mdx-template-indent.mjs'

const CONTENT_ROOTS = [
  new URL('../../content/case-studies/', import.meta.url),
  new URL('../../content/artifacts/', import.meta.url),
]

const parser = unified().use(remarkParse).use(remarkGfm).use(remarkMdx)
const restored = unified().use(remarkParse).use(remarkGfm).use(remarkMdx).use(remarkRestoreMdxTemplateIndent)

function contentFiles() {
  return CONTENT_ROOTS.flatMap((root) =>
    fs.readdirSync(root).filter((file) => file.endsWith('.mdx')).map((file) => new URL(file, root)),
  )
}

function walk(node, visit) {
  visit(node)
  if (node.value && typeof node.value === 'object') walk(node.value, visit)
  if (Array.isArray(node.attributes)) node.attributes.forEach((child) => walk(child, visit))
  if (Array.isArray(node.children)) node.children.forEach((child) => walk(child, visit))
}

function templateCodeSamples(tree) {
  const samples = []
  walk(tree, (node) => {
    if (node.type !== 'mdxJsxAttribute' || node.name !== 'code') return
    const expression = node.value?.data?.estree?.body?.[0]?.expression
    if (expression?.type !== 'TemplateLiteral' || expression.expressions.length > 0) return
    samples.push({
      start: expression.start,
      end: expression.end,
      cooked: expression.quasis[0].value.cooked,
    })
  })
  return samples
}

function fencedCodeSamples(tree) {
  const samples = []
  walk(tree, (node) => {
    if (node.type === 'code') samples.push(node.value)
  })
  return samples
}

function authoredTemplate(source, start, end) {
  return new Function(`return ${source.slice(start, end)}`)()
}

test('MDX strips one indent level from template code samples before the restore plugin runs', () => {
  const source = fs.readFileSync(new URL('../../content/case-studies/skydio.mdx', import.meta.url), 'utf8')
  const stripped = templateCodeSamples(parser.parse(source))
  assert.ok(stripped.length > 0)
  const sample = stripped[0]
  const authored = authoredTemplate(source, sample.start, sample.end)
  assert.notEqual(sample.cooked, authored)
  assert.match(authored, /\n {2}'waypoint-mission'/)
  assert.match(sample.cooked, /\n'waypoint-mission'/)
})

test('every authored multiline code sample keeps its indentation after MDX parsing', () => {
  let templates = 0
  let fences = 0

  for (const file of contentFiles()) {
    const source = fs.readFileSync(file, 'utf8')
    const tree = restored.runSync(restored.parse(source), source)
    const relative = path.relative(process.cwd(), file.pathname)

    for (const sample of templateCodeSamples(tree)) {
      templates++
      assert.equal(
        sample.cooked,
        authoredTemplate(source, sample.start, sample.end),
        `${relative} lost indentation in a template code sample`,
      )
    }

    const authoredFences = [...source.matchAll(/^```[^\n]*\n([\s\S]*?)^```/gm)].map((match) => match[1].replace(/\n$/, ''))
    const parsedFences = fencedCodeSamples(tree)
    assert.equal(parsedFences.length, authoredFences.length, `${relative} fence count`)
    parsedFences.forEach((value, index) => {
      fences++
      assert.equal(value, authoredFences[index], `${relative} lost indentation in a fenced code sample`)
    })

    assert.equal(
      templateCodeSamples(tree).length,
      templateCodeSamples(parser.parse(source)).length,
      `${relative} template code sample count`,
    )
  }

  assert.ok(templates > 0, 'expected template code samples in the content files')
  assert.ok(fences > 0, 'expected fenced code samples in the content files')
})

test('escaped backticks, escaped interpolations, and nested templates keep their source text', () => {
  const source = [
    '<Sample code={`outer',
    '  \\`quoted\\`',
    '  \\${notAnInterpolation}',
    '  ${`inner',
    '    nested`}',
    '`} />',
  ].join('\n')
  const tree = restored.runSync(restored.parse(source), source)
  const expression = tree.children[0].attributes[0].value.data.estree.body[0].expression
  assert.equal(expression.quasis[0].value.cooked, 'outer\n  `quoted`\n  ${notAnInterpolation}\n  ')
  assert.equal(expression.expressions[0].quasis[0].value.cooked, 'inner\n    nested')
})
