import { LifekeeperShell } from '@/components/layout/lifekeeper-shell'
import { VaultDocumentDetail } from '@/components/documents/vault-document-detail'
import { prisma } from '@/lib/db'
import { serializeDocument } from '@/lib/documents/document-response'
import { getCurrentUser } from '@/lib/auth'

export const dynamic = 'force-dynamic'

export default async function DocumentDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params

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
        documentData = serializeDocument(rawDoc as any)
      }
    }
  } catch (err) {
    console.error('Error fetching document for detail page:', err)
  }

  return (
    <LifekeeperShell breadcrumbs={['Lifekeeper', 'Document Vault', 'Document Detail']}>
      <div className="container max-w-7xl mx-auto py-6 px-4 sm:px-6">
        <VaultDocumentDetail documentId={id} initialDocument={documentData} />
      </div>
    </LifekeeperShell>
  )
}
