#!/usr/bin/env node
// Builds the inspector's source map and Button contract from the real files.
//
//   node scripts/inspector/build.mjs          write the generated files
//   node scripts/inspector/build.mjs --check  fail when a generated file is missing or stale
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import ts from 'typescript'

const ROOT = process.cwd()
const SRC = path.join(ROOT, 'src')
const OUT = {
  modules: 'src/lib/inspector/generated/css-modules.json',
  components: 'src/lib/inspector/generated/components.json',
}

const CLASS = /\.([A-Za-z_][\w-]*)/g
const INDEX_MODULE = /(?<!pages[\\/])index\.module\.(scss|sass|css)$/

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true })
  const files = []
  for (const entry of entries) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) files.push(...await walk(full))
    else files.push(full)
  }
  return files
}

/** Next's production CSS module export name, including the hash of the file path. */
export function productionIdent(relativePath, exportName) {
  const fileNameOrFolder = INDEX_MODULE.test(relativePath) ? '[folder]' : '[name]'
  const hash = createHash('sha1')
    .update(`filePath:${relativePath}#className:${exportName}`)
    .digest('base64')
    .slice(0, 5)
  const interpolated = fileNameOrFolder === '[folder]'
    ? `${path.basename(path.dirname(relativePath))}_${exportName}__${hash}`
    : `${path.basename(relativePath, path.extname(relativePath))}_${exportName}__${hash}`
  return interpolated
    .replace(/\.module_/, '_')
    .replace(/[^a-zA-Z0-9-_]/g, '_')
    .replace(/^(\d|--|-\d)/, '__$1')
}

function classesIn(css) {
  const found = new Map()
  const lines = css.split('\n')
  lines.forEach((line, index) => {
    const trimmed = line.trim()
    if (!trimmed.startsWith('.') || trimmed.startsWith('..')) return
    for (const match of trimmed.matchAll(CLASS)) {
      if (!found.has(match[1])) found.set(match[1], index + 1)
    }
  })
  return found
}

function moduleName(relative) {
  return INDEX_MODULE.test(relative) ? path.basename(path.dirname(relative)) : path.basename(relative, '.module.css')
}

/** Production names read as File_class__hash. Store an ident only when that parse is not unique. */
function parsedProduction(ident) {
  const split = ident.lastIndexOf('__')
  if (split < 1) return null
  const head = ident.slice(0, split)
  const cut = head.lastIndexOf('_')
  if (cut < 1) return null
  return { name: head.slice(0, cut), local: head.slice(cut + 1) }
}

async function cssModules() {
  const files = (await walk(SRC)).filter((file) => file.endsWith('.module.css')).sort()
  const modules = []
  const seen = new Map()
  for (const file of files) {
    const relative = path.relative(ROOT, file).replaceAll('\\', '/')
    const css = await readFile(file, 'utf8')
    const name = moduleName(relative)
    const classes = {}
    const idents = {}
    for (const [local, line] of classesIn(css)) {
      const ident = productionIdent(relative, local)
      const parsed = parsedProduction(ident)
      classes[local] = line
      if (!parsed || parsed.name !== name || parsed.local !== local) idents[local] = ident
      const key = `${name}\0${local}`
      seen.set(key, (seen.get(key) ?? 0) + 1)
      if (seen.has(`ident:${ident}`) && seen.get(`ident:${ident}`) !== relative) {
        throw new Error(`Production class ${ident} maps to both ${seen.get(`ident:${ident}`)} and ${relative}.`)
      }
      seen.set(`ident:${ident}`, relative)
    }
    modules.push({ file: relative, name, classes, idents })
  }
  for (const entry of modules) {
    for (const local of Object.keys(entry.classes)) {
      if ((seen.get(`${entry.name}\0${local}`) ?? 0) > 1) {
        entry.idents[local] = productionIdent(entry.file, local)
      }
    }
    if (!Object.keys(entry.idents).length) delete entry.idents
  }
  return modules
}

function compactModules(modules) {
  const lines = modules.map((entry) => `  ${JSON.stringify(entry.file)}: ${JSON.stringify({ name: entry.name, classes: entry.classes, ...(entry.idents ? { idents: entry.idents } : {}) })}`)
  return `{\n${lines.join(',\n')}\n}\n`
}

function jsDoc(node) {
  const docs = ts.getJSDocCommentsAndTags(node)
  const text = docs.map((doc) => ts.getTextOfJSDocComment(doc.comment) ?? '').join(' ').trim()
  return text || null
}

function typeText(checker, node) {
  return checker.typeToString(checker.getTypeAtLocation(node), node, ts.TypeFormatFlags.NoTruncation)
}

