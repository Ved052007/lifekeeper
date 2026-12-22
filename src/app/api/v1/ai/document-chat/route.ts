import { randomUUID } from 'node:crypto'
import type { Prisma } from '@prisma/client'
import { auth } from '@clerk/nextjs/server'
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { evidenceAnswer, rankEvidence, verifyEvidenceSpans } from '@/lib/ai/vault-evidence'
import { readVaultEvidence, recheckVaultEvidence } from '@/lib/documents/vault-evidence-source'
import { prisma } from '@/lib/prisma'
import { checkRateLimit, rateLimitConfigs } from '@/lib/rate-limit'
import { readBoundedJson, RequestBodyError } from '@/lib/security/request-body'

const id = z.string().min(1).max(200)
const documentChatSchema = z.object({
  messages: z.array(z.object({
    role: z.enum(['user', 'assistant', 'system']),
    content: z.string().max(10_000),
  })).min(1).max(50),
  documentId: id.optional(),
  documentContext: z.discriminatedUnion('mode', [
    z.object({ mode: z.literal('all-documents') }),
    z.object({ mode: z.literal('current-folder'), folderId: id }),
    z.object({ mode: z.literal('selected-documents'), documentIds: z.array(id).min(1).max(100) }),
  ]).optional(),
  organizationId: id,
})

const privateHeaders = { 'Cache-Control': 'private, no-store' }

export async function POST(request: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: privateHeaders })
    const validation = documentChatSchema.safeParse(await readBoundedJson(request, 256 * 1024))
    if (!validation.success) {
      return NextResponse.json({ error: 'Invalid request data', details: validation.error.format() }, { status: 400, headers: privateHeaders })
    }

    const { messages, organizationId, documentContext, documentId } = validation.data
    const user = await prisma.user.findFirst({
      where: { clerkId: userId, organizationId, deletedAt: null },
      select: { id: true },
    })
    if (!user) return NextResponse.json({ error: 'Access denied to organization' }, { status: 403, headers: privateHeaders })
    const rateLimit = await checkRateLimit(request, rateLimitConfigs.ai, 'document-chat', user.id)
    if (!rateLimit.success) {
      return NextResponse.json({ error: 'Please try again later' }, { status: 429, headers: { ...privateHeaders, ...rateLimit.headers } })
    }

    const question = messages.findLast(message => message.role === 'user')?.content.trim()
    if (!question) return NextResponse.json({ error: 'A user question is required' }, { status: 400, headers: privateHeaders })
    const constraints: Prisma.DocumentWhereInput[] = []
    if (documentId) constraints.push({ id: documentId })
    if (documentContext?.mode === 'current-folder') constraints.push({ folderId: documentContext.folderId })
    if (documentContext?.mode === 'selected-documents') constraints.push({ id: { in: documentContext.documentIds } })
    const scope = constraints.length ? { AND: constraints } : {}
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(8_000)])
    const started = performance.now()
    const { sources, limited, incomplete } = await readVaultEvidence(organizationId, scope, question)
    signal.throwIfAborted()
    const proposed = rankEvidence(question, sources)
    const current = await recheckVaultEvidence(organizationId, scope, [...new Set(proposed.map(span => span.documentId))])
    signal.throwIfAborted()
    const spans = verifyEvidenceSpans(proposed, current)
    const citations = spans.map(span => ({
      spanId: span.id, digest: span.digest, revision: span.revision, documentId: span.documentId, page: span.page,
      title: span.title, content: span.quote, start_index: span.start, end_index: span.end, type: 'file',
      url: `/api/v1/documents/${encodeURIComponent(span.documentId)}/download`,
    }))
    return NextResponse.json({
      id: randomUUID(), role: 'assistant', model: 'vault-evidence',
      content: [
        evidenceAnswer(spans),
        limited ? 'Only the first 100 matching documents were checked. Narrow your search for more matches.' : '',
        incomplete || spans.length !== proposed.length
          ? 'Some document text was unavailable, incomplete or changed during this search.' : '',
      ].filter(Boolean).join('\n\n'),
      citations, abstained: spans.length === 0,
      usage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 },
      metadata: { latency: Math.round(performance.now() - started), provider: 'local', candidateLimitReached: limited },
    }, { headers: privateHeaders })
  } catch (error) {
    if (error instanceof RequestBodyError) return NextResponse.json({ error: error.message }, { status: error.status, headers: privateHeaders })
    if (error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
      return NextResponse.json({ error: 'Document lookup timed out' }, { status: 504, headers: privateHeaders })
    }
    console.error('Document chat request failed')
    return NextResponse.json({ error: 'Internal server error' }, { status: 500, headers: privateHeaders })
  }
}
