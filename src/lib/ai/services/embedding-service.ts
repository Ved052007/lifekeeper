import { randomUUID } from 'node:crypto';
import type { EmbeddingDocument } from './embedding-document';
import { jsonObject } from '@/lib/documents/processing-state';
import { getPinecone } from './pinecone-client'
/**
 * Embedding Service
 *
 * Generates and manages vector embeddings for document chunks
 * using OpenAI and stores them in Pinecone for semantic search.
 */

import { Pinecone } from '@pinecone-database/pinecone'
import { DocumentEmbeddings } from '@/types/documents'
import { AIServiceManager } from '@/lib/ai/ai-service-manager'
import { DocumentChunk } from './document-chunker'
import { prisma } from '@/lib/prisma'
import { PineconeNamespaceManager, defaultNamespaceManager } from './pinecone-namespace-manager'

export interface EmbeddingConfig {
  model: 'text-embedding-3-small' | 'text-embedding-3-large' // OpenAI embedding models
  dimensions: number // 1536 for small, 3072 for large
  batchSize: number
}

export interface PineconeMetadata {
  documentId: string
  organizationId: string
  organizationNamespace: string // Business name or unique organization identifier
  chunkIndex: number
  chunkText: string // Rehydrated from the current source on read
  documentTitle: string
  documentType: string
  tags: string[]
  naicsCodes: string[]
  keywords: string[]
  createdAt: string
  [key: string]: any // Index signature for Pinecone compatibility
}

export const embeddingChunkingVersion = 'recorded-spans-1'

export class IncompleteEmbeddingError extends Error {
  constructor(readonly generation: DocumentEmbeddings) {
    super('Only ' + generation.chunks.length + '/' + generation.totalChunks + ' chunks were indexed')
  }
}

export class EmbeddingService {
  private get pinecone(): Pinecone { return getPinecone() }
  private aiManager: AIServiceManager
  private namespaceManager: PineconeNamespaceManager
  private config: EmbeddingConfig

  constructor(config: Partial<EmbeddingConfig> = {}) {
    this.config = {
      model: 'text-embedding-3-small',
      dimensions: 1536, // OpenAI text-embedding-3-small dimension
      batchSize: 100,
      ...config,
    }

    if (!Number.isInteger(this.config.batchSize) || this.config.batchSize < 1 || !Number.isInteger(this.config.dimensions) || this.config.dimensions < 1) {
      throw new Error('Embedding batch size and dimensions must be positive integers');
    }

    // Get AI service manager instance
    this.aiManager = AIServiceManager.getInstance()

    // Initialize namespace manager
    this.namespaceManager = defaultNamespaceManager
  }

  /**
   * Generate embeddings for document chunks and store in Pinecone
   */
  async generateAndStoreEmbeddings(
    chunks: DocumentChunk[],
    document: EmbeddingDocument,
    progressCallback?: (step: string, progress: number, chunksProcessed?: number, totalChunks?: number) => Promise<void>,
    options: { signal?: AbortSignal; sourceRevision?: string } = {},
  ): Promise<DocumentEmbeddings> {
    if (!chunks.length) throw new Error('Cannot index an empty document');
    if (chunks.some(chunk => !chunk.content.trim() || chunk.content.length > 30_000)) {
      throw new Error('Document contains empty or oversized embedding chunks; rechunk before indexing');
    }
    const generationId = randomUUID();
    const submitted: string[] = [];
    const deadline = AbortSignal.timeout(60_000);
    const signal = options.signal ? AbortSignal.any([options.signal, deadline]) : deadline;
    const references: DocumentEmbeddings['chunks'] = [];
    const failedChunkIds: string[] = [];
    let organizationNamespace = '';

    try {
      signal.throwIfAborted();
      const namespace = await this.namespaceManager.getOrCreateNamespace(document.organizationId, signal);
      signal.throwIfAborted();
      organizationNamespace = namespace.namespace;
      const index = getPinecone(signal).index(process.env.PINECONE_INDEX_NAME!).namespace(organizationNamespace);
      // Deduplicate only within this authorized document, model and source generation.
      const embeddingsByText = new Map<string, number[] | null>();

      for (let start = 0; start < chunks.length; start += this.config.batchSize) {
        const batch = chunks.slice(start, start + this.config.batchSize);
        const missing = [...new Set(batch.map(chunk => chunk.content))].filter(text => !embeddingsByText.has(text));
        try {
          signal.throwIfAborted();
          await progressCallback?.('Generating embeddings', 30 + Math.floor(60 * start / chunks.length), start, chunks.length);
          signal.throwIfAborted();
          if (missing.length) {
            for (const text of missing) embeddingsByText.set(text, null);
            const values = await this.generateBatchEmbeddings(missing, document.organizationId, signal);
            missing.forEach((text, index) => embeddingsByText.set(text, values[index]));
          }
          const ready = batch.flatMap(chunk => {
            const values = embeddingsByText.get(chunk.content);
            if (!values) return [];
            const id = [document.organizationId, chunk.id, generationId].join('_');
            return [{ chunk, id, values, metadata: this.createPineconeMetadata(chunk, document, organizationNamespace) }];
          });
          signal.throwIfAborted();
          submitted.push(...ready.map(item => item.id));
          if (ready.length) await index.upsert(ready.map(({ id, values, metadata }) => ({ id, values, metadata })));
          signal.throwIfAborted();
          for (const { chunk, id } of ready) {
            references.push({
              id: chunk.id, chunkIndex: chunk.chunkIndex, vectorId: id, content: chunk.content,
              startChar: chunk.startChar, endChar: chunk.endChar, keywords: chunk.keywords,
              page: chunk.page, lookupText: chunk.lookupText,
            });
          }
          failedChunkIds.push(...batch.filter(chunk => !embeddingsByText.get(chunk.content)).map(chunk => chunk.id));
        } catch {
          failedChunkIds.push(...batch.map(chunk => chunk.id));
          if (signal.aborted) {
            failedChunkIds.push(...chunks.slice(start + batch.length).map(chunk => chunk.id));
            break;
          }
        }
      }
    } catch {
      failedChunkIds.push(...chunks.map(chunk => chunk.id));
    }

    const generation: DocumentEmbeddings = {
      documentId: document.id, documentTitle: document.name, organizationNamespace, generationId,
      sourceRevision: options.sourceRevision, chunkingVersion: embeddingChunkingVersion,
      chunks: references, model: this.config.model, dimensions: this.config.dimensions,
      totalChunks: chunks.length, lastProcessed: new Date().toISOString(), failedChunkIds,
      state: failedChunkIds.length ? 'partial' : 'complete',
    };
    if (generation.state === 'partial') {
      await discardUnpublishedVectors(organizationNamespace, submitted);
      throw new IncompleteEmbeddingError(generation);
    }
    return generation;
  }

