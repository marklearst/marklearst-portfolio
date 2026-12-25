import { pathToFileURL } from 'node:url'
import path from 'node:path'

export async function load(url, context, nextLoad) {
  if (url.endsWith('.json')) return nextLoad(url, { ...context, importAttributes: { type: 'json' } })
  return nextLoad(url, context)
}

export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('@/')) {
    const mapped = pathToFileURL(path.join(process.cwd(), 'src', specifier.slice(2))).href
    try {
      return await nextResolve(mapped, context)
    } catch (error) {
      if (!/\.[a-z0-9]+$/i.test(specifier)) return nextResolve(`${mapped}.ts`, context)
      throw error
    }
  }
  try {
    return await nextResolve(specifier, context)
  } catch (error) {
    if (
      (specifier.startsWith('./') || specifier.startsWith('../')) &&
      !/\.[a-z0-9]+$/i.test(specifier)
    ) {
      return nextResolve(`${specifier}.ts`, context)
    }
    throw error
  }
}
