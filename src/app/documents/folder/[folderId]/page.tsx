'use client'

import React, { Suspense } from 'react'
import { useParams } from 'next/navigation'
import { LifekeeperShell } from '@/components/layout/lifekeeper-shell'
import { VaultLibrary } from '@/components/documents/vault-library'

export default function FolderPage() {
  const params = useParams()
  const folderId = typeof params.folderId === 'string' ? params.folderId : null

  return (
    <LifekeeperShell breadcrumbs={['Lifekeeper', 'Document Vault', 'Folder']}>
      <div className="container max-w-7xl mx-auto py-6 px-4 sm:px-6">
        <Suspense fallback={<div className="py-16 text-center text-sm text-muted-foreground">Loading folder...</div>}>
          <VaultLibrary initialFolderId={folderId} />
        </Suspense>
      </div>
    </LifekeeperShell>
  )
}