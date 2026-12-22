import type { DocumentEmbeddings } from '@/types/documents'
import { ProcessingConflictError, jsonObject, processingSnapshot, updateProcessingDocument } from '@/lib/documents/processing-state'
import { loadCurrentEvidence } from '@/lib/documents/vault-evidence-source'
import { prisma } from '@/lib/prisma'
import type { EmbeddingDocument } from './embedding-document'
import { DocumentChunker } from './document-chunker'

export interface ProcessingOptions {
  forceReprocess?: boolean
  chunkSize?: number
  overlap?: number
  signal?: AbortSignal
  progressCallback?: (step: string, progress: number, chunksProcessed?: number, totalChunks?: number) => Promise<void>
}

export interface ProcessingResult {
  success: boolean
  embeddings?: DocumentEmbeddings
  error?: string
  processingTimeMs: number
  stats: { chunksCreated: number; tokensProcessed: number; costEstimate: number }
}

export class DocumentEmbeddingProcessor {
  async processDocument(document: EmbeddingDocument, options: ProcessingOptions = {}): Promise<ProcessingResult> {
    const started = Date.now()
    const empty = { chunksCreated: 0, tokensProcessed: 0, costEstimate: 0 }
    try {
      const { defaultEmbeddingService, embeddingChunkingVersion, discardUnpublishedVectors } = await import('./embedding-service')
      const [source] = await loadCurrentEvidence(document.organizationId, [document])
      if (!source) throw new Error('A readable recorded source is required before indexing')
      const generation = jsonObject(jsonObject(document.content).capture).generation
      const embeddings = document.embeddings as DocumentEmbeddings | null
      if (!options.forceReprocess && options.chunkSize === undefined && options.overlap === undefined &&
          embeddings?.state === 'complete' && embeddings.sourceRevision === source.revision &&
          embeddings.chunkingVersion === embeddingChunkingVersion && embeddings.model === 'text-embedding-3-small' &&
          embeddings.chunks?.length === embeddings.totalChunks) {
        return { success: true, embeddings, processingTimeMs: 0, stats: { ...empty, chunksCreated: embeddings.totalChunks } }
      }

      const save = async (index: DocumentEmbeddings) => {
        await updateProcessingDocument(document.id, document.organizationId, current => {
          if (current.extractedText !== source.text ||
              jsonObject(jsonObject(current.content).capture).generation !== generation) {
            throw new ProcessingConflictError('Document content changed during embedding generation')
          }
          return { embeddings: JSON.parse(JSON.stringify(index)) }
        }, processingSnapshot(document.processing).runId ?? undefined)
      }
      options.signal?.throwIfAborted()
      await options.progressCallback?.('Analyzing document structure...', 10)
      const chunker = new DocumentChunker({ chunkSize: options.chunkSize, overlap: options.overlap })
      const { chunks, totalTokens } = await chunker.chunkDocument(source.text, document.id, source.pages)
      await options.progressCallback?.('Document chunked, generating embeddings...', 30, 0, chunks.length)
      const index = await defaultEmbeddingService.generateAndStoreEmbeddings(chunks, document, options.progressCallback,
        { signal: options.signal, sourceRevision: source.revision })
      let saving = false
      try {
        await options.progressCallback?.('Storing embeddings in database...', 95)
        options.signal?.throwIfAborted()
        saving = true
        await save(index)
      } catch (error) {
        // A connection loss during commit is ambiguous. Keep those vectors.
        if (!saving || error instanceof ProcessingConflictError) {
          await discardUnpublishedVectors(index.organizationNamespace, index.chunks.map(chunk => chunk.vectorId))
        }
        throw error
      }
      await options.progressCallback?.('Vectorization completed successfully', 100)
      return {
        success: true, embeddings: index, processingTimeMs: Date.now() - started,
        stats: { chunksCreated: chunks.length, tokensProcessed: totalTokens, costEstimate: (totalTokens / 1_000_000) * 0.02 },
      }
    } catch (error) {
      return {
        success: false, processingTimeMs: Date.now() - started, stats: empty,
        error: error instanceof Error ? error.message : 'Unknown error',
      }
    }
  }

  async processBatch(documents: EmbeddingDocument[], options: ProcessingOptions = {}): Promise<Map<string, ProcessingResult>> {
    const results = new Map<string, ProcessingResult>()
    for (const document of documents) {
      results.set(document.id, await this.processDocument(document, options))
    }
    return results
  }

  async deleteDocumentEmbeddings(document: EmbeddingDocument): Promise<void> {
    const { defaultEmbeddingService } = await import('./embedding-service')
    await defaultEmbeddingService.deleteDocumentEmbeddings(document.id, document.organizationId)
    await prisma.document.update({
      where: { id: document.id, organizationId: document.organizationId },
      data: { embeddings: {}, updatedAt: new Date() },
    })
  }
}

export const defaultEmbeddingProcessor = new DocumentEmbeddingProcessor()
