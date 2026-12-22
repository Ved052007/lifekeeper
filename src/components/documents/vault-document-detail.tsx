'use client'

import React, { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft,
  Download,
  Edit3,
  FolderSync,
  Archive,
  RotateCcw,
  Trash2,
  FileText,
  File,
  Folder as FolderIcon,
  Tag as TagIcon,
  Plus,
  X,
  Bell,
  ShieldCheck,
  AlertCircle,
  Loader2,
  Bot,
  ExternalLink,
  Layers,
  Car,
  Home,
  ZoomIn,
  ZoomOut,
  Copy,
  Check,
  Sparkles,
  GitCompareArrows,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ConnectionLink } from '@/components/life-graph/connection-link'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog'
import { VaultEditModal } from './vault-edit-modal'
import { MoveDocumentDialog } from './vault-folder-dialogs'
import { FolderOption } from './vault-upload-dialog'
import { VaultDocumentReview } from './vault-document-review'
import { getCategoryMeta } from '@/lib/documents/categories'
import type { EvidenceSpan } from '@/lib/ai/vault-evidence'

interface VaultDocumentDetailProps {
  documentId: string
  initialDocument?: any
  passage?: EvidenceSpan | null
}

export function VaultDocumentDetail({ documentId, initialDocument = null, passage }: VaultDocumentDetailProps) {
  const router = useRouter()
  const [document, setDocument] = useState<any>(initialDocument)
  const [folders, setFolders] = useState<FolderOption[]>([])
  const [isLoading, setIsLoading] = useState(!initialDocument)
  const [error, setError] = useState<string | null>(null)
  const [prevRouteKey, setPrevRouteKey] = useState(`${documentId}:${initialDocument?.id ?? ''}`)
  const hasLoadedDocRef = React.useRef(Boolean(initialDocument))

  const routeKey = `${documentId}:${initialDocument?.id ?? ''}`
  if (routeKey !== prevRouteKey) {
    setPrevRouteKey(routeKey)
    setDocument(initialDocument)
    setError(null)
    setIsLoading(!initialDocument)
  }

  useEffect(() => {
    hasLoadedDocRef.current = Boolean(document)
  }, [document])

  // Interactive inline tag adding & viewer controls
  const [newTagInput, setNewTagInput] = useState('')
  const [isAddingTag, setIsAddingTag] = useState(false)
  const [viewTab, setViewTab] = useState<'review' | 'preview' | 'sheet'>(
    passage?.page && initialDocument?.mimeType === 'application/pdf' ? 'preview' : 'review'
  )
  const passageRef = React.useRef<HTMLElement>(null)
  useEffect(() => {
    if (passage !== undefined) passageRef.current?.focus()
  }, [passage, isLoading])
  const [previewZoom, setPreviewZoom] = useState(1.0)
  const [previewError, setPreviewError] = useState(false)
  const [copiedText, setCopiedText] = useState(false)

  // Dialogs
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [isMoveOpen, setIsMoveOpen] = useState(false)
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)

  const loadDocument = useCallback(async () => {
    if (!documentId || documentId === 'undefined') return
    if (!hasLoadedDocRef.current) {
      setIsLoading(true)
    }
    setError(null)

    try {
      const res = await fetch(`/api/v1/documents/${documentId}`)
      if (!res.ok) {
        if (res.status === 404) throw new Error('Document not found or has been removed')
        if (res.status === 401) throw new Error('You must be signed in to view this document')
        throw new Error(`Failed to load document (${res.status})`)
      }

      const data = await res.json()
      const loaded = data.document || data
      hasLoadedDocRef.current = Boolean(loaded)
      setDocument(loaded)
    } catch (err: any) {
      console.error('Document detail request failed')
      if (!hasLoadedDocRef.current) {
        setError(err.message || 'Unable to load document details')
      }
    } finally {
      setIsLoading(false)
    }
  }, [documentId])

  useEffect(() => {
    let active = true
    const hasMatchingInitial = Boolean(initialDocument && initialDocument.id === documentId)

    if (!hasMatchingInitial && documentId && documentId !== 'undefined') {
      fetch(`/api/v1/documents/${documentId}`)
        .then(async (res) => {
          if (!active) return
          if (!res.ok) {
            if (res.status === 404) throw new Error('Document not found or has been removed')
            if (res.status === 401) throw new Error('You must be signed in to view this document')
            throw new Error(`Failed to load document (${res.status})`)
          }
          const data = await res.json()
          if (!active) return
          const loaded = data.document || data
          hasLoadedDocRef.current = Boolean(loaded)
          setError(null)
          setDocument(loaded)
        })
        .catch((err: any) => {
          if (!active) return
          console.error('Document detail request failed')
          if (!hasLoadedDocRef.current) {
            setError(err.message || 'Unable to load document details')
          }
        })
        .finally(() => {
          if (active) setIsLoading(false)
        })
    }

    fetch('/api/v1/folders?flat=true')
      .then(async (res) => {
        if (!active || !res.ok) return
        const data = await res.json()
        if (!active) return
        setFolders((data.folders || []).map((f: any) => ({ id: f.id, name: f.name, color: f.color })))
      })
      .catch((err) => {
        console.warn('Failed to load folders:', err)
      })

    return () => {
      active = false
    }
  }, [documentId, initialDocument])

  // Add tag inline
  const handleAddInlineTag = async () => {
    const trimmed = newTagInput.trim().replace(/^#/, '')
    if (!trimmed || !document) return

    const existingTags = Array.isArray(document.tags) ? document.tags : []
    if (existingTags.includes(trimmed)) {
      setNewTagInput('')
      setIsAddingTag(false)
      return
    }

    const updatedTags = [...existingTags, trimmed]

    try {
      const res = await fetch(`/api/v1/documents/${document.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tags: updatedTags }),
      })

      if (res.ok) {
        setDocument((prev: any) => ({ ...prev, tags: updatedTags }))
        setNewTagInput('')
        setIsAddingTag(false)
      }
    } catch (err) {
      console.error('Failed to add tag:', err)
    }
  }

  // Remove tag inline
  const handleRemoveInlineTag = async (tagToRemove: string) => {
    if (!document) return
    const existingTags = Array.isArray(document.tags) ? document.tags : []
    const updatedTags = existingTags.filter((t: string) => t !== tagToRemove)

    try {
      const res = await fetch(`/api/v1/documents/${document.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tags: updatedTags }),
      })

      if (res.ok) {
        setDocument((prev: any) => ({ ...prev, tags: updatedTags }))
      }
    } catch (err) {
      console.error('Failed to remove tag:', err)
    }
  }

  // Archive / Restore
  const handleToggleArchive = async () => {
    if (!document) return
    const isArchived = document.workflowStatus === 'ARCHIVED' || !!document.deletedAt
    try {
      const res = await fetch(`/api/v1/documents/${document.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workflowStatus: isArchived ? 'DRAFT' : 'ARCHIVED',
          restore: isArchived ? true : undefined,
        }),
      })

      if (res.ok) {
        loadDocument()
      }
    } catch (err) {
      console.error('Failed to toggle archive:', err)
    }
  }

  // Delete
  const handleDeletePermanent = async () => {
    if (!document) return
    try {
      const res = await fetch(`/api/v1/documents/${document.id}?permanent=true`, {
        method: 'DELETE',
      })
      if (res.ok) {
        router.push('/documents' as any)
      }
    } catch (err) {
      console.error('Failed to delete document:', err)
    }
  }

  if (isLoading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center space-y-3">
        <Loader2 className="h-8 w-8 animate-spin text-forest" />
        <p className="text-sm text-warm-ink/60">Decrypting document details...</p>
      </div>
    )
  }

  if (error || !document) {
    return (
      <div className="py-16 text-center">
        <div className="w-12 h-12 rounded-full bg-rose-50 flex items-center justify-center text-rose-600 mx-auto mb-3">
          <AlertCircle className="h-6 w-6" />
        </div>
        <h2 className="font-serif text-xl font-normal text-warm-ink mb-1">
          {error || 'Document Unavailable'}
        </h2>
        <p className="text-sm text-warm-ink/70 max-w-sm mx-auto mb-5">
          The requested document could not be found or you do not have permission to view it.
        </p>
        <Button asChild variant="outline" className="border-warm-border text-warm-ink">
          <Link href={'/documents' as any}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Document Vault
          </Link>
        </Button>
      </div>
    )
  }

  const category = getCategoryMeta(document.documentType, document.tags)
  const isArchived = document.workflowStatus === 'ARCHIVED' || !!document.deletedAt
  const downloadUrl = `/api/v1/documents/${document.id}/download`
  const current = passage && !isArchived && document.workflowStatus !== 'REJECTED' &&
    document.updatedAt === initialDocument?.updatedAt && document.id === passage.documentId &&
    document.extractedText?.slice(passage.start, passage.end) === passage.quote ? passage : null
  const isPdf = document.mimeType?.includes('pdf') || document.name?.toLowerCase().endsWith('.pdf')
  const isImage =
    document.mimeType?.includes('image') ||
    ['.jpg', '.jpeg', '.png'].some((ext) => document.name?.toLowerCase().endsWith(ext))

  const formatFileSize = (bytes: number) => {
    if (!bytes || bytes === 0) return '0 B'
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  const formatDate = (iso: string) => {
    try {
      const d = new Date(iso)
      return d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    } catch {
      return 'Recent'
    }
  }

  const reminders = Array.isArray(document.lifeReminders) ? document.lifeReminders : []
  const asset = document.asset || null

  return (
    <div className="space-y-6">
      {/* 1. Header & Actions Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-warm-border">
        <div className="space-y-1">
          <div className="mb-1 flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
            <Link href={'/documents' as any} className="hover:text-forest transition-colors flex items-center">
              <ArrowLeft className="h-3 w-3 mr-1" />
              Document Vault
            </Link>
            {document.folder && (
              <>
                <span>/</span>
                <span className="flex items-center text-warm-ink/80">
                  <FolderIcon className="h-3 w-3 mr-1 text-forest" />
                  {document.folder.name}
                </span>
              </>
            )}
            <span>/</span>
            <span className="text-warm-ink font-medium truncate max-w-[200px]">{document.name}</span>
          </div>

          <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="min-w-0 max-w-full break-words font-serif text-2xl font-normal text-foreground sm:text-3xl lg:max-w-xl">
              {document.name}
            </h1>
            <span className={`px-2.5 py-0.5 text-xs font-medium rounded-md border ${category.badge}`}>
              {category.label}
            </span>
            {isArchived && (
              <span className="px-2 py-0.5 text-xs font-semibold uppercase tracking-wider rounded bg-stone-200 text-stone-700">
                Archived
              </span>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" size="sm" className="border-warm-border text-warm-ink hover:bg-warm-light">
            <a href={downloadUrl} download={document.name}>
              <Download className="mr-1.5 h-3.5 w-3.5 text-forest" />
              Download File
            </a>
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsEditOpen(true)}
            className="border-warm-border text-warm-ink hover:bg-warm-light"
          >
            <Edit3 className="mr-1.5 h-3.5 w-3.5" />
            Edit Details
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsMoveOpen(true)}
            className="border-warm-border text-warm-ink hover:bg-warm-light"
          >
            <FolderSync className="mr-1.5 h-3.5 w-3.5" />
            Move
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={handleToggleArchive}
            className="border-warm-border text-warm-ink hover:bg-warm-light"
          >
            {isArchived ? (
              <>
                <RotateCcw className="mr-1.5 h-3.5 w-3.5 text-forest" />
                Restore
              </>
            ) : (
              <>
                <Archive className="mr-1.5 h-3.5 w-3.5 text-warm-ink/70" />
                Archive
              </>
            )}
          </Button>

          <Button
            variant="ghost"
            size="sm"
            aria-label="Delete document"
            onClick={() => setIsDeleteOpen(true)}
            className="text-rose-600 hover:text-rose-700 hover:bg-rose-50"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>

          <Button asChild size="sm" className="bg-forest text-warm-white hover:bg-forest/90">
            <Link href={`/chat?docId=${document.id}` as any}>
              <Bot className="mr-1.5 h-3.5 w-3.5" />
              Ask Lifekeeper AI
            </Link>
          </Button>
          <ConnectionLink source={{ kind: 'DOCUMENT', id: document.id }} />
          <Button asChild variant="outline" size="sm" className="min-h-10 gap-2">
            <Link href={`/documents/compare?documentId=${encodeURIComponent(document.id)}`}>
              <GitCompareArrows className="size-4" aria-hidden="true" /> Compare versions
            </Link>
          </Button>
        </div>
      </div>

      {passage !== undefined && (
        <section ref={passageRef} id="source-passage" tabIndex={-1} aria-labelledby="source-heading"
          className="scroll-mt-24 rounded-lg border border-border bg-card p-4 focus-visible:ring-2 focus-visible:ring-ring">
          <h2 id="source-heading" className="text-sm font-semibold">
            Cited passage{current?.page ? ` · Page ${current.page}` : ''}
          </h2>
          {current ? (
            <blockquote className="mt-2 whitespace-pre-wrap break-words text-sm" dir="auto">{current.quote}</blockquote>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">
              This passage could not be verified. The document may have changed. Run the search again for current evidence.
            </p>
          )}
        </section>
      )}

      {/* 2. View Mode Navigation Tabs */}
      <div className="flex items-center justify-between border-b border-warm-border/60 pb-3">
        <div className="flex flex-wrap items-center gap-1 border-b border-border pb-2 text-sm">
          <button
            type="button"
            onClick={() => setViewTab('review')}
            className={`px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 font-medium ${
              viewTab === 'review'
                ? 'bg-forest text-warm-white shadow-sm'
                : 'text-warm-ink/70 hover:text-warm-ink'
            }`}
          >
            <Sparkles className="size-3.5" />
            AI Intelligence & Review
          </button>
          <button
            type="button"
            onClick={() => setViewTab('preview')}
            className={`px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 font-medium ${
              viewTab === 'preview'
                ? 'bg-forest text-warm-white shadow-sm'
                : 'text-warm-ink/70 hover:text-warm-ink'
            }`}
          >
            <FileText className="size-3.5" />
            {isPdf ? 'PDF Preview' : isImage ? 'Image Viewer' : 'File Preview'}
          </button>
          <button
            type="button"
            onClick={() => setViewTab('sheet')}
            className={`px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 font-medium ${
              viewTab === 'sheet'
                ? 'bg-forest text-warm-white shadow-sm'
                : 'text-warm-ink/70 hover:text-warm-ink'
            }`}
          >
            <Layers className="size-3.5" />
            Document Text & Sections
          </button>
        </div>
      </div>

      {/* 3. Main Detail View */}
      {viewTab === 'review' ? (
        <VaultDocumentReview
          documentId={document.id}
          initialDocument={document}
          onDocumentUpdated={loadDocument}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: File Previewer & Extracted Content (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          {/* Viewer Container */}
          <div className="bg-card border border-warm-border rounded-lg overflow-hidden">
            <div className="p-3.5 bg-warm-light/50 border-b border-warm-border flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center space-x-2">
                <span className="text-xs font-medium text-warm-ink/80 flex items-center space-x-1.5 mr-2">
                  <FileText className="h-4 w-4 text-forest" />
                  <span>Document View</span>
                </span>
                <div className="flex flex-wrap items-center rounded-md border border-border bg-card p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setViewTab('preview')}
                    className={`px-2.5 py-1 rounded-md transition-colors ${
                      viewTab === 'preview'
                        ? 'bg-forest text-warm-white font-medium shadow-sm'
                        : 'text-warm-ink/70 hover:text-warm-ink'
                    }`}
                  >
                    {isPdf ? 'PDF Preview' : isImage ? 'Image Viewer' : 'Visual Preview'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewTab('sheet')}
                    className={`px-2.5 py-1 rounded-md transition-colors ${
                      viewTab === 'sheet'
                        ? 'bg-forest text-warm-white font-medium shadow-sm'
                        : 'text-warm-ink/70 hover:text-warm-ink'
                    }`}
                  >
                    Structured Analysis
                  </button>
                </div>
              </div>

              {/* Viewer Utility Controls */}
              <div className="flex items-center gap-1.5">
                {viewTab === 'preview' && isImage && (
                  <div className="flex items-center bg-card border border-warm-border rounded-lg p-0.5 text-xs mr-1">
                    <button
                      type="button"
                      onClick={() => setPreviewZoom((z) => Math.max(0.5, z - 0.2))}
                      className="p-1 text-warm-ink/70 hover:text-warm-ink hover:bg-warm-light rounded"
                      title="Zoom Out"
                    >
                      <ZoomOut className="size-3.5" />
                    </button>
                    <span className="text-[10px] font-mono px-1.5 text-warm-ink/80">
                      {Math.round(previewZoom * 100)}%
                    </span>
                    <button
                      type="button"
                      onClick={() => setPreviewZoom((z) => Math.min(3.0, z + 0.2))}
                      className="p-1 text-warm-ink/70 hover:text-warm-ink hover:bg-warm-light rounded"
                      title="Zoom In"
                    >
                      <ZoomIn className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewZoom(1.0)}
                      className="p-1 text-warm-ink/70 hover:text-warm-ink hover:bg-warm-light rounded"
                      title="Reset Zoom"
                    >
                      <RotateCcw className="size-3.5" />
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => window.open(downloadUrl, '_blank')}
                  className="px-2 py-1 rounded-md text-xs font-medium text-forest hover:bg-sage/40 transition-colors flex items-center gap-1"
                  title="Open file in new browser window"
                >
                  <ExternalLink className="size-3.5" />
                  <span className="hidden sm:inline">New Tab</span>
                </button>

                <a
                  href={downloadUrl}
                  download={document.name}
                  className="px-2 py-1 rounded-md text-xs font-medium text-forest hover:bg-sage/40 transition-colors flex items-center gap-1"
                >
                  <Download className="size-3.5" />
                  <span className="hidden sm:inline">Download</span>
                </a>
              </div>
            </div>

            <div className="p-0 bg-warm-light/20 flex items-center justify-center min-h-[460px]">
              {viewTab === 'preview' ? (
                isPdf ? (
                  <div className="w-full h-[640px] relative bg-[#525659]">
                    <iframe
                      src={`${downloadUrl}#${current?.page ? `page=${current.page}&` : ''}toolbar=1`}
                      title={document.name}
                      className="w-full h-full border-0 bg-white"
                      onError={() => setPreviewError(true)}
                    />
                    {previewError && (
                      <div className="absolute inset-0 bg-card flex flex-col items-center justify-center p-6 text-center space-y-3">
                        <AlertCircle className="size-8 text-terracotta" />
                        <p className="text-sm font-semibold text-warm-ink">Unable to embed PDF directly in iframe</p>
                        <p className="text-xs text-warm-ink/70 max-w-sm">
                          Your browser security settings or extensions may block PDF embedding.
                        </p>
                        <div className="flex gap-2">
                          <Button size="sm" onClick={() => window.open(downloadUrl, '_blank')} className="bg-forest text-white">
                            Open in New Tab
                          </Button>
                          <Button asChild size="sm" variant="outline">
                            <a href={downloadUrl} download={document.name}>
                              Download PDF
                            </a>
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : isImage ? (
                  <div className="w-full min-h-[500px] max-h-[660px] bg-stone-900/95 flex items-center justify-center p-4 overflow-auto">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={downloadUrl}
                      alt={document.name}
                      style={{ transform: `scale(${previewZoom})`, transformOrigin: 'center center' }}
                      className="max-h-[600px] max-w-full rounded-lg object-contain shadow-2xl transition-transform duration-150"
                      onError={() => setPreviewError(true)}
                    />
                    {previewError && (
                      <div className="text-center p-6 bg-card rounded-xl shadow-lg border border-warm-border">
                        <AlertCircle className="size-8 text-rose-600 mx-auto mb-2" />
                        <p className="text-sm font-semibold text-warm-ink mb-2">Image preview unavailable</p>
                        <Button asChild size="sm" variant="outline">
                          <a href={downloadUrl} download={document.name}>
                            Download Image File
                          </a>
                        </Button>
                      </div>
                    )}
                  </div>
                ) : document.extractedText ? (
                  <div className="w-full p-6 max-h-[640px] overflow-auto bg-card">
                    <div className="flex items-center justify-between pb-3 mb-3 border-b border-warm-border">
                      <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                        Document Text Stream
                      </span>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          navigator.clipboard.writeText(document.extractedText)
                          setCopiedText(true)
                          setTimeout(() => setCopiedText(false), 2000)
                        }}
                        className="text-xs gap-1.5 h-7"
                      >
                        {copiedText ? <Check className="size-3.5 text-forest" /> : <Copy className="size-3.5" />}
                        <span>{copiedText ? 'Copied' : 'Copy Text'}</span>
                      </Button>
                    </div>
                    <pre className="font-mono text-xs leading-relaxed text-warm-ink whitespace-pre-wrap">
                      {document.extractedText}
                    </pre>
                  </div>
                ) : (
                  <div className="text-center p-8 bg-card my-8 rounded-2xl border border-warm-border shadow-sm max-w-md mx-auto">
                    <div className="size-16 rounded-2xl bg-sage/40 flex items-center justify-center text-forest mx-auto mb-3">
                      <File className="size-8" />
                    </div>
                    <h4 className="font-serif text-lg font-normal text-warm-ink mb-1">{document.name}</h4>
                    <p className="text-xs text-warm-ink/60 mb-4">
                      Direct in-page preview is not supported for {document.mimeType || 'this format'}.
                    </p>
                    <div className="flex items-center justify-center gap-2">
                      <Button asChild size="sm" className="bg-forest text-warm-white hover:bg-forest/90 gap-1.5">
                        <a href={downloadUrl} download={document.name}>
                          <Download className="size-3.5" />
                          <span>Download to View</span>
                        </a>
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setViewTab('sheet')}
                      >
                        View Analysis Sheet
                      </Button>
                    </div>
                  </div>
                )
              ) : (
                <div className="w-full bg-card border border-warm-border rounded-xl p-6 sm:p-8 shadow-sm space-y-5 m-4">
                  <div className="border-b border-warm-border/80 pb-4 flex items-start justify-between">
                    <div>
                      <span className={`inline-block px-2.5 py-0.5 text-[11px] font-medium rounded-md border mb-2 ${category.badge}`}>
                        {category.label}
                      </span>
                      <h2 className="font-serif text-xl sm:text-2xl font-normal text-warm-ink">{document.name}</h2>
                      <p className="text-xs text-warm-ink/60 mt-1">
                        Encrypted Record • Added on {formatDate(document.createdAt || document.uploadDate)} • {formatFileSize(document.size)}
                      </p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-sage/30 text-forest shrink-0">
                      <ShieldCheck className="h-6 w-6" />
                    </div>
                  </div>

                  {document.extractedText ? (
                    <div className="font-mono text-xs leading-relaxed text-warm-ink/90 whitespace-pre-wrap bg-warm-light/40 p-5 rounded-xl border border-warm-border/60">
                      {document.extractedText}
                    </div>
                  ) : document.description ? (
                    <div className="text-sm text-warm-ink/80 leading-relaxed bg-warm-light/30 p-4 rounded-xl border border-warm-border">
                      {document.description}
                    </div>
                  ) : (
                    <p className="text-xs text-warm-ink/50 italic py-4 text-center">
                      No document text or metadata preview available.
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Extracted Content & Summary Tabs */}
          <div className="bg-card border border-warm-border rounded-lg p-5">
            <Tabs defaultValue="summary" className="w-full">
              <TabsList className="bg-warm-light/60 p-1 border border-warm-border rounded-xl">
                <TabsTrigger value="summary" className="text-xs">
                  Summary & Key Info
                </TabsTrigger>
                <TabsTrigger value="text" className="text-xs">
                  Extracted Text
                </TabsTrigger>
              </TabsList>

              <TabsContent value="summary" className="mt-4 text-sm text-warm-ink/80 space-y-3">
                {document.summary ? (
                  <div className="p-4 rounded-xl bg-warm-light/40 border border-warm-border/60">
                    <p className="leading-relaxed">{document.summary}</p>
                  </div>
                ) : document.description ? (
                  <div className="p-4 rounded-xl bg-warm-light/40 border border-warm-border/60">
                    <p className="leading-relaxed">{document.description}</p>
                  </div>
                ) : (
                  <p className="text-xs text-warm-ink/50 italic py-2">
                    No summary generated yet. Click &quot;Ask Lifekeeper AI&quot; to inspect this document.
                  </p>
                )}
              </TabsContent>

              <TabsContent value="text" className="mt-4">
                {document.extractedText ? (
                  <div className="p-4 rounded-xl bg-warm-light/30 border border-warm-border/60 max-h-72 overflow-y-auto font-mono text-xs text-warm-ink/80 whitespace-pre-wrap leading-relaxed">
                    {document.extractedText}
                  </div>
                ) : (
                  <p className="text-xs text-warm-ink/50 italic py-2">
                    No plain text was extracted from this file.
                  </p>
                )}
              </TabsContent>
            </Tabs>
          </div>
        </div>

        {/* Right Column: Metadata, Tags, & Related Records (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          {/* Card A: Document Metadata */}
          <div className="bg-card border border-warm-border rounded-lg p-5 space-y-4">
            <h3 className="font-serif text-base font-normal text-warm-ink flex items-center space-x-2 pb-2 border-b border-warm-border">
              <ShieldCheck className="h-4 w-4 text-forest" />
              <span>Document Overview</span>
            </h3>

            <dl className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <dt className="text-warm-ink/60 mb-0.5">Category</dt>
                <dd className="font-medium text-warm-ink">{category.label}</dd>
              </div>

              <div>
                <dt className="text-warm-ink/60 mb-0.5">Folder</dt>
                <dd className="font-medium text-warm-ink flex items-center space-x-1">
                  <FolderIcon className="h-3 w-3 text-forest" />
                  <span>{document.folder ? document.folder.name : 'Vault Root'}</span>
                </dd>
              </div>

              <div>
                <dt className="text-warm-ink/60 mb-0.5">File Size</dt>
                <dd className="font-mono text-warm-ink">{formatFileSize(document.size)}</dd>
              </div>

              <div>
                <dt className="text-warm-ink/60 mb-0.5">MIME Type</dt>
                <dd className="font-mono text-warm-ink/80 truncate" title={document.mimeType}>
                  {document.mimeType || 'unknown'}
                </dd>
              </div>

              <div>
                <dt className="text-warm-ink/60 mb-0.5">Date Added</dt>
                <dd className="text-warm-ink">{formatDate(document.createdAt || document.uploadDate)}</dd>
              </div>

              <div>
                <dt className="text-warm-ink/60 mb-0.5">Security Level</dt>
                <dd className="text-warm-ink capitalize">{document.securityClassification?.toLowerCase() || 'Private'}</dd>
              </div>
            </dl>
          </div>

          {/* Card B: Tags Management */}
          <div className="bg-card border border-warm-border rounded-lg p-5 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-warm-border">
              <h3 className="font-serif text-base font-normal text-warm-ink flex items-center space-x-2">
                <TagIcon className="h-4 w-4 text-terracotta" />
                <span>Tags</span>
              </h3>
              {!isAddingTag && (
                <button
                  type="button"
                  onClick={() => setIsAddingTag(true)}
                  className="text-xs text-forest hover:underline flex items-center space-x-1"
                >
                  <Plus className="h-3 w-3" />
                  <span>Add Tag</span>
                </button>
              )}
            </div>

            {/* Inline Add Tag input */}
            {isAddingTag && (
              <div className="flex items-center space-x-2 pt-1">
                <Input
                  placeholder="New tag..."
                  value={newTagInput}
                  onChange={(e) => setNewTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      handleAddInlineTag()
                    }
                  }}
                  autoFocus
                  className="text-xs h-8 bg-card border-warm-border"
                />
                <Button size="sm" onClick={handleAddInlineTag} className="h-8 bg-forest text-warm-white text-xs">
                  Save
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setNewTagInput('')
                    setIsAddingTag(false)
                  }}
                  className="h-8 text-xs text-warm-ink/70"
                >
                  Cancel
                </Button>
              </div>
            )}

            <div className="flex flex-wrap gap-1.5 pt-1">
              {document.tags && document.tags.length > 0 ? (
                document.tags.map((tag: string) => (
                  <Badge
                    key={tag}
                    variant="outline"
                    className="bg-sage/40 text-forest border-sage px-2 py-0.5 text-xs flex items-center space-x-1 font-mono"
                  >
                    <span>#{tag}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveInlineTag(tag)}
                      className="hover:text-terracotta transition-colors ml-1"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))
              ) : (
                <p className="text-xs text-warm-ink/50 italic">No tags assigned yet.</p>
              )}
            </div>
          </div>

          {/* Card C: Related Records Section */}
          <div className="bg-card border border-warm-border rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-warm-border">
              <h3 className="font-serif text-base font-normal text-warm-ink flex items-center space-x-2">
                <Layers className="h-4 w-4 text-forest" />
                <span>Related Records</span>
              </h3>
              <Button asChild variant="ghost" size="sm" className="text-xs text-forest hover:bg-sage/20 p-1 h-auto">
                <Link href={`/reminders?documentId=${document.id}` as any}>
                  <Plus className="h-3 w-3 mr-1" />
                  Add Reminder
                </Link>
              </Button>
            </div>

            {/* Linked Asset */}
            {asset ? (
              <div className="p-3 rounded-xl bg-warm-light/40 border border-warm-border flex items-center justify-between">
                <div className="flex items-center space-x-2.5">
                  <div className="w-8 h-8 rounded-lg bg-sage/50 flex items-center justify-center text-forest">
                    {asset.category === 'PROPERTY' ? <Home className="h-4 w-4" /> : <Car className="h-4 w-4" />}
                  </div>
                  <div>
                    <h5 className="text-xs font-semibold text-warm-ink">{asset.name}</h5>
                    <p className="text-[11px] text-warm-ink/60">{asset.category}</p>
                  </div>
                </div>
                {asset.estimatedValue && (
                  <span className="text-xs font-mono font-medium text-warm-ink">
                    ${asset.estimatedValue.toLocaleString()}
                  </span>
                )}
              </div>
            ) : null}

            {/* Linked Reminders */}
            {reminders.length > 0 ? (
              <div className="space-y-2">
                {reminders.map((r: any) => (
                  <div
                    key={r.id}
                    className="p-3 rounded-xl bg-warm-light/40 border border-warm-border flex items-center justify-between"
                  >
                    <div className="flex items-center space-x-2.5">
                      <div className="w-8 h-8 rounded-lg bg-amber-50 flex items-center justify-center text-amber-700">
                        <Bell className="h-4 w-4" />
                      </div>
                      <div>
                        <h5 className="text-xs font-semibold text-warm-ink">{r.title}</h5>
                        <p className="text-[11px] text-warm-ink/60">
                          Due: {new Date(r.dueDate).toLocaleDateString(undefined, { timeZone: 'UTC' })}
                        </p>
                      </div>
                    </div>
                    <Badge variant="outline" className="text-[10px] bg-card border-warm-border">
                      {r.status}
                    </Badge>
                  </div>
                ))}
              </div>
            ) : !asset ? (
              <p className="text-xs text-warm-ink/50 italic py-1">
                No reminders or assets are linked to this document yet. You can create a reminder for renewal or link a property.
              </p>
            ) : null}
          </div>
        </div>
      </div>
      )}

      {/* Dialog Modals */}
      <VaultEditModal
        isOpen={isEditOpen}
        onClose={() => setIsEditOpen(false)}
        document={document}
        onSuccess={() => {
          loadDocument()
        }}
      />

      <MoveDocumentDialog
        isOpen={isMoveOpen}
        onClose={() => setIsMoveOpen(false)}
        document={document}
        folders={folders}
        onSuccess={() => {
          loadDocument()
        }}
      />

      <ConfirmationDialog
        open={isDeleteOpen}
        onOpenChange={(open) => !open && setIsDeleteOpen(false)}
        onConfirm={handleDeletePermanent}
        title="Permanently Delete Document?"
        description={`This will permanently remove "${document.name}" and delete the file from storage. This action cannot be reversed.`}
        confirmLabel="Delete Document"
        variant="destructive"
      />
    </div>
  )
}
