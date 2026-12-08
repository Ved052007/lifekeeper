export interface DoclingPageImage {
  page: number
  base64: string
  width: number
  height: number
}

export interface DoclingProcessResult {
  success: boolean
  content: string
  metadata?: Record<string, unknown>
  tables?: unknown[]
  images?: unknown[]
  error?: string
}

export class DoclingProcessor {
  private baseUrl: string
  private apiToken?: string

  constructor(
    baseUrl = process.env.DOCLING_SERVICE_URL || 'http://localhost:8001',
    apiToken = process.env.DOCLING_API_TOKEN
  ) {
    this.baseUrl = baseUrl.replace(/\/+$/, '')
    this.apiToken = apiToken
  }

  private getAuthHeaders(): Record<string, string> {
    if (this.apiToken && this.apiToken.trim().length > 0) {
      return { Authorization: `Bearer ${this.apiToken.trim()}` }
    }
    return {}
  }

  async processDocument(
    fileBuffer: Buffer,
    fileName = 'document.pdf',
    mimeType = 'application/pdf',
    options: { ocrEnabled?: boolean; extractTables?: boolean; timeoutMs?: number } = {}
  ): Promise<DoclingProcessResult> {
    if (process.env.DOCLING_ENABLED !== 'true') {
      return { success: false, content: '', error: 'Docling service is disabled' }
    }

    try {
      const formData = new FormData()
      formData.append(
        'file',
        new Blob([new Uint8Array(fileBuffer)], { type: mimeType }),
        fileName
      )
      formData.append('ocr_enabled', String(options.ocrEnabled ?? true))
      formData.append('extract_tables', String(options.extractTables ?? true))
      formData.append('extract_images', 'false')
      formData.append('export_format', 'markdown')

      const res = await fetch(`${this.baseUrl}/process`, {
        method: 'POST',
        headers: this.getAuthHeaders(),
        body: formData,
        signal: AbortSignal.timeout(options.timeoutMs ?? 45000),
      })

      if (!res.ok) {
        const errText = await res.text().catch(() => '')
        return {
          success: false,
          content: '',
          error: `Docling HTTP ${res.status}${errText ? `: ${errText.slice(0, 160)}` : ''}`,
        }
      }

      const data = (await res.json()) as {
        success?: boolean
        content?: string
        metadata?: Record<string, unknown>
        tables?: unknown[]
        images?: unknown[]
        error?: string
      }

      return {
        success: Boolean(data.success && data.content?.trim()),
        content: data.content || '',
        metadata: data.metadata,
        tables: Array.isArray(data.tables) ? data.tables : [],
        images: Array.isArray(data.images) ? data.images : [],
        error: data.error,
      }
    } catch (error) {
      return {
        success: false,
        content: '',
        error: error instanceof Error ? error.message : 'Docling request failed',
      }
    }
  }

  async extractPageImages(
    pdfBuffer: Buffer,
    maxPages = 3,
    dpi = 150
  ): Promise<DoclingPageImage[]> {
    if (process.env.DOCLING_ENABLED !== 'true') {
      return []
    }

    try {
      const formData = new FormData()
      formData.append(
        'file',
        new Blob([new Uint8Array(pdfBuffer)], { type: 'application/pdf' }),
        'document.pdf'
      )
      formData.append('max_pages', String(maxPages))
      formData.append('dpi', String(dpi))

      const res = await fetch(`${this.baseUrl}/extract-page-images`, {
        method: 'POST',
        headers: this.getAuthHeaders(),
        body: formData,
        signal: AbortSignal.timeout(15000),
      })

      if (!res.ok) return []
      const data = (await res.json()) as { images?: DoclingPageImage[] }
      return Array.isArray(data.images) ? data.images : []
    } catch {
      return []
    }
  }
}
