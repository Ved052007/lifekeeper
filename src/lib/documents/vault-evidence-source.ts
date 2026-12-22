import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { evidenceQuery, textDigest, type EvidenceSource } from '@/lib/ai/vault-evidence'
import { readSourcePages } from '@/lib/ai/services/document-chunker'
import { activeEvidence } from './policy-versions'
import { jsonObject, processingSnapshot } from './processing-state'

type EvidenceRow = {
  id: string
  name: string
  extractedText: string | null
  content: unknown
  processing?: unknown
}

export async function loadCurrentEvidence(organizationId: string, rows: EvidenceRow[], db: Prisma.TransactionClient = prisma): Promise<EvidenceSource[]> {
  const current = rows.map(row => {
    const generation = jsonObject(jsonObject(row.content).capture).generation
    const processing = processingSnapshot(row.processing)
    return { row, generation: typeof generation === 'string' ? generation : null, processing }
  })
  const captureIds = current.flatMap(({ generation, processing }) =>
    [generation, processing.capture === true ? processing.runId : null].filter((id): id is string => Boolean(id)))
  const captures = captureIds.length ? await db.documentCapture.findMany({
    where: { organizationId, id: { in: captureIds } },
    select: { id: true, documentId: true, state: true, sourceHash: true, textHash: true, evidence: true },
  }) : []
  const byId = new Map(captures.map(capture => [capture.id, capture]))
  return current.flatMap(({ row, generation, processing }) => {
    const text = row.extractedText
    if (!text?.trim()) return []
    const hash = textDigest(text)
    if (generation || processing.capture === true) {
      const capture = generation && byId.get(generation)
      const run = processing.runId && byId.get(processing.runId)
      if (run && run.id !== generation && run.documentId === row.id) return []
      if (!capture || capture.state !== 'DONE' || !capture.sourceHash || capture.documentId !== row.id || capture.textHash !== hash) return []
      return [{
        id: row.id, title: row.name, text, revision: `${generation}:${hash}`,
        pages: readSourcePages(jsonObject(capture.evidence).pages, text.length),
      }]
    }
    return [{ id: row.id, title: row.name, text, revision: `legacy:${hash}`, pages: [] }]
  })
}

// Legacy authored text can have no processing record. An explicit failed or
// in-progress state must never be treated as a completed extraction.
export function evidenceStatus(row: Pick<EvidenceRow, 'processing' | 'extractedText'>) {
  const metadata = jsonObject(row.processing)
  const state = metadata.currentStatus ?? metadata.status
  if (state == null) return row.extractedText ? 'COMPLETED' : 'QUEUED'
  return typeof state === 'string' ? state.toUpperCase() : 'FAILED'
}

export function readableExtraction(row: Pick<EvidenceRow, 'processing' | 'extractedText'>) {
  const status = evidenceStatus(row)
  return status === 'COMPLETED' || status === 'PARTIAL'
}

const fields = { id: true, name: true, extractedText: true, content: true, processing: true } as const
const maxCandidates = 100

export async function readVaultEvidence(organizationId: string, scope: Prisma.DocumentWhereInput, question: string) {
  const { terms, identifiers } = evidenceQuery(question)
  const lookup = identifiers.length ? identifiers : terms
  if (!lookup.length) return { sources: [], limited: false }
  const contains = lookup.flatMap(term => {
    const match = { contains: term, mode: 'insensitive' as const }
    return [{ name: match }, { extractedText: match }]
  })
  const rows = await prisma.document.findMany({
    where: { organizationId, ...activeEvidence, AND: [scope, { OR: contains }] },
    select: fields, orderBy: { id: 'asc' }, take: maxCandidates + 1,
  })
  const candidates = rows.slice(0, maxCandidates)
  const sources = await loadCurrentEvidence(organizationId, candidates.filter(readableExtraction))
  return {
    sources, limited: rows.length > maxCandidates,
    incomplete: sources.length !== candidates.length || candidates.some(row => evidenceStatus(row) === 'PARTIAL'),
  }
}

export async function recheckVaultEvidence(organizationId: string, scope: Prisma.DocumentWhereInput, ids: string[]) {
  if (!ids.length) return []
  const rows = await prisma.document.findMany({
    where: { organizationId, ...activeEvidence, id: { in: ids }, AND: [scope] },
    select: fields,
  })
  return loadCurrentEvidence(organizationId, rows.filter(readableExtraction))
}
