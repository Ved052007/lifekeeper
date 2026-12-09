"use client"

import * as React from "react"
import dynamic from "next/dynamic"
import { useQueryClient } from "@tanstack/react-query"
import { LifekeeperSidebar } from "@/components/navigation/lifekeeper-sidebar"
import { LifekeeperHeader } from "@/components/navigation/lifekeeper-header"
import {
  DASHBOARD_OVERVIEW_QUERY_KEY,
  useWorkspaceNavigation,
  type DashboardOverviewResponse,
} from "@/lib/queries/dashboard-overview"
import { RECORDS_SUMMARY_QUERY_KEY } from "@/lib/queries/records-summary"

const GlobalSearchDialog = dynamic(
  () =>
    import("@/components/navigation/global-search-dialog").then(
      (mod) => mod.GlobalSearchDialog
    ),
  { ssr: false }
)

const QuickUploadDialog = dynamic(
  () =>
    import("@/components/dashboard/quick-upload-dialog").then(
      (mod) => mod.QuickUploadDialog
    ),
  { ssr: false }
)

export interface LifekeeperShellProps {
  children: React.ReactNode
  breadcrumbs?: string[]
  storageFormatted?: string
  storagePercent?: number
  overview?: { data?: DashboardOverviewResponse; updatedAt: number }
  onDocumentUploaded?: () => void
  uploadOpen?: boolean
  onUploadOpenChange?: (open: boolean) => void
}

export function LifekeeperShell({
  children,
  breadcrumbs = ["Lifekeeper", "Overview"],
  storageFormatted,
  storagePercent,
  overview,
  onDocumentUploaded,
  uploadOpen: controlledUploadOpen,
  onUploadOpenChange,
}: LifekeeperShellProps) {
  const queryClient = useQueryClient()
  const navigation = useWorkspaceNavigation(!overview)
  const [searchOpen, setSearchOpen] = React.useState(false)
  const [searchLoaded, setSearchLoaded] = React.useState(false)
  const searchButtonRef = React.useRef<HTMLButtonElement>(null)
  const [internalUploadOpen, setInternalUploadOpen] = React.useState(false)

  const openSearch = React.useCallback(() => {
    setSearchLoaded(true)
    setSearchOpen(true)
  }, [])

  const isUploadOpen = controlledUploadOpen ?? internalUploadOpen
  const setUploadOpen = React.useCallback(
    (open: boolean) => {
      if (onUploadOpenChange) {
        onUploadOpenChange(open)
      } else {
        setInternalUploadOpen(open)
      }
    },
    [onUploadOpenChange]
  )

  // Global ⌘K / Ctrl+K shortcut registered here so GlobalSearchDialog stays code-split until opened
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k" && !document.querySelector('[aria-modal="true"], [role="dialog"][data-state="open"]')) {
        e.preventDefault()
        openSearch()
      }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [openSearch])

  const handleUploadSuccess = React.useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: DASHBOARD_OVERVIEW_QUERY_KEY })
    void queryClient.invalidateQueries({ queryKey: ['vault-documents'] })
    void queryClient.invalidateQueries({ queryKey: ['vault-folders'] })
    void queryClient.invalidateQueries({ queryKey: RECORDS_SUMMARY_QUERY_KEY })
    onDocumentUploaded?.()
  }, [queryClient, onDocumentUploaded])

  const storage = overview ? overview.data?.overviewStats : navigation.data
  const upcomingActivity = overview ? overview.data?.upcomingActivity : navigation.data?.upcomingActivity

  return (
    <div className="archive-app flex min-h-dvh w-full bg-background text-foreground font-sans">
      <a href="#workspace-content" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-2 focus:z-[60] focus:rounded-md focus:bg-card focus:px-4 focus:py-2">Skip to content</a>
      <LifekeeperSidebar
        storageFormatted={storageFormatted ?? storage?.vaultStorageFormatted}
        storagePercent={storagePercent ?? storage?.vaultStoragePercent}
      />

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col min-w-0">
        <LifekeeperHeader
          breadcrumbs={breadcrumbs}
          onSearchClick={openSearch}
          searchButtonRef={searchButtonRef}
          onUploadClick={() => setUploadOpen(true)}
          upcomingActivity={upcomingActivity}
          updatedAt={overview?.updatedAt ?? navigation.dataUpdatedAt}
        />

        <main id="workspace-content" tabIndex={-1} className="min-w-0 flex-1 scroll-mt-14">
          {children}
        </main>
      </div>

      {/* Global Search Dialog (⌘K) - lazy loaded on first open */}
      {searchLoaded && (
        <GlobalSearchDialog
          open={searchOpen}
          onOpenChange={setSearchOpen}
          onUploadClick={() => setUploadOpen(true)}
          restoreFocus={() => searchButtonRef.current?.focus()}
        />
      )}

      {/* Quick Upload Dialog - lazy loaded on first open */}
      {isUploadOpen && (
        <QuickUploadDialog
          open={isUploadOpen}
          onOpenChange={setUploadOpen}
          onSuccess={handleUploadSuccess}
        />
      )}
    </div>
  )
}
