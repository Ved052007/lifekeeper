import { LifekeeperShell } from '@/components/layout/lifekeeper-shell'
import { VaultLibrary } from '@/components/documents/vault-library'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'Document Vault | Lifekeeper',
  description: 'Your life, organized and understood. Securely store and access your essential personal, medical, financial, and legal records.',
}

export default function Documents() {
  return (
    <LifekeeperShell breadcrumbs={['Lifekeeper', 'Document Vault']}>
      <div className="container max-w-7xl mx-auto py-6 px-4 sm:px-6">
        <VaultLibrary />
      </div>
    </LifekeeperShell>
  )
}
