"use client"

import * as React from "react"
import { LifekeeperSidebar } from "@/components/navigation/lifekeeper-sidebar"
import { LifekeeperHeader } from "@/components/navigation/lifekeeper-header"
import { GlobalSearchDialog } from "@/components/navigation/global-search-dialog"
import { QuickUploadDialog } from "@/components/dashboard/quick-upload-dialog"

export interface LifekeeperShellProps {
  children: React.ReactNode
  breadcrumbs?: string[]
  storageFormatted?: string
  storagePercent?: number
  onDocumentUploaded?: () => void
}

export function LifekeeperShell({
  children,
  breadcrumbs = ["Lifekeeper", "Overview"],
  storageFormatted,
  storagePercent,
  onDocumentUploaded,
}: LifekeeperShellProps) {
  const [searchOpen, setSearchOpen] = React.useState(false)
  const [uploadOpen, setUploadOpen] = React.useState(false)

  return (
    <div className="flex min-h-screen bg-background text-foreground font-sans">
      {/* Sidebar (Desktop pinned + Mobile drawer) */}
      <LifekeeperSidebar
        storageFormatted={storageFormatted}
        storagePercent={storagePercent}
        onUploadClick={() => setUploadOpen(true)}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <LifekeeperHeader
          breadcrumbs={breadcrumbs}
          onSearchClick={() => setSearchOpen(true)}
          onUploadClick={() => setUploadOpen(true)}
        />

        <main className="flex-1 overflow-y-auto">
          {children}
        </main>
      </div>

      {/* Global Search Dialog (⌘K) */}
      <GlobalSearchDialog
        open={searchOpen}
        onOpenChange={setSearchOpen}
        onUploadClick={() => setUploadOpen(true)}
      />

      {/* Quick Upload Dialog */}
      <QuickUploadDialog
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        onSuccess={onDocumentUploaded}
      />
    </div>
  )
}
