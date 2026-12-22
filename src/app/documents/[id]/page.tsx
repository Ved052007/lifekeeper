import { LifekeeperShell } from '@/components/layout/lifekeeper-shell'
import { VaultDocumentDetail } from '@/components/documents/vault-document-detail'
import { prisma } from '@/lib/db'
import { serializeDocument } from '@/lib/documents/document-response'
import { getCurrentUser } from '@/lib/auth'
import { loadCurrentEvidence } from '@/lib/documents/vault-evidence-source'
import { makeEvidenceSpan, type EvidenceSpan } from '@/lib/ai/vault-evidence'

export const dynamic = 'force-dynamic'

export default async function DocumentDetailsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const { id } = await params
  const { span, start, end } = await searchParams
  const requested = span !== undefined || start !== undefined || end !== undefined
  let passage: EvidenceSpan | null | undefined = requested ? null : undefined

  let documentData = null
  try {
    const user = await getCurrentUser()
    if (user && user.organizationId) {
      const rawDoc = await prisma.document.findFirst({
        where: {
          id,
          organizationId: user.organizationId,
          deletedAt: null,
        },
        include: {
          folder: {
            select: { id: true, name: true, color: true },
          },
          uploadedBy: {
            select: { id: true, firstName: true, lastName: true, email: true },
          },
          asset: {
            select: { id: true, name: true, category: true, estimatedValue: true },
          },
          lifeReminders: {
            select: { id: true, title: true, dueDate: true, status: true, priority: true },
          },
        },
      })

      if (rawDoc) {
        documentData = serializeDocument(rawDoc)
        if (typeof span === 'string' && /^[a-f0-9]{64}$/.test(span) &&
            typeof start === 'string' && /^\d{1,10}$/.test(start) &&
            typeof end === 'string' && /^\d{1,10}$/.test(end) &&
            rawDoc.workflowStatus !== 'ARCHIVED' && rawDoc.workflowStatus !== 'REJECTED') {
          const from = Number(start)
          const to = Number(end)
          if (from < to && to - from <= 600 && to <= (rawDoc.extractedText?.length ?? 0)) {
            const [source] = await loadCurrentEvidence(user.organizationId, [rawDoc])
            if (source) {
              const current = makeEvidenceSpan(source, from, to)
              if (current.digest === span) passage = current
            }
          }
        }
      }
    }
  } catch {
    console.error('Document detail or citation lookup failed')
  }

  return (
    <LifekeeperShell breadcrumbs={['Lifekeeper', 'Document Vault', 'Document Detail']}>
      <div className="container max-w-7xl mx-auto py-6 px-4 sm:px-6">
        <VaultDocumentDetail key={`${id}:${documentData?.updatedAt}:${passage?.id ?? String(passage)}`}
          documentId={id} initialDocument={documentData} passage={passage} />
      </div>
    </LifekeeperShell>
  )
}
