'use client'

import React, { useState, useEffect, useMemo, useCallback } from 'react'
import Link from 'next/link'
import {
  Upload,
  FolderPlus,
  LayoutGrid,
  List,
  Search,
  Filter,
  ArrowUpDown,
  Folder as FolderIcon,
  FolderOpen,
  Archive,
  RotateCcw,
  Plus,
  Trash2,
  Clock,
  Sparkles,
  ChevronRight,
  X,
  Loader2,
  FileText,
  FileCheck2,
  SlidersHorizontal
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { EmptyState } from '@/components/ui/empty-state'
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog'
import { VaultDocumentCard, DocumentItem } from './vault-document-card'
import { VaultDocumentTable } from './vault-document-table'
import { VaultUploadDialog, FolderOption } from './vault-upload-dialog'
import {
  CreateFolderDialog,
  RenameFolderDialog,
  DeleteFolderDialog,
  MoveDocumentDialog,
} from './vault-folder-dialogs'
import { VaultEditModal } from './vault-edit-modal'

const CATEGORIES = [
  { id: 'ALL', label: 'All Documents' },
  { id: 'INSURANCE', label: 'Insurance' },
  { id: 'HEALTH_MEDICAL', label: 'Health & Medical' },
  { id: 'LEGAL_ESTATE', label: 'Legal & Estate' },
  { id: 'TAXES_FINANCE', label: 'Taxes & Finance' },
  { id: 'FAMILY_IDENTITY', label: 'Family & Identity' },
  { id: 'PROPERTY_VEHICLE', label: 'Property & Vehicle' },
  { id: 'RECEIPTS_WARRANTIES', label: 'Receipts & Warranties' },
  { id: 'EMPLOYMENT_CAREER', label: 'Employment' },
  { id: 'OTHER', label: 'General / Other' },
]

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest Added' },
  { value: 'oldest', label: 'Oldest Added' },
  { value: 'name_asc', label: 'Name (A to Z)' },
  { value: 'name_desc', label: 'Name (Z to A)' },
  { value: 'size_desc', label: 'Size (Largest)' },
  { value: 'size_asc', label: 'Size (Smallest)' },
]

