import { getPinecone } from './pinecone-client'
/**
 * Vector Search Service
 *
 * Provides semantic search capabilities for government contracting documents
 * using Pinecone vector database with hybrid search support.
 */

import { Pinecone } from '@pinecone-database/pinecone'
import { PineconeMetadata } from './embedding-service'
import { prisma } from '@/lib/prisma'
import type { DocumentEmbeddings } from '@/types/documents'
import { activeEvidence } from '@/lib/documents/policy-versions'
import { loadCurrentEvidence, readableExtraction } from '@/lib/documents/vault-evidence-source'
import { makeEvidenceSpan } from '../vault-evidence'
import { VectorSearchCache, defaultVectorSearchCache } from './vector-search-cache'
import { HybridSearchService, defaultHybridSearchService, HybridSearchOptions, HybridSearchResult } from './hybrid-search'
import { PineconeNamespaceManager, defaultNamespaceManager } from './pinecone-namespace-manager'

export interface SearchFilters {
  organizationId: string
  documentId?: string // Filter to specific document
  documentIds?: string[] // Filter to multiple documents
  documentTypes?: string[]
  naicsCodes?: string[]
  tags?: string[]
  dateRange?: {
    start: Date
    end: Date
  }
}

export interface SearchResult {
  documentId: string
  documentTitle: string
  chunkId: string
  chunkIndex: number
  chunkText: string
  score: number // Similarity score (0-1)
  metadata: PineconeMetadata
  highlights?: string[] // Key matching phrases
}

export interface SearchOptions {
  topK?: number // Number of results (default: 10)
  minScore?: number // Minimum similarity score (default: 0.7)
  includeMetadata?: boolean
  rerank?: boolean // Use reranking for better results
  hybridSearch?: boolean // Enable true hybrid search (default: false)
  vectorWeight?: number // Weight for vector similarity in hybrid search (0-1, default: 0.7)
  keywordWeight?: number // Weight for keyword relevance in hybrid search (0-1, default: 0.3)
}

export class VectorSearchService {
  private get pinecone(): Pinecone { return getPinecone() }
  private namespaceManager: PineconeNamespaceManager = defaultNamespaceManager
  private cache: VectorSearchCache = defaultVectorSearchCache
  private hybridSearchService: HybridSearchService = defaultHybridSearchService

  async searchSimilar(query: string, filters: SearchFilters, options: SearchOptions = {}, callerSignal?: AbortSignal): Promise<SearchResult[]> {
    if (filters.documentIds && !filters.documentIds.length) return []
    const timeoutMs = filters.documentId ? 5_000 : 10_000
    const deadline = AbortSignal.timeout(timeoutMs)
    const signal = callerSignal ? AbortSignal.any([callerSignal, deadline]) : deadline
    signal.throwIfAborted()
    const topK = options.topK ?? 10
    const cached = this.cache.get(query, filters, options)
    let candidates = cached
    if (!candidates) {
      const vector = await this.generateQueryEmbedding(query, signal)
      const { namespace } = await this.namespaceManager.getOrCreateNamespace(filters.organizationId, signal)
      signal.throwIfAborted()
      const index = getPinecone(signal).index(process.env.PINECONE_INDEX_NAME!).namespace(namespace)
      const metadataFilter = {
        organizationId: filters.organizationId,
        ...(filters.documentId ? { documentId: filters.documentId } :
          filters.documentIds ? { documentId: { $in: filters.documentIds } } : {}),
        ...(filters.documentTypes?.length ? { documentType: { $in: filters.documentTypes } } : {}),
        ...(filters.naicsCodes?.length ? { naicsCodes: { $in: filters.naicsCodes } } : {}),
        ...(filters.tags?.length ? { tags: { $in: filters.tags } } : {}),
      }
      const response = await index.query({
        vector, topK: options.rerank ? topK * 3 : topK, includeMetadata: true, filter: metadataFilter,
      })
      signal.throwIfAborted()
      candidates = (response.matches ?? []).flatMap(match => {
        const { documentId, chunkIndex, organizationId } = match.metadata ?? {}
        if (organizationId !== filters.organizationId || typeof documentId !== 'string' ||
            typeof chunkIndex !== 'number' || !Number.isInteger(chunkIndex) ||
            match.score == null || !Number.isFinite(match.score) || match.score < (options.minScore ?? 0.1)) return []
        return [{
          documentId, chunkIndex, chunkId: match.id, score: match.score, chunkText: '', documentTitle: '',
          metadata: { documentId, chunkIndex, organizationId } as PineconeMetadata,
        }]
      })
      if (this.cache.shouldCache(query, filters, options)) this.cache.set(query, filters, options, candidates)
    }

    const results = await this.filterActiveResults(candidates, filters, query)
    signal.throwIfAborted()
    const ordered = options.rerank ? await this.rerankResults(query, results, topK) : results
    if (!options.hybridSearch || !ordered.length) return ordered
    return this.hybridSearchService.performHybridSearch(ordered, query, query.toLowerCase().split(/\\s+/), options)
  }

