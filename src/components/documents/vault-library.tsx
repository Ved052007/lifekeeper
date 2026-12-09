'use client'

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import Image from 'next/image'
import { useSearchParams } from 'next/navigation'
import { useAuth } from '@clerk/nextjs'
import {
  Upload,
  FolderPlus,
  LayoutGrid,
  List,
  Search,
  Folder as FolderIcon,
  FolderOpen,
  Archive,
  X,
  Loader2,
  FileText,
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
import { FileViewerModal } from './file-viewer-modal'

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

const VALID_CATEGORY_IDS = new Set(CATEGORIES.map((c) => c.id))

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest Added' },
  { value: 'oldest', label: 'Oldest Added' },
  { value: 'name_asc', label: 'Name (A to Z)' },
  { value: 'name_desc', label: 'Name (Z to A)' },
  { value: 'size_desc', label: 'Size (Largest)' },
  { value: 'size_asc', label: 'Size (Smallest)' },
]

export interface VaultLibraryProps {
  initialFolderId?: string | null
}

export function VaultLibrary({ initialFolderId = null }: VaultLibraryProps) {
  const { isLoaded, isSignedIn } = useAuth()
  const searchParams = useSearchParams()
  const rawCategoryParam = searchParams.get('category')
  const urlCategory =
    rawCategoryParam && VALID_CATEGORY_IDS.has(rawCategoryParam)
      ? rawCategoryParam
      : 'ALL'
  const urlFolderId = searchParams.get('folderId') ?? initialFolderId

  // State
  const [documents, setDocuments] = useState<DocumentItem[]>([])
  const [folders, setFolders] = useState<FolderOption[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Filters & Controls
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('list')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState(urlCategory)
  const [prevUrlCategory, setPrevUrlCategory] = useState(urlCategory)
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(urlFolderId)
  const [prevUrlFolderId, setPrevUrlFolderId] = useState<string | null>(urlFolderId)
  const [selectedTag, setSelectedTag] = useState<string | null>(null)
  const [sortOption, setSortOption] = useState('newest')
  const [showArchived, setShowArchived] = useState(false)
  const hasFilters = Boolean(searchQuery || selectedCategory !== 'ALL' || selectedFolderId || selectedTag)
  const [prevSignedIn, setPrevSignedIn] = useState<boolean | null>(null)

  // Pagination & Debounced Search
  const [debouncedSearch, setDebouncedSearch] = useState(searchQuery)
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [totalCount, setTotalCount] = useState(0)

  // Sync URL query parameters and auth state without calling setState inside useEffect
  if (urlCategory !== prevUrlCategory) {
    setPrevUrlCategory(urlCategory)
    setSelectedCategory(urlCategory)
    setCurrentPage(1)
  }
  if (urlFolderId !== prevUrlFolderId) {
    setPrevUrlFolderId(urlFolderId)
    setSelectedFolderId(urlFolderId)
    setCurrentPage(1)
  }
  if (isLoaded && Boolean(isSignedIn) !== prevSignedIn) {
    setPrevSignedIn(Boolean(isSignedIn))
    if (!isSignedIn) {
      setDocuments([])
      setFolders([])
      setTotalCount(0)
      setTotalPages(1)
      setError(null)
      setIsLoading(false)
    } else {
      setIsLoading(true)
    }
  }

  // Dialog states
  const [isUploadOpen, setIsUploadOpen] = useState(false)
  const [isCreateFolderOpen, setIsCreateFolderOpen] = useState(false)
  const [folderToRename, setFolderToRename] = useState<FolderOption | null>(null)
  const [folderToDelete, setFolderToDelete] = useState<FolderOption | null>(null)
  const [docToMove, setDocToMove] = useState<DocumentItem | null>(null)
  const [docToEdit, setDocToEdit] = useState<DocumentItem | null>(null)
  const [docToDelete, setDocToDelete] = useState<DocumentItem | null>(null)
  const [docToPreview, setDocToPreview] = useState<DocumentItem | null>(null)
  const previewTrigger = useRef<HTMLElement | null>(null)
  const searchField = useRef<HTMLInputElement>(null)

  function openPreview(row: DocumentItem) {
    previewTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setDocToPreview(row)
  }

  // Debounce search query changes
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery)
      setCurrentPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [searchQuery])

  // Fetch Folders
  const fetchFoldersData = useCallback(async () => {
    try {
      const res = await fetch('/api/v1/folders?flat=true')
      if (res.ok) {
        const data = await res.json()
        const fetched = data.folders || []
        return fetched.map((f: any) => ({ id: f.id, name: f.name, color: f.color }))
      }
    } catch (err) {
      console.warn('Failed to load folders:', err)
    }
    return null
  }, [])

  const loadFolders = async () => {
    const mapped = await fetchFoldersData()
    if (mapped) {
      setFolders(mapped)
    }
  }

  // Fetch Documents
  const loadDocuments = async () => {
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
  }

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return
    let active = true
    fetchFoldersData().then((mapped) => {
      if (active && mapped) setFolders(mapped)
    })
    return () => {
      active = false
    }
  }, [fetchFoldersData, isLoaded, isSignedIn])

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return

    let active = true
    const params = new URLSearchParams()
    if (showArchived) {
      params.set('includeDeleted', 'true')
      params.set('workflowStatus', 'ARCHIVED')
    }
    if (selectedFolderId) params.set('folderId', selectedFolderId)
    if (selectedCategory !== 'ALL') params.set('category', selectedCategory)
    if (selectedTag) params.set('tag', selectedTag)
    if (debouncedSearch.trim()) params.set('search', debouncedSearch.trim())
    params.set('sort', sortOption)
    params.set('page', String(currentPage))
    params.set('limit', '24')

    fetch(`/api/v1/documents?${params.toString()}`)
      .then(async (res) => {
        if (!active) return
        if (!res.ok) {
          if (res.status === 401) {
            setDocuments([])
            setTotalCount(0)
            setTotalPages(1)
            setError(null)
            return
          }
          throw new Error(`Failed to load documents (${res.status})`)
        }
        const data = await res.json()
        if (!active) return
        setError(null)
        setDocuments(data.documents || [])
        setTotalCount(data.total ?? data.documents?.length ?? 0)
        setTotalPages(data.totalPages ?? 1)
      })
      .catch((err: any) => {
        if (!active) return
        console.error('Error fetching documents:', err)
        setError(err.message || 'Unable to load vault documents')
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => {
      active = false
    }
  }, [isLoaded, isSignedIn, showArchived, selectedFolderId, selectedCategory, selectedTag, debouncedSearch, sortOption, currentPage])

  // Filter setters that reset pagination cleanly without triggering cascading effects
  const handleToggleArchived = () => {
    if (isSignedIn) setIsLoading(true)
    setCurrentPage(1)
    setShowArchived((prev) => !prev)
  }

  const handleFolderChange = (nextFolderId: string | null) => {
    if (isSignedIn) setIsLoading(true)
    setCurrentPage(1)
    setSelectedFolderId(nextFolderId)
  }

  const handleCategoryChange = (nextCategory: string) => {
    if (isSignedIn) setIsLoading(true)
    setCurrentPage(1)
    setSelectedCategory(nextCategory)
  }

  const handleTagChange = (nextTag: string | null) => {
    if (isSignedIn) setIsLoading(true)
    setCurrentPage(1)
    setSelectedTag(nextTag)
  }

  const handleSortChange = (nextSort: string) => {
    if (isSignedIn) setIsLoading(true)
    setCurrentPage(1)
    setSortOption(nextSort)
  }

  const handleClearFilters = () => {
    if (isSignedIn) setIsLoading(true)
    setSearchQuery('')
    setSelectedCategory('ALL')
    setSelectedFolderId(null)
    setSelectedTag(null)
    setCurrentPage(1)
  }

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
        setIsLoading(true)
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
        setIsLoading(true)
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
        setIsLoading(true)
        loadDocuments()
      }
    } catch (err) {
      console.error('Failed to delete document permanently:', err)
    }
  }

  return (
    <div className="space-y-6">
      {/* 1. Header & Top Action Bar */}
      <div className="archive-page-heading">
        <div>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h1 className="font-serif text-3xl font-normal text-foreground tracking-tight">
              {showArchived ? 'Vault Archive & Trash' : 'Document Vault'}
            </h1>
            <span className="text-xs font-mono text-muted-foreground tabular-nums">
              {totalCount} {totalCount === 1 ? 'file' : 'files'}
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            {showArchived
              ? 'Archived documents and files pending deletion. Restore anytime.'
              : 'Find and manage the files in your vault.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleToggleArchived}
            className={`border-border text-xs h-9 ${
              showArchived ? 'bg-forest text-forest-foreground hover:bg-forest/90 border-forest' : 'bg-card text-foreground hover:bg-muted'
            }`}
          >
            <Archive className="mr-1.5 h-3.5 w-3.5" />
            {showArchived ? 'Back to Active Vault' : 'Archive'}
          </Button>

          {!showArchived && (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsCreateFolderOpen(true)}
                className="border-border bg-card text-foreground text-xs h-9 hover:bg-muted"
              >
                <FolderPlus className="mr-1.5 h-3.5 w-3.5 text-forest" />
                New Folder
              </Button>

              <Button
                variant="forest"
                size="sm"
                onClick={() => setIsUploadOpen(true)}
                className="text-xs h-9 shadow-subtle"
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
        <div className="bg-card border border-border rounded-xl p-3.5 shadow-subtle">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center space-x-1.5">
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
            <button
              type="button"
              onClick={() => handleFolderChange(null)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center space-x-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedFolderId === null
                  ? 'bg-forest text-forest-foreground shadow-subtle'
                  : 'bg-muted/60 text-foreground hover:bg-muted border border-border/60'
              }`}
            >
              <FolderOpen className="h-3.5 w-3.5" />
              <span>All Documents</span>
            </button>

            {folders.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => handleFolderChange(selectedFolderId === f.id ? null : f.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center space-x-2 transition-colors whitespace-nowrap shrink-0 border cursor-pointer ${
                  selectedFolderId === f.id
                    ? 'bg-sage text-forest border-forest/30 font-semibold shadow-subtle'
                    : 'bg-card text-foreground hover:bg-muted border-border'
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
              <span className="text-xs text-muted-foreground italic py-1">No custom folders yet</span>
            )}
          </div>
        </div>
      )}

      {/* 3. Recently Uploaded Shelf */}
      {!showArchived && !selectedFolderId && selectedCategory === 'ALL' && recentDocuments.length > 0 && !searchQuery && (
        <details className="space-y-3 border-b border-border pb-3">
          <summary className="min-h-10 cursor-pointer py-2 text-sm font-medium text-primary">Recently uploaded</summary>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {recentDocuments.map((doc) => (
              <VaultDocumentCard
                key={`recent-${doc.id}`}
                document={doc}
                onPreview={openPreview}
                onEdit={setDocToEdit}
                onMove={setDocToMove}
                onArchive={handleArchive}
                onRestore={handleRestore}
                onDelete={setDocToDelete}
              />
            ))}
          </div>
        </details>
      )}

      {/* 4. Toolbar: Search, Category Filter Strip, Tag Filter, Sorting, View Toggle */}
      <div className="space-y-3">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              type="text"
              aria-label="Search documents" placeholder="Search by name, content or notes"
              value={searchQuery}
              ref={searchField}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-11 border-input bg-card pl-9 pr-8 text-sm"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {allTags.length > 0 && (
              <select
                value={selectedTag || ''}
                onChange={(e) => handleTagChange(e.target.value || null)}
                aria-label="Filter by tag"
                className="lifekeeper-select"
              >
                <option value="">All Tags</option>
                {allTags.map((t) => (
                  <option key={t} value={t}>
                    #{t}
                  </option>
                ))}
              </select>
            )}

            <select
              value={sortOption}
              onChange={(e) => handleSortChange(e.target.value)}
              aria-label="Sort documents"
              className="lifekeeper-select"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <div className="flex items-center border border-border rounded-md bg-card p-0.5 h-9">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded transition-colors cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-forest text-forest-foreground shadow-subtle'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
                title="Grid View"
                aria-label="Grid view" aria-pressed={viewMode === 'grid'}
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`p-1.5 rounded transition-colors cursor-pointer ${
                  viewMode === 'list'
                    ? 'bg-forest text-forest-foreground shadow-subtle'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
                title="List View"
                aria-label="List view" aria-pressed={viewMode === 'list'}
              >
                <List className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Category Filter Bar (fits cleanly on desktop, scrolls on mobile) */}
        <div className="flex items-center gap-1.5 overflow-x-auto lg:flex-wrap pb-1 scrollbar-none">
          {CATEGORIES.map((cat) => (
            <button
              aria-pressed={selectedCategory === cat.id}
              key={cat.id}
              type="button"
              onClick={() => handleCategoryChange(cat.id)}
              className={`px-2.5 py-1.5 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors shrink-0 cursor-pointer ${
                selectedCategory === cat.id
                  ? 'bg-forest text-forest-foreground shadow-subtle'
                  : 'bg-card text-muted-foreground hover:bg-muted hover:text-foreground border border-border'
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
          <p className="text-xs text-muted-foreground">Opening secure document vault...</p>
        </div>
      ) : error ? (
        <EmptyState
          title="Unable to load documents"
          description={error}
          actionLabel="Retry"
          onAction={() => {
            setIsLoading(true)
            loadDocuments()
          }}
          variant="card"
        />
      ) : documents.length === 0 ? (
        !showArchived && !hasFilters && currentPage === 1 ? (
          <section className="grid items-center overflow-hidden rounded-lg border border-border bg-card md:grid-cols-2">
            <div className="space-y-4 p-6 sm:p-9">
              <h3 className="font-serif text-2xl">Add your first document</h3>
              <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
                Start with a policy, receipt or warranty. You can review extracted details and keep the original together with any records you create.
              </p>
              <Button variant="forest" onClick={() => setIsUploadOpen(true)}>
                <Upload aria-hidden="true" /> Upload document
              </Button>
            </div>
            <Image src="/images/evolution/archive-documents.webp" width={750} height={500} unoptimized
              alt="A sample policy, an itemized receipt and a warranty booklet."
              className="block h-auto w-full self-stretch bg-[#f4f0e8] object-cover" />
          </section>
        ) : <div className="rounded-lg border border-dashed border-border bg-card p-7 text-center">
          <div className="w-12 h-12 rounded-xl bg-sage/60 border border-border/60 flex items-center justify-center text-forest mx-auto mb-4">
            <FileText className="h-5 w-5" />
          </div>
          <h3 className="font-serif text-xl font-normal text-foreground mb-1.5">
            {showArchived ? 'Archive is empty' : 'No matching documents found'}
          </h3>
          <p className="text-xs text-muted-foreground max-w-md mx-auto mb-6 leading-relaxed">
            {showArchived
              ? 'No archived documents in your vault trash.'
              : 'Clear your filters or return to the first page to see more documents.'}
          </p>
          {!showArchived && (
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {hasFilters && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleClearFilters}
                  className="border-border text-foreground"
                >
                  Clear Filters
                </Button>
              )}
              <Button
                variant="forest"
                size="sm"
                onClick={() => setIsUploadOpen(true)}
                className="text-xs h-9"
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
              onPreview={openPreview}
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
          onPreview={openPreview}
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
              onClick={() => {
                setIsLoading(true)
                setCurrentPage((p) => Math.max(1, p - 1))
              }}
              disabled={currentPage <= 1 || isLoading}
              className="h-8 text-xs px-3"
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setIsLoading(true)
                setCurrentPage((p) => Math.min(totalPages, p + 1))
              }}
              disabled={currentPage >= totalPages || isLoading}
              className="h-8 text-xs px-3"
            >
              Next
            </Button>
          </div>
        </div>
      )}

      {/* 6. Dialog Modals */}
      <VaultUploadDialog
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        onUploadSuccess={() => {
          setIsLoading(true)
          loadDocuments()
        }}
        folders={folders}
        currentFolderId={selectedFolderId}
      />

      <CreateFolderDialog
        isOpen={isCreateFolderOpen}
        onClose={() => setIsCreateFolderOpen(false)}
        onSuccess={() => {
          loadFolders()
        }}
      />

      <RenameFolderDialog
        key={`rename-${folderToRename?.id ?? 'none'}`}
        isOpen={!!folderToRename}
        onClose={() => setFolderToRename(null)}
        folder={folderToRename}
        onSuccess={() => {
          loadFolders()
          setIsLoading(true)
          loadDocuments()
        }}
      />

      <DeleteFolderDialog
        isOpen={!!folderToDelete}
        onClose={() => setFolderToDelete(null)}
        folder={folderToDelete}
        onSuccess={() => {
          if (selectedFolderId === folderToDelete?.id) {
            setSelectedFolderId(null)
          }
          loadFolders()
          setIsLoading(true)
          loadDocuments()
        }}
      />

      <MoveDocumentDialog
        key={`move-${docToMove?.id ?? 'none'}`}
        isOpen={!!docToMove}
        onClose={() => setDocToMove(null)}
        document={docToMove}
        folders={folders}
        onSuccess={() => {
          setIsLoading(true)
          loadDocuments()
        }}
      />

      <VaultEditModal
        key={`edit-${docToEdit?.id ?? 'none'}`}
        isOpen={!!docToEdit}
        onClose={() => setDocToEdit(null)}
        document={docToEdit}
        onSuccess={() => {
          setIsLoading(true)
          loadDocuments()
        }}
      />

      <ConfirmationDialog
        open={!!docToDelete}
        onOpenChange={(open) => !open && setDocToDelete(null)}
        onConfirm={handlePermanentDelete}
        title="Permanently Delete Document?"
        description={`This will permanently remove "${docToDelete?.name}" from your vault and storage. This action cannot be undone.`}
        confirmLabel="Delete Document"
        variant="destructive"
      />

      {/* 9. Quick Preview Modal */}
      {docToPreview && (
        <FileViewerModal
          open={!!docToPreview}
          onOpenChange={(open) => !open && setDocToPreview(null)}
          onCloseAutoFocus={event => {
            event.preventDefault()
            const trigger = previewTrigger.current
            const target = trigger?.isConnected && trigger !== document.body ? trigger : searchField.current
            target?.focus()
            previewTrigger.current = null
          }}
          document={docToPreview}
        />
      )}
    </div>
  )
}
