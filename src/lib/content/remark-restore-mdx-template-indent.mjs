// MDX eats one indent level inside multiline `{...}` expressions, including
// template literals in JSX attributes. Code samples then render and copy with
// the wrong leading spaces. Restore every template literal from the original
// source so authored indentation survives.

const isEstreeHolder = (node) =>
  node && (node.type === 'mdxJsxAttributeValueExpression'
    || node.type === 'mdxFlowExpression'
    || node.type === 'mdxTextExpression'
    || node.type === 'mdxjsEsm')

function cookedFromRaw(raw) {
  let cooked = ''
  for (let i = 0; i < raw.length; i++) {
    const char = raw[i]
    if (char !== '\\') {
      cooked += char
      continue
    }
    const next = raw[++i]
    if (next === undefined) {
      cooked += '\\'
      break
    }
    if (next === '\n') continue
    if (next === '\r') {
      if (raw[i + 1] === '\n') i++
      continue
    }
    const simple = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', v: '\v', 0: '\0' }
    if (next in simple) {
      cooked += simple[next]
      continue
    }
    if (next === 'x' && /^[0-9A-Fa-f]{2}$/.test(raw.slice(i + 1, i + 3))) {
      cooked += String.fromCharCode(parseInt(raw.slice(i + 1, i + 3), 16))
      i += 2
      continue
    }
    if (next === 'u') {
      if (raw[i + 1] === '{') {
        const close = raw.indexOf('}', i + 2)
        if (close !== -1) {
          cooked += String.fromCodePoint(parseInt(raw.slice(i + 2, close), 16))
          i = close
          continue
        }
      } else if (/^[0-9A-Fa-f]{4}$/.test(raw.slice(i + 1, i + 5))) {
        cooked += String.fromCharCode(parseInt(raw.slice(i + 1, i + 5), 16))
        i += 4
        continue
      }
    }
    cooked += next
  }
  return cooked
}

function skipQuoted(source, start, quote) {
  let i = start + 1
  while (i < source.length) {
    if (source[i] === '\\') {
      i += 2
      continue
    }
    if (source[i] === quote) return i + 1
    i++
  }
  return source.length
}

function skipTemplate(source, start) {
  let i = start + 1
  while (i < source.length) {
    if (source[i] === '\\') {
      i += 2
      continue
    }
    if (source[i] === '`') return i + 1
    if (source[i] === '$' && source[i + 1] === '{') {
      i = skipExpression(source, i + 2)
      continue
    }
    i++
  }
  return source.length
}

function skipExpression(source, start) {
  let i = start
  let depth = 1
  while (i < source.length && depth > 0) {
    const char = source[i]
    if (char === '\\') {
      i += 2
      continue
    }
    if (char === '"' || char === "'") {
      i = skipQuoted(source, i, char)
      continue
    }
    if (char === '`') {
      i = skipTemplate(source, i)
      continue
    }
    if (char === '{') depth++
    else if (char === '}') depth--
    i++
  }
  return i
}

function readTemplateQuasis(source, start, end) {
  if (source[start] !== '`' || source[end - 1] !== '`') return null
  const quasis = []
  let i = start + 1
  let raw = ''
  while (i < end - 1) {
    if (source[i] === '\\') {
      raw += source[i] + (source[i + 1] ?? '')
      i += 2
      continue
    }
    if (source[i] === '$' && source[i + 1] === '{') {
      quasis.push(raw)
      raw = ''
      i = skipExpression(source, i + 2)
      continue
    }
    raw += source[i]
    i++
  }
  quasis.push(raw)
  return quasis
}

function restoreTemplate(node, source) {
  if (typeof node.start !== 'number' || typeof node.end !== 'number') return
  const quasis = readTemplateQuasis(source, node.start, node.end)
  if (!quasis || quasis.length !== node.quasis.length) return
  node.quasis.forEach((quasi, index) => {
    const raw = quasis[index]
    quasi.value.raw = raw
    quasi.value.cooked = cookedFromRaw(raw)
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