  /**
   * Find similar contract requirements
   */
  async findSimilarRequirements(
    requirement: string,
    organizationId: string,
    options: SearchOptions = {}
  ): Promise<SearchResult[]> {
    return this.searchSimilar(
      requirement,
      {
        organizationId,
        documentTypes: ['SOLICITATION', 'CONTRACT', 'AMENDMENT'],
      },
      options
    )
  }

  /**
   * Find similar past performance examples
   */
  async findSimilarExperience(
    experience: string,
    organizationId: string,
    options: SearchOptions = {}
  ): Promise<SearchResult[]> {
    return this.searchSimilar(
      experience,
      {
        organizationId,
        documentTypes: ['PAST_PERFORMANCE', 'CAPABILITY_STATEMENT'],
      },
      options
    )
  }

  /**
   * True hybrid search combining vector similarity with keyword relevance scoring
   */
  async hybridSearch(
    query: string,
    keywords: string[],
    filters: SearchFilters,
    options: SearchOptions = {}
  ): Promise<HybridSearchResult[]> {
    console.log('🔀 Starting true hybrid search...')

    // First get vector search results
    const vectorResults = await this.searchSimilar(query, filters, {
      ...options,
      hybridSearch: false // Prevent recursion
    })

    if (vectorResults.length === 0) {
      console.log('📭 No vector results found, returning empty hybrid results')
      return []
    }

    console.log(`🔍 Got ${vectorResults.length} vector results, applying hybrid scoring...`)

    // Apply hybrid search with score fusion
    const hybridOptions: HybridSearchOptions = {
      ...options,
      vectorWeight: options.vectorWeight || 0.7,
      keywordWeight: options.keywordWeight || 0.3,
    }

    const hybridResults = await this.hybridSearchService.performHybridSearch(
      vectorResults,
      query,
      keywords,
      hybridOptions
    )

    // Get search statistics
    const stats = this.hybridSearchService.getSearchStats(hybridResults)
    console.log(`📊 Hybrid search completed:`, {
      results: stats.totalResults,
      keywordCoverage: `${stats.keywordCoverage.toFixed(1)}%`,
      avgScores: {
        vector: stats.avgVectorScore.toFixed(3),
        keyword: stats.avgKeywordScore.toFixed(3),
        hybrid: stats.avgHybridScore.toFixed(3)
      }
    })

    return hybridResults
  }