  private async generateBatchEmbeddings(texts: string[], organizationId: string, signal: AbortSignal): Promise<number[][]> {
    const result = await this.aiManager.generateEmbedding({
      model: this.config.model,
      text: texts,
      dimensions: this.config.dimensions,
      signal,
      metadata: { organizationId, taskType: 'embedding' },
    });
    const values = result.embedding as number[][];
    if ((result.metadata?.provider && result.metadata.provider !== 'openai') ||
        (result.model && result.model !== this.config.model) ||
        !Array.isArray(values) || values.length !== texts.length ||
        values.some(vector => !Array.isArray(vector) || vector.length !== this.config.dimensions ||
          vector.some(value => !Number.isFinite(value)))) {
      throw new Error('Embedding response model, count or dimensions did not match');
    }
    return values;
  }

  /**
   * Create Pinecone metadata for a chunk
   */
  private createPineconeMetadata(
    chunk: DocumentChunk,
    document: EmbeddingDocument,
    organizationNamespace: string
  ): PineconeMetadata {
    const metadata = {
      documentId: document.id,
      organizationId: document.organizationId,
      organizationNamespace: organizationNamespace,
      chunkIndex: chunk.chunkIndex,
      chunkText: '',
      startChar: chunk.startChar,
      endChar: chunk.endChar,
      ...(chunk.page === undefined ? {} : { page: chunk.page }),
      documentTitle: document.name,
      documentType: document.documentType,
      tags: document.tags || [],
      naicsCodes: (() => { const entities = jsonObject(document.entities).entities; return Array.isArray(entities) ? entities.map(jsonObject).filter(entity => entity.type === 'NAICS_CODE' && typeof entity.text === 'string').map(entity => entity.text as string) : []; })(),
      keywords: chunk.keywords,
      createdAt: new Date().toISOString(),
    }

    return metadata
  }

  /**
   * Delete embeddings for a document
   */
  async deleteDocumentEmbeddings(
    documentId: string,
    organizationId: string
  ): Promise<void> {
    const pineconeKey = process.env.PINECONE_API_KEY || ''
    const isPineconeConfigured = Boolean(
      pineconeKey &&
        !/placeholder|your[-_]|changeme|example/i.test(pineconeKey) &&
        process.env.PINECONE_INDEX_NAME
    )

    if (isPineconeConfigured) {
      // Get organization namespace
      const namespaceInfo = await this.namespaceManager.getOrCreateNamespace(organizationId)
      const organizationNamespace = namespaceInfo.namespace

      const index = this.pinecone.index(process.env.PINECONE_INDEX_NAME!)
      const namespacedIndex = index.namespace(organizationNamespace)

      await namespacedIndex.deleteMany({ documentId: { $eq: documentId }, organizationId: { $eq: organizationId } })
    }
    if (process.env.ENABLE_PGVECTOR_FALLBACK === 'true') {
      await prisma.$executeRaw`DELETE FROM document_vectors WHERE organization_id = ${organizationId} AND document_id = ${documentId}`;
    }

  }
}

// Default embedding service instance
export const defaultEmbeddingService = new EmbeddingService()

// Only pass IDs from the current generation. A document-wide delete could
// erase a concurrent successful run. Use a separate timeout after an abort.
export async function discardUnpublishedVectors(namespace: string, ids: string[]) {
  if (!namespace || !ids.length) return;
  try {
    const index = getPinecone(AbortSignal.timeout(8000)).index(process.env.PINECONE_INDEX_NAME!).namespace(namespace);
    for (let offset = 0; offset < ids.length; offset += 500) {
      await index.deleteMany(ids.slice(offset, offset + 500));
    }
  } catch {
    console.warn('Vector cleanup incomplete', { count: ids.length });
  }
}
