import { prisma } from '@/lib/db'
import { activeEvidence } from '@/lib/documents/policy-versions'
import { evidenceStatus, loadCurrentEvidence, readableExtraction, recheckVaultEvidence } from '@/lib/documents/vault-evidence-source'
import { verifyEvidenceSpans } from '../vault-evidence'
import type { SearchResult } from '../services/vector-search'
import { lexicalQuery, queryTerms, rankCandidates, selectPassage } from './retrieval'
import type { DocumentCitation } from './types'

export async function searchVault(query: string, organizationId: string, folderId: string | null | undefined,
  limit: number, signal?: AbortSignal, documentId?: string) {
  signal?.throwIfAborted()
  const scope = { ...(folderId === undefined ? {} : { folderId }), ...(documentId ? { id: documentId } : {}) }
  const where = { organizationId, ...activeEvidence, ...scope }
  const terms = queryTerms(query)
  const notices: string[] = []
  const empty = { documents: [], citations: [], notices }
  if (!terms.length) return empty

  async function dense(): Promise<SearchResult[]> {
    // An organization namespace alone cannot enforce a selected folder.
    if (folderId !== undefined || process.env.ASSISTANT_DENSE_SEARCH !== 'true') return []
    try {
      const { defaultVectorSearch } = await import('../services/vector-search')
      return await defaultVectorSearch.searchSimilar(query, { organizationId, documentId }, { topK: 24, minScore: 0.7 }, signal)
    } catch {
      signal?.throwIfAborted()
      notices.push('Semantic search was unavailable. Results may be incomplete.')
      return []
    }
  }
  const [textResult, metadataResult, matches] = await Promise.all([
    Promise.resolve(prisma.$queryRaw<{ id: string }[]>(lexicalQuery(query, organizationId, folderId, 41, documentId)))
      .catch(() => null),
    Promise.resolve(prisma.document.findMany({
      where: { ...where, OR: [{ id: { in: query.split(/\s+/).slice(0, 32) } }, { tags: { hasSome: terms } },
        ...terms.map(term => ({ name: { contains: term, mode: 'insensitive' as const } }))] },
      select: { id: true }, orderBy: { id: 'asc' }, take: 21,
    })).catch(() => null),
    dense(),
  ])
  signal?.throwIfAborted()
  if (textResult === null) notices.push('Full-text search was unavailable. Results may be incomplete.')
  if (metadataResult === null) notices.push('Metadata search was unavailable. Results may be incomplete.')
  const lexical = textResult ?? []
  const metadata = metadataResult ?? []
  const lexicalIds = [...new Set([...lexical.slice(0, 40), ...metadata.slice(0, 20)].map(row => row.id))]
  const denseIds = matches.map(row => row.documentId)
  const ids = [...new Set([...lexicalIds, ...denseIds])].filter(id => !documentId || id === documentId)
  // No surviving candidates during a failed lookup is not evidence of an empty vault.
  if (!ids.length && (textResult === null || metadataResult === null)) throw new Error('Document search unavailable')
  if (!ids.length) return empty
  const rows = await prisma.document.findMany({
    where: { ...where, id: { in: ids } },
    select: { id: true, name: true, extractedText: true, content: true, processing: true, mimeType: true, documentType: true },
  })
  const sources = await loadCurrentEvidence(organizationId, rows.filter(readableExtraction))
  if (rows.some(row => evidenceStatus(row) === 'PARTIAL'))
    notices.push('Some documents were only partially extracted. Relevant text may be missing.')
  const ranked = rankCandidates(query, sources, lexicalIds, denseIds, denseIds.length > 0)
  const proposed = []
  const chunks = new Map<string, string>()
  const seen = new Set<string>()
  for (const source of ranked) {
    // Dense similarity can nominate a source, never override the passage support check.
    const span = selectPassage(query, source)
    if (!span) continue
    const hit = matches.find(match => {
      const start = match.metadata.startChar
      return match.documentId === source.id && Number.isSafeInteger(start) && start >= 0 &&
        start <= span.start && start + match.chunkText.length >= span.end &&
        source.text.slice(start, start + match.chunkText.length) === match.chunkText
    })
    if (hit) chunks.set(span.id, hit.chunkId)
    if (seen.has(span.quote)) continue
    seen.add(span.quote)
    proposed.push(span)
    if (proposed.length >= limit) break
  }
  if (lexical.length > 40 || metadata.length > 20 || ranked.length > limit || matches.length === 24)
    notices.push('Showing selected passages from a limited set of ranked matches. Narrow the search for more detail.')
  const current = await recheckVaultEvidence(organizationId, scope, proposed.map(span => span.documentId))
  signal?.throwIfAborted()
  const verified = verifyEvidenceSpans(proposed, current)
  if (verified.length < proposed.length || sources.length < rows.length)
    notices.push('Some documents changed or lacked verified text and were excluded.')
  const citations: DocumentCitation[] = verified.map(span => ({
    type: 'document', documentId: span.documentId, documentName: span.title,
    completeText: span.start === 0 && sources.some(source => source.id === span.documentId && source.text.length === span.end),
    snippet: span.quote, revision: span.revision, spanId: span.id, start: span.start, end: span.end,
    ...(chunks.has(span.id) ? { chunkId: chunks.get(span.id) } : {}),
    ...(span.page === null ? {} : { pageNumber: span.page }),
    url: '/documents/' + encodeURIComponent(span.documentId),
  }))
  const documents = verified.map((span, index) => {
    const row = rows.find(item => item.id === span.documentId)!
    return { id: span.documentId, name: span.title, mimeType: row.mimeType, documentType: row.documentType,
      snippet: span.quote, url: citations[index].url }
  })
  return { documents, citations, notices }
}