  /**
   * Generate dense embedding for search query using OpenAI
   */
  private async generateQueryEmbedding(query: string, signal: AbortSignal): Promise<number[]> {
    if (!process.env.OPENAI_API_KEY) throw new Error('OpenAI API key not configured')
    const response = await fetch('https://api.openai.com/v1/embeddings', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + process.env.OPENAI_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ input: query, model: 'text-embedding-3-small', encoding_format: 'float' }),
      signal,
    })
    if (!response.ok) {
      await response.body?.cancel().catch(() => undefined)
      throw new Error('OpenAI embedding response status: ' + response.status)
    }
    const data = await response.json()
    const vector: unknown = data?.data?.[0]?.embedding
    if (!Array.isArray(vector) || vector.length !== 1536 || vector.some(value => !Number.isFinite(value))) {
      throw new Error('Invalid query embedding')
    }
    return vector
  }

  private extractHighlights(query: string, text: string): string[] {
    const highlights: string[] = []
    const queryWords = query.toLowerCase().split(/\s+/)
    const sentences = text.split(/[.!?]+/)

    // Find sentences containing query words
    sentences.forEach((sentence) => {
      const sentenceLower = sentence.toLowerCase()
      if (queryWords.some((word) => sentenceLower.includes(word))) {
        highlights.push(sentence.trim())
      }
    })

    return highlights.slice(0, 3) // Return top 3 highlights
  }

  /**
   * Retrieve document with embeddings from database
   */
  private async filterActiveResults(results: SearchResult[], filters: SearchFilters, query: string): Promise<SearchResult[]> {
    const ids = [...new Set(results.map(result => result.documentId).filter(id =>
      (!filters.documentId || filters.documentId === id) && (!filters.documentIds || filters.documentIds.includes(id))))]
    if (!ids.length) return []
    const documents = await prisma.document.findMany({
      where: { organizationId: filters.organizationId, ...activeEvidence, id: { in: ids } },
      select: {
        id: true, name: true, extractedText: true, content: true, processing: true, embeddings: true,
        documentType: true, tags: true, createdAt: true,
      },
    })
    const rows = new Map(documents.map(document => [document.id, document]))
    const sources = new Map((await loadCurrentEvidence(filters.organizationId, documents.filter(readableExtraction))).map(source => [source.id, source]))
    return results.flatMap(result => {
      const document = rows.get(result.documentId)
      const source = sources.get(result.documentId)
      if (!document || !source || (filters.documentTypes?.length && !filters.documentTypes.includes(document.documentType)) ||
          (filters.tags?.length && !filters.tags.some(tag => document.tags.includes(tag))) ||
          (filters.dateRange && (document.createdAt < filters.dateRange.start || document.createdAt > filters.dateRange.end))) return []
      const index = document.embeddings as unknown as Partial<DocumentEmbeddings> | null
      if ((index?.state !== 'complete' || index.sourceRevision !== source.revision) &&
          (index?.state || !source.revision.startsWith('legacy:'))) return []
      const chunk = Array.isArray(index?.chunks) && index.chunks.find(chunk =>
        chunk.chunkIndex === result.chunkIndex && chunk.vectorId === result.chunkId)
      if (!chunk || !Number.isInteger(chunk.startChar) || !Number.isInteger(chunk.endChar) ||
          chunk.startChar < 0 || chunk.endChar <= chunk.startChar || chunk.endChar > source.text.length) return []
      const span = makeEvidenceSpan(source, chunk.startChar, chunk.endChar)
      if (span.quote !== chunk.content) return []
      return [{
        ...result, documentTitle: source.title, chunkText: span.quote, highlights: this.extractHighlights(query, span.quote),
        metadata: {
          ...result.metadata, chunkText: '', documentType: document.documentType, tags: document.tags,
          startChar: span.start, endChar: span.end, page: span.page, spanId: span.id, digest: span.digest,
          documentTitle: source.title, keywords: chunk.keywords ?? [], createdAt: document.createdAt.toISOString(),
        },
      }]
    })
  }

  /**
   * Rerank results using a more sophisticated model
   */
  private async rerankResults(
    query: string,
    results: SearchResult[],
    topK: number
  ): Promise<SearchResult[]> {
    // Simple reranking based on keyword density
    // You could enhance this with a reranking model

    const queryWords = query.toLowerCase().split(/\s+/)

    const rerankedResults = results.map((result) => {
      const textLower = result.chunkText.toLowerCase()
      let keywordScore = 0

      queryWords.forEach((word) => {
        // Escape special regex characters to prevent regex errors
        const escapedWord = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        const count = (textLower.match(new RegExp(escapedWord, 'g')) || []).length
        keywordScore += count
      })

      // Combine vector score with keyword score
      const combinedScore =
        result.score * 0.7 + (keywordScore / queryWords.length) * 0.3

      return {
        ...result,
        score: Math.min(combinedScore, 1),
      }
    })

    // Sort by combined score and return top K
    return rerankedResults.sort((a, b) => b.score - a.score).slice(0, topK)
  }

  /**
   * Check health of vector search services
   */
  async checkServiceHealth(): Promise<{
    pinecone: { available: boolean; error?: string; stats?: any }
    pgvector: { available: boolean; error?: string; stats?: any }
    fallbackEnabled: boolean
  }> {
    const result = {
      pinecone: { available: false, error: undefined as string | undefined, stats: undefined as any },
      pgvector: { available: false, error: undefined as string | undefined, stats: undefined as any },
      fallbackEnabled: false
    }

    // Test Pinecone health
    try {
      const index = this.pinecone.index(process.env.PINECONE_INDEX_NAME!)
      const stats = await index.describeIndexStats()
      result.pinecone = { available: true, error: undefined, stats }
      console.log('✅ Pinecone service healthy')
    } catch (error) {
      result.pinecone = {
        available: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        stats: undefined
      }
      console.log('❌ Pinecone service unhealthy:', error)
    }

    return result
  }

  /**
   * Force fallback to pgvector for testing
   */
  async forceFallbackMode(enabled: boolean): Promise<void> {
    if (enabled) throw new Error('pgvector search requires verified storage, backfill and erasure')
  }

  /**
   * Get service status information
   */
  getServiceInfo(): {
    primaryService: string
    fallbackService: string | null
    fallbackEnabled: boolean
  } {
    return {
      primaryService: 'pinecone',
      fallbackService: null,
      fallbackEnabled: false
    }
  }
}

// Default search service instance
export const defaultVectorSearch = new VectorSearchService()
