import { z } from 'zod'

export const ChunkingConfigSchema = z.object({
  chunkSize: z.number().min(100).max(6000).default(1500),
  overlap: z.number().min(0).max(1000).default(200),
  minChunkSize: z.number().min(50).default(500),
  preserveBoundaries: z.boolean().default(true),
  semanticChunking: z.boolean().default(true),
})

export type ChunkingConfig = z.infer<typeof ChunkingConfigSchema>
export type SourcePage = { start: number; end: number; page: number }

export interface DocumentChunk {
  id: string
  chunkIndex: number
  content: string
  startChar: number
  endChar: number
  tokenCount: number
  keywords: string[]
  lookupText?: string
  page?: number
}

export interface ChunkingResult {
  chunks: DocumentChunk[]
  totalTokens: number
  config: ChunkingConfig
}

export function lookupTokens(text: string): string[] {
  return text.normalize('NFKC').toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? []
}

export function readSourcePages(value: unknown, length: number): SourcePage[] {
  if (!Array.isArray(value)) return []
  const pages: SourcePage[] = []
  let position = 0
  for (const item of value) {
    if (!item || typeof item !== 'object') return []
    const { start, end, page } = item
    if (!Number.isInteger(start) || !Number.isInteger(end) || !Number.isInteger(page) ||
        start < position || end <= start || end > length || page < 1) return []
    pages.push({ start, end, page })
    position = end
  }
  return pages
}

// Preserve Unicode code points when a character budget lands inside a surrogate pair.
export function sourceBoundary(text: string, position: number): number {
  const code = text.charCodeAt(position)
  return code >= 0xdc00 && code <= 0xdfff ? position - 1 : position
}

export class DocumentChunker {
  private readonly config: ChunkingConfig

  constructor(config: Partial<ChunkingConfig> = {}) {
    this.config = ChunkingConfigSchema.parse(config)
  }

  async chunkDocument(text: string, documentId: string, pages: SourcePage[] = []): Promise<ChunkingResult> {
    const chunks: DocumentChunk[] = []
    // Leave room for punctuation, Unicode and tokenization differences.
    const limit = Math.floor(this.config.chunkSize * 3)
    const overlap = Math.min(Math.floor(this.config.overlap * 3), Math.floor(limit / 3))
    const ranges: Array<{ start: number; end: number; page?: number }> = []
    let position = 0
    for (const page of readSourcePages(pages, text.length)) {
      if (position < page.start) ranges.push({ start: position, end: page.start })
      ranges.push(page)
      position = page.end
    }
    ranges.push({ start: position, end: text.length })

    for (const range of ranges) {
      let from = range.start
      while (from < range.end) {
        let to = sourceBoundary(text, Math.min(range.end, from + limit))
        if (to < range.end && this.config.preserveBoundaries) {
          const window = text.slice(from, to)
          const earliest = Math.min(Math.floor(limit * 0.75), this.config.minChunkSize * 3)
          const boundary = this.config.semanticChunking
            ? [...window.matchAll(/(?:[.!?。！？](?=\s)|\n)\s*/gu)].at(-1)
            : undefined
          const end = boundary ? boundary.index + boundary[0].length : 0
          const word = window.search(/\s\S*$/u)
          if (end > earliest) to = from + end
          else if (word > earliest) to = from + word
        }
        const window = text.slice(from, to)
        const content = window.trim()
        if (content) {
          const startChar = from + window.length - window.trimStart().length
          const words = lookupTokens(content)
          const chunkIndex = chunks.length
          chunks.push({
            id: `${documentId}_chunk_${chunkIndex}`,
            chunkIndex,
            content,
            startChar,
            endChar: startChar + content.length,
            tokenCount: Math.ceil(content.length / 3),
            keywords: [...new Set(words.filter(word => word.length >= 3))].slice(0, 30),
            lookupText: words.join(' '),
            ...(range.page === undefined ? {} : { page: range.page }),
          })
        }
        if (to >= range.end) break
        from = Math.max(from + 1, sourceBoundary(text, to - overlap))
      }
    }

    return { chunks, totalTokens: chunks.reduce((sum, chunk) => sum + chunk.tokenCount, 0), config: this.config }
  }
}

export const defaultChunker = new DocumentChunker()
