// MDX eats one indent level inside multiline `{...}` expressions, including
// template literals in JSX attributes. Reparse each template from the original
// source and copy Acorn's raw and cooked values back onto the estree node.

import { parseExpressionAt } from 'acorn'

const isEstreeHolder = (node) =>
  node && (node.type === 'mdxJsxAttributeValueExpression'
    || node.type === 'mdxFlowExpression'
    || node.type === 'mdxTextExpression'
    || node.type === 'mdxjsEsm')

function restoreTemplate(node, source) {
  if (typeof node.start !== 'number') return
  const parsed = parseExpressionAt(source, node.start, { ecmaVersion: 'latest' })
  if (parsed.type !== 'TemplateLiteral' || parsed.quasis.length !== node.quasis.length) {
    throw new Error('Could not restore a template literal from the MDX source.')
  }
  node.quasis.forEach((quasi, index) => {
    quasi.value.raw = parsed.quasis[index].value.raw
    quasi.value.cooked = parsed.quasis[index].value.cooked
  })
}

function walkEstree(node, source) {
  if (!node || typeof node !== 'object') return
  if (node.type === 'TemplateLiteral') restoreTemplate(node, source)
  for (const value of Object.values(node)) {
    if (Array.isArray(value)) value.forEach((child) => walkEstree(child, source))
    else if (value && typeof value === 'object' && value.type) walkEstree(value, source)
  }
}

function walkMdast(node, source) {
  if (!node || typeof node !== 'object') return
  if (isEstreeHolder(node) && node.data?.estree) walkEstree(node.data.estree, source)
  if (node.type === 'mdxJsxAttribute' && node.value && typeof node.value === 'object') {
    walkMdast(node.value, source)
  }
  if (Array.isArray(node.attributes)) node.attributes.forEach((child) => walkMdast(child, source))
  if (Array.isArray(node.children)) node.children.forEach((child) => walkMdast(child, source))
}

export default function remarkRestoreMdxTemplateIndent() {
  return (tree, file) => {
    walkMdast(tree, String(file.value ?? file))
  }
}