export function VaultLibrary() {
  // State
  const [documents, setDocuments] = useState<DocumentItem[]>([])
  const [folders, setFolders] = useState<FolderOption[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Filters & Controls
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('ALL')
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null)
  const [selectedTag, setSelectedTag] = useState<string | null>(null)
  const [sortOption, setSortOption] = useState('newest')
  const [showArchived, setShowArchived] = useState(false)

  // Pagination & Debounced Search
  const [debouncedSearch, setDebouncedSearch] = useState(searchQuery)
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [totalCount, setTotalCount] = useState(0)

  // Dialog states
  const [isUploadOpen, setIsUploadOpen] = useState(false)
  const [isCreateFolderOpen, setIsCreateFolderOpen] = useState(false)
  const [folderToRename, setFolderToRename] = useState<FolderOption | null>(null)
  const [folderToDelete, setFolderToDelete] = useState<FolderOption | null>(null)
  const [docToMove, setDocToMove] = useState<DocumentItem | null>(null)
  const [docToEdit, setDocToEdit] = useState<DocumentItem | null>(null)
  const [docToDelete, setDocToDelete] = useState<DocumentItem | null>(null)

  // Debounce search query changes
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery)
      setCurrentPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [searchQuery])

  // Reset pagination on filter changes
  useEffect(() => {
    setCurrentPage(1)
  }, [showArchived, selectedFolderId, selectedCategory, selectedTag, sortOption])

  // Fetch Folders
  const loadFolders = useCallback(async () => {
    try {
      const res = await fetch('/api/v1/folders?flat=true')
      if (res.ok) {
        const data = await res.json()
        const fetched = data.folders || []
        setFolders(fetched.map((f: any) => ({ id: f.id, name: f.name, color: f.color })))
      }
    } catch (err) {
      console.warn('Failed to load folders:', err)
    }
  }, [])

  // Fetch Documents
  const loadDocuments = useCallback(async () => {
    setIsLoading(true)
    setError(null)

    try {
      const params = new URLSearchParams()
      if (showArchived) {
        params.set('includeDeleted', 'true')
        params.set('workflowStatus', 'ARCHIVED')
      }
      if (selectedFolderId) {
        params.set('folderId', selectedFolderId)
      }
      if (selectedCategory !== 'ALL') {
        params.set('category', selectedCategory)
      }
      if (selectedTag) {
        params.set('tag', selectedTag)
      }
      if (debouncedSearch.trim()) {
        params.set('search', debouncedSearch.trim())
      }
      params.set('sort', sortOption)
      params.set('page', String(currentPage))
      params.set('limit', '24')

      const res = await fetch(`/api/v1/documents?${params.toString()}`)
      if (!res.ok) {
        if (res.status === 401) {
          // Unauthenticated state: return empty list gracefully
          setDocuments([])
          setTotalCount(0)
          setTotalPages(1)
          return
        }
        throw new Error(`Failed to load documents (${res.status})`)
      }

      const data = await res.json()
      setDocuments(data.documents || [])
      setTotalCount(data.total ?? data.documents?.length ?? 0)
      setTotalPages(data.totalPages ?? 1)
    } catch (err: any) {
      console.error('Error fetching documents:', err)
      setError(err.message || 'Unable to load vault documents')
    } finally {
      setIsLoading(false)
    }
  }, [showArchived, selectedFolderId, selectedCategory, selectedTag, debouncedSearch, sortOption, currentPage])

  useEffect(() => {
    loadFolders()
  }, [loadFolders])

  useEffect(() => {
    loadDocuments()
  }, [loadDocuments])

  // Collect all unique tags for filter dropdown
  const allTags = useMemo(() => {
    const tagSet = new Set<string>()
    documents.forEach((d) => {
      if (Array.isArray(d.tags)) {
        d.tags.forEach((t) => tagSet.add(t))
      }
    })
    return Array.from(tagSet)
  }, [documents])

  // Filtered & Recently Uploaded
  const recentDocuments = useMemo(() => {
    if (showArchived) return []
    return [...documents]
      .sort((a, b) => new Date(b.createdAt || b.uploadDate).getTime() - new Date(a.createdAt || a.uploadDate).getTime())
      .slice(0, 4)
  }, [documents, showArchived])

  // Active folder name
  const activeFolder = useMemo(() => {
    if (!selectedFolderId) return null
    return folders.find((f) => f.id === selectedFolderId) || null
  }, [selectedFolderId, folders])

  // CRUD Handlers
  const handleArchive = async (doc: DocumentItem) => {
    try {
      const res = await fetch(`/api/v1/documents/${doc.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workflowStatus: 'ARCHIVED' }),
      })
      if (res.ok) {
        loadDocuments()
      }
    } catch (err) {
      console.error('Failed to archive document:', err)
    }
  }

  const handleRestore = async (doc: DocumentItem) => {
    try {
      const res = await fetch(`/api/v1/documents/${doc.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ restore: true, workflowStatus: 'DRAFT' }),
      })
      if (res.ok) {
        loadDocuments()
      }
    } catch (err) {
      console.error('Failed to restore document:', err)
    }
  }

  const handlePermanentDelete = async () => {
    if (!docToDelete) return
    try {
      const res = await fetch(`/api/v1/documents/${docToDelete.id}?permanent=true`, {
        method: 'DELETE',
      })
      if (res.ok) {
        setDocToDelete(null)
        loadDocuments()
      }
    } catch (err) {
      console.error('Failed to delete document permanently:', err)
    }
  }

  return (
    <div className="space-y-6">
      {/* 1. Header & Top Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-warm-border">
        <div>
          <div className="flex items-center space-x-2">
            <h1 className="font-serif text-3xl font-bold text-warm-ink tracking-tight">
              {showArchived ? 'Vault Archive & Trash' : 'Document Vault'}
            </h1>
            <Badge variant="outline" className="bg-sage/40 text-forest border-sage font-mono text-xs">
              {totalCount} {totalCount === 1 ? 'file' : 'files'}
            </Badge>
          </div>
          <p className="text-sm text-warm-ink/70 mt-1">
            {showArchived
              ? 'Archived documents and files pending deletion. Restore anytime.'
              : 'Your life, organized and understood. Securely indexed and encrypted.'}
          </p>
        </div>

        <div className="flex items-center space-x-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowArchived(!showArchived)}
            className={`border-warm-border text-xs ${
              showArchived ? 'bg-forest text-warm-white hover:bg-forest/90' : 'text-warm-ink hover:bg-warm-light'
            }`}
          >
            <Archive className="mr-1.5 h-3.5 w-3.5" />
            {showArchived ? 'Back to Active Vault' : 'View Archive'}
          </Button>

          {!showArchived && (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsCreateFolderOpen(true)}
                className="border-warm-border text-warm-ink text-xs hover:bg-warm-light"
              >
                <FolderPlus className="mr-1.5 h-3.5 w-3.5 text-forest" />
                New Folder
              </Button>

              <Button
                size="sm"
                onClick={() => setIsUploadOpen(true)}
                className="bg-forest text-warm-white text-xs hover:bg-forest/90 shadow-sm"
              >
                <Upload className="mr-1.5 h-3.5 w-3.5" />
                Upload Document
              </Button>
            </>
          )}
        </div>
      </div>

      {/* 2. Folder Navigation Shelf */}
      {!showArchived && (
        <div className="bg-white border border-warm-border rounded-xl p-3.5 shadow-sm">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-xs font-semibold uppercase tracking-wider text-warm-ink/60 flex items-center space-x-1.5">
              <FolderIcon className="h-3.5 w-3.5 text-forest" />
              <span>Folders</span>
            </span>
            {activeFolder && (
              <div className="flex items-center space-x-2 text-xs">
                <button
                  type="button"
                  onClick={() => setFolderToRename(activeFolder)}
                  className="text-warm-ink/70 hover:text-forest transition-colors"
                >
                  Rename
                </button>
                <span className="text-warm-border">|</span>
                <button
                  type="button"
                  onClick={() => setFolderToDelete(activeFolder)}
                  className="text-rose-600 hover:text-rose-700 transition-colors"
                >
                  Delete
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
            {/* All / Root button */}
            <button
              type="button"
              onClick={() => setSelectedFolderId(null)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center space-x-2 transition-colors whitespace-nowrap shrink-0 ${
                selectedFolderId === null
                  ? 'bg-forest text-warm-white shadow-sm'
                  : 'bg-warm-light/60 text-warm-ink hover:bg-warm-light border border-warm-border/60'
              }`}
            >
              <FolderOpen className="h-3.5 w-3.5" />
              <span>All Documents</span>
            </button>

            {/* Folder pills */}
            {folders.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setSelectedFolderId(selectedFolderId === f.id ? null : f.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center space-x-2 transition-colors whitespace-nowrap shrink-0 border ${
                  selectedFolderId === f.id
                    ? 'bg-sage text-forest border-forest/30 font-semibold shadow-sm'
                    : 'bg-white text-warm-ink hover:bg-warm-light border-warm-border'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: f.color || '#47634F' }}
                />
                <span>{f.name}</span>
              </button>
            ))}

            {folders.length === 0 && (
              <span className="text-xs text-warm-ink/50 italic py-1">No custom folders yet</span>
            )}
          </div>
        </div>
      )}

      {/* 3. Recently Uploaded Shelf (Only on root/all view and when documents exist) */}
      {!showArchived && !selectedFolderId && selectedCategory === 'ALL' && recentDocuments.length > 0 && !searchQuery && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg font-semibold text-warm-ink flex items-center space-x-2">
              <Clock className="h-4 w-4 text-forest" />
              <span>Recently Uploaded</span>
            </h2>
            <span className="text-xs text-warm-ink/60">Quick access to latest files</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {recentDocuments.map((doc) => (
              <VaultDocumentCard
                key={`recent-${doc.id}`}
                document={doc}
                onPreview={() => {}}
                onEdit={setDocToEdit}
                onMove={setDocToMove}
                onArchive={handleArchive}
                onRestore={handleRestore}
                onDelete={setDocToDelete}
              />
            ))}
          </div>
        </div>
      )}

      {/* 4. Toolbar: Search, Category Filter Pills, Tag Filter, Sorting, View Toggle */}
      <div className="space-y-3">
        {/* Top search & sorting row */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* Search input */}
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-warm-ink/50" />
            <Input
              type="text"
              placeholder="Search documents by name, content, or notes..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 pr-8 bg-white border-warm-border text-sm"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-warm-ink/40 hover:text-warm-ink"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Sort & View Mode Controls */}
          <div className="flex items-center space-x-2">
            {/* Tag filter selector if tags exist */}
            {allTags.length > 0 && (
              <select
                value={selectedTag || ''}
                onChange={(e) => setSelectedTag(e.target.value || null)}
                className="px-2.5 py-1.5 bg-white border border-warm-border rounded-lg text-xs text-warm-ink focus:outline-none focus:ring-1 focus:ring-forest"
              >
                <option value="">All Tags</option>
                {allTags.map((t) => (
                  <option key={t} value={t}>
                    #{t}
                  </option>
                ))}
              </select>
            )}

            {/* Sort Dropdown */}
            <select
              value={sortOption}
              onChange={(e) => setSortOption(e.target.value)}
              className="px-2.5 py-1.5 bg-white border border-warm-border rounded-lg text-xs text-warm-ink focus:outline-none focus:ring-1 focus:ring-forest"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            {/* Grid vs List toggle */}
            <div className="flex items-center border border-warm-border rounded-lg bg-white p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded-md transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-forest text-warm-white shadow-xs'
                    : 'text-warm-ink/60 hover:text-warm-ink'
                }`}
                title="Grid View"
                aria-label="Grid View"
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`p-1.5 rounded-md transition-colors ${
                  viewMode === 'list'
                    ? 'bg-forest text-warm-white shadow-xs'
                    : 'text-warm-ink/60 hover:text-warm-ink'
                }`}
                title="List View"
                aria-label="List View"
              >
                <List className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Category Pills Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap transition-colors shrink-0 ${
                selectedCategory === cat.id
                  ? 'bg-forest text-warm-white shadow-xs'
                  : 'bg-white text-warm-ink/80 hover:bg-warm-light hover:text-warm-ink border border-warm-border'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* 5. Documents Grid / List Container */}
      {isLoading ? (
        <div className="py-20 flex flex-col items-center justify-center space-y-3">
          <Loader2 className="h-8 w-8 animate-spin text-forest" />
          <p className="text-sm text-warm-ink/60">Opening secure document vault...</p>
        </div>
      ) : error ? (
        <EmptyState
          title="Unable to load documents"
          description={error}
          actionLabel="Retry"
          onAction={loadDocuments}
          variant="card"
        />
      ) : documents.length === 0 ? (
        <div className="bg-white border border-warm-border rounded-2xl p-10 text-center shadow-sm">
          <div className="w-14 h-14 rounded-full bg-sage/40 flex items-center justify-center text-forest mx-auto mb-4">
            <FileText className="h-7 w-7" />
          </div>
          <h3 className="font-serif text-xl font-semibold text-warm-ink mb-1">
            {showArchived
              ? 'Archive is empty'
              : searchQuery || selectedCategory !== 'ALL' || selectedFolderId
              ? 'No matching documents found'
              : 'Your vault is waiting'}
          </h3>
          <p className="text-sm text-warm-ink/70 max-w-md mx-auto mb-6">
            {showArchived
              ? 'No archived documents in your vault trash.'
              : searchQuery || selectedCategory !== 'ALL' || selectedFolderId
              ? 'Try resetting your category or search query to find what you are looking for.'
              : 'Upload your auto insurance, deed, passport, health record, or warranties to keep them organized and accessible.'}
          </p>
          {!showArchived && (
            <div className="flex items-center justify-center space-x-3">
              {(searchQuery || selectedCategory !== 'ALL' || selectedFolderId) && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSearchQuery('')
                    setSelectedCategory('ALL')
                    setSelectedFolderId(null)
                    setSelectedTag(null)
                  }}
                  className="border-warm-border text-warm-ink"
                >
                  Clear Filters
                </Button>
              )}
              <Button
                size="sm"
                onClick={() => setIsUploadOpen(true)}
                className="bg-forest text-warm-white hover:bg-forest/90"
              >
                <Upload className="mr-1.5 h-3.5 w-3.5" />
                Upload First Document
              </Button>
            </div>
          )}
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {documents.map((doc) => (
            <VaultDocumentCard
              key={doc.id}
              document={doc}
              onPreview={() => {}}
              onEdit={setDocToEdit}
              onMove={setDocToMove}
              onArchive={handleArchive}
              onRestore={handleRestore}
              onDelete={setDocToDelete}
            />
          ))}
        </div>
      ) : (
        <VaultDocumentTable
          documents={documents}
          onEdit={setDocToEdit}
          onMove={setDocToMove}
          onArchive={handleArchive}
          onRestore={handleRestore}
          onDelete={setDocToDelete}
        />
      )}

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="flex flex-col sm:flex-row items-center justify-between border-t border-border pt-4 gap-3 text-xs text-muted-foreground">
          <div>
            Showing page <strong className="text-foreground">{currentPage}</strong> of{' '}
            <strong className="text-foreground">{totalPages}</strong> ({totalCount} total documents)
          </div>
          <div className="flex items-center space-x-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage <= 1 || isLoading}
              className="h-8 text-xs px-3"
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage >= totalPages || isLoading}
              className="h-8 text-xs px-3"
            >
              Next
            </Button>
          </div>
        </div>
      )}

      {/* 6. Dialog Modals */}
      {/* Upload Dialog */}
      <VaultUploadDialog
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        onUploadSuccess={() => {
          loadDocuments()
        }}
        folders={folders}
        currentFolderId={selectedFolderId}
      />

      {/* Create Folder Dialog */}
      <CreateFolderDialog
        isOpen={isCreateFolderOpen}
        onClose={() => setIsCreateFolderOpen(false)}
        onSuccess={() => {
          loadFolders()
        }}
      />

      {/* Rename Folder Dialog */}
      <RenameFolderDialog
        isOpen={!!folderToRename}
        onClose={() => setFolderToRename(null)}
        folder={folderToRename}
        onSuccess={() => {
          loadFolders()
          loadDocuments()
        }}
      />

      {/* Delete Folder Dialog */}
      <DeleteFolderDialog
        isOpen={!!folderToDelete}
        onClose={() => setFolderToDelete(null)}
        folder={folderToDelete}
        onSuccess={() => {
          if (selectedFolderId === folderToDelete?.id) {
            setSelectedFolderId(null)
          }
          loadFolders()
          loadDocuments()
        }}
      />

      {/* Move Document Dialog */}
      <MoveDocumentDialog
        isOpen={!!docToMove}
        onClose={() => setDocToMove(null)}
        document={docToMove}
        folders={folders}
        onSuccess={() => {
          loadDocuments()
        }}
      />

      {/* Edit Document Metadata Dialog */}
      <VaultEditModal
        isOpen={!!docToEdit}
        onClose={() => setDocToEdit(null)}
        document={docToEdit}
        onSuccess={() => {
          loadDocuments()
        }}
      />

      {/* Permanent Delete Confirmation Dialog */}
      <ConfirmationDialog
        open={!!docToDelete}
        onOpenChange={(open) => !open && setDocToDelete(null)}
        onConfirm={handlePermanentDelete}
        title="Permanently Delete Document?"
        description={`This will permanently remove "${docToDelete?.name}" from your vault and storage. This action cannot be undone.`}
        confirmLabel="Delete Document"
        variant="destructive"
      />
    </div>
  )
}