function expandedType(checker, member, source) {
  const type = checker.getTypeAtLocation(member)
  if (type.isUnion()) {
    const parts = type.types.map((part) => part.isStringLiteral() ? `'${part.value}'` : checker.typeToString(part))
    if (parts.every((part) => part.startsWith("'") || part === 'undefined')) {
      return parts.filter((part) => part !== 'undefined').join(' | ')
    }
  }
  return member.type ? member.type.getText(source) : typeText(checker, member)
}

const COMPONENT_SPECS = [
  { name: 'Button', file: 'src/components/ui/Button.tsx', propsName: 'ButtonProps', fnName: 'Button' },
  { name: 'Segmented', file: 'src/components/ui/Segmented.tsx', propsName: 'SegmentedProps', fnName: 'Segmented' },
  { name: 'Slider', file: 'src/components/ui/Slider.tsx', propsName: 'SliderInputProps', fnName: 'Slider' },
  { name: 'ChapterNav', file: 'src/components/navigation/ChapterNav.tsx', propsName: 'ChapterNavProps', fnName: 'ChapterNav' },
]

function componentContracts() {
  const files = COMPONENT_SPECS.map((spec) => path.join(ROOT, spec.file))
  const program = ts.createProgram(files, {
    target: ts.ScriptTarget.ESNext,
    module: ts.ModuleKind.ESNext,
    jsx: ts.JsxEmit.ReactJSX,
    strict: true,
    skipLibCheck: true,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    baseUrl: ROOT,
    paths: { '@/*': ['src/*'] },
  })
  const checker = program.getTypeChecker()
  const contracts = {}

  for (const spec of COMPONENT_SPECS) {
    const full = path.join(ROOT, spec.file)
    const source = program.getSourceFile(full)
    if (!source) throw new Error(`${spec.file} is missing.`)
    let propsInterface
    let fn
    const visit = (node) => {
      if (ts.isInterfaceDeclaration(node) && node.name.text === spec.propsName) propsInterface = node
      if (ts.isFunctionDeclaration(node) && node.name?.text === spec.fnName) fn = node
      ts.forEachChild(node, visit)
    }
    visit(source)
    if (!propsInterface || !fn) {
      throw new Error(`${spec.file} no longer exports ${spec.fnName} and ${spec.propsName}.`)
    }

    const defaults = {}
    const param = fn.parameters[0]
    if (param && ts.isObjectBindingPattern(param.name)) {
      for (const element of param.name.elements) {
        if (ts.isBindingElement(element) && element.initializer && ts.isIdentifier(element.name)) {
          defaults[element.name.text] = element.initializer.getText(source)
        }
      }
    }

    const own = propsInterface.members.filter(ts.isPropertySignature).map((member) => {
      const name = member.name.getText(source)
      return {
        name,
        type: expandedType(checker, member, source),
        optional: Boolean(member.questionToken),
        default: defaults[name] ?? null,
        description: jsDoc(member),
      }
    })

    const start = source.getLineAndCharacterOfPosition(fn.getStart(source)).line + 1
    contracts[spec.name] = {
      file: spec.file,
      line: start,
      description: jsDoc(fn),
      props: own,
    }
  }

  return contracts
}

async function build() {
  const modules = await cssModules()
  const components = componentContracts()
  return {
    [OUT.modules]: compactModules(modules),
    [OUT.components]: `${JSON.stringify(components, null, 2)}\n`,
  }
}

async function main() {
  const args = process.argv.slice(2)
  if (args.some((arg) => arg !== '--check')) throw new Error('Usage: node scripts/inspector/build.mjs [--check]')
  const outputs = await build()
  if (args.includes('--check')) {
    const stale = []
    for (const [file, contents] of Object.entries(outputs)) {
      let existing
      try {
        existing = await readFile(path.join(ROOT, file), 'utf8')
      } catch (error) {
        if (error.code !== 'ENOENT') throw error
      }
      if (existing !== contents) stale.push(file)
    }
    if (stale.length) {
      console.error(`Generated inspector output is missing or stale:\n${stale.map((file) => `- ${file}`).join('\n')}\nRun pnpm inspector:build to update it.`)
      process.exitCode = 1
    } else {
      console.log('Inspector source map and Button contract are current.')
    }
    return
  }
  for (const [file, contents] of Object.entries(outputs)) {
    await mkdir(path.dirname(path.join(ROOT, file)), { recursive: true })
    await writeFile(path.join(ROOT, file), contents)
  }
  console.log('Wrote the inspector source map and Button contract.')
}

const self = fileURLToPath(import.meta.url)
if (process.argv[1] && path.resolve(process.argv[1]) === self) {
  main().catch((error) => {
    console.error(error.message)
    process.exitCode = 2
  })
}
