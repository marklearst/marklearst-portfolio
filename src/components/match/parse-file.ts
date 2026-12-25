import { MATCH_LIMITS } from '@/lib/match/config'

export async function readJobFile(file: File): Promise<string> {
  if (file.size > MATCH_LIMITS.maxFileBytes) {
    throw new Error('That file is larger than 2 MB.')
  }

  const name = file.name.toLowerCase()
  if (name.endsWith('.pdf') || file.type === 'application/pdf') {
    const pdfjs = await import('pdfjs-dist')
    pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString()
    const data = new Uint8Array(await file.arrayBuffer())
    const document = await pdfjs.getDocument({ data }).promise
    const pages: string[] = []
    for (let index = 1; index <= document.numPages; index += 1) {
      const page = await document.getPage(index)
      const content = await page.getTextContent()
      let line = ''
      const lines: string[] = []
      for (const item of content.items) {
        if (!('str' in item)) continue
        line += item.str
        if (item.hasEOL) {
          lines.push(line.trimEnd())
          line = ''
        } else if (item.str) {
          line += ' '
        }
      }
      if (line.trim()) lines.push(line.trimEnd())
      pages.push(lines.join('\n'))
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

  if (name.endsWith('.txt') || name.endsWith('.md') || file.type === 'text/plain' || file.type === 'text/markdown') {
    return file.text()
  }

  throw new Error('Use a text, PDF, or DOCX file.')
}
