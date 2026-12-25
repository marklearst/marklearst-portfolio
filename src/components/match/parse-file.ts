import { MATCH_LIMITS } from '@/lib/match/config'

const TEXT_TYPES = new Set(['text/plain', 'text/markdown', ''])

export async function readJobFile(file: File): Promise<string> {
  if (file.size > MATCH_LIMITS.maxFileBytes) {
    throw new Error('That file is larger than 2 MB.')
  }

  const name = file.name.toLowerCase()
  if (name.endsWith('.txt') || name.endsWith('.md') || TEXT_TYPES.has(file.type)) {
    return file.text()
  }

  if (name.endsWith('.pdf') || file.type === 'application/pdf') {
    const pdfjs = await import('pdfjs-dist')
    pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString()
    const data = new Uint8Array(await file.arrayBuffer())
    const document = await pdfjs.getDocument({ data }).promise
    const pages: string[] = []
    for (let index = 1; index <= document.numPages; index += 1) {
      const page = await document.getPage(index)
      const content = await page.getTextContent()
      pages.push(content.items.map((item) => ('str' in item ? item.str : '')).join(' '))
    }
    return pages.join('\n')
  }

  if (
    name.endsWith('.docx') ||
    file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    const mammoth = await import('mammoth')
    const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })
    return result.value
  }

  throw new Error('Use a text, PDF, or DOCX file.')
}
