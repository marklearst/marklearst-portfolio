import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'

// Every address in the sitemap has to render. These checks read the route
// files and the artifact registry, so a page that cannot be reached, an
// artifact that was never registered, or a lookup that throws instead of
// answering 404 fails here before it ships.

const ROOT = process.cwd()
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8')

const STATIC_ROUTES = {
  '/': 'src/app/page.tsx',
  '/about': 'src/app/about/page.tsx',
  '/match': 'src/app/match/page.tsx',
  '/work': 'src/app/work/page.tsx',
  '/system': 'src/app/system/page.tsx',
  '/artifacts': 'src/app/artifacts/page.tsx',
  '/privacy': 'src/app/privacy/page.tsx',
}

function artifactFiles() {
  return fs.readdirSync(path.join(ROOT, 'src/content/artifacts')).filter((name) => name.endsWith('.mdx')).sort()
}

function registeredArtifactFiles() {
  const source = read('src/lib/content/artifacts.ts')
  return [...source.matchAll(/fileName: '([^']+\.mdx)'/g)].map((match) => match[1]).sort()
}

test('every static route in the sitemap has a page file', () => {
  const sitemap = read('src/app/sitemap.ts')
  for (const [route, file] of Object.entries(STATIC_ROUTES)) {
    const listed = route === '/' ? 'url: BASE_URL,' : `\${BASE_URL}${route}\``
    assert.ok(sitemap.includes(listed), `sitemap lists ${route}`)
    assert.ok(fs.existsSync(path.join(ROOT, file)), `${file} exists for ${route}`)
  }
})

test('every case study route in the sitemap has a page file', () => {
  const projects = read('src/data/projects.ts')
  const routes = [...projects.matchAll(/route: '(\/work\/[^']+)'/g)].map((match) => match[1])
  assert.ok(routes.length > 0, 'projects declare routes')
  for (const route of routes) {
    assert.ok(fs.existsSync(path.join(ROOT, 'src/app', route, 'page.tsx')), `${route} has a page`)
  }
})

test('every artifact file is registered, and every registered artifact has a file', () => {
  assert.deepEqual(registeredArtifactFiles(), artifactFiles())
  const registry = read('src/lib/content/artifacts.ts')
  for (const file of artifactFiles()) {
    const slug = file.replace(/\.mdx$/, '')
    const frontmatter = read(`src/content/artifacts/${file}`).match(/^slug:\s*['"]?([^'"\n]+)['"]?\s*$/m)
    assert.ok(frontmatter, `${file} declares a slug`)
    assert.match(frontmatter[1].trim(), /^[a-z0-9]+(?:-[a-z0-9]+)*$/, `${file} slug is a clean URL segment`)
    assert.ok(registry.includes(`@/content/artifacts/${slug}.mdx`), `${file} is imported statically`)
  }
})

test('an unknown artifact slug answers not found instead of throwing', () => {
  const page = read('src/app/artifacts/[slug]/page.tsx')
  assert.doesNotMatch(page, /getArtifactBySlug\(/, 'the page looks the slug up without the function that throws')
  const lookups = page.match(/if \(!artifact\) notFound\(\)/g) ?? []
  assert.ok(lookups.length >= 2, 'metadata and the page both call notFound() for an unknown slug')
})

test('artifact components used in MDX are registered for rendering', () => {
  const components = read('src/components/mdx/ArtifactMdxComponents.tsx')
  const used = new Set()
  for (const file of artifactFiles()) {
    // Code samples can hold JSX of their own, so only prose outside fences counts.
    const prose = read(`src/content/artifacts/${file}`).replace(/```[\s\S]*?```/g, '')
    for (const match of prose.matchAll(/<([A-Z][A-Za-z0-9]*)\b/g)) used.add(match[1])
  }
  assert.ok(used.size > 0)
  for (const name of used) {
    assert.match(components, new RegExp(`\\b${name}\\b`), `<${name}> is in artifactMdxComponents`)
  }
})

test('no server module resolves a package from disk, which crashed artifact pages on request', () => {
  const offenders = []
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) walk(full)
      else if (/\.(ts|tsx|mts|mjs|js)$/.test(entry.name) && !entry.name.endsWith('.test.mjs')) {
        const text = fs.readFileSync(full, 'utf8')
        if (/createRequire\s*\(/.test(text) || /require\.resolve\(\s*['"][^'"]*package\.json/.test(text)) {
          offenders.push(path.relative(ROOT, full))
        }
      }
    }
  }
  walk(path.join(ROOT, 'src'))
  assert.deepEqual(offenders, [])
})
