'use client'

import React, { useState, useMemo } from 'react'
import { useAuth } from '@clerk/nextjs'
import { useQuery } from '@tanstack/react-query'
import Link from 'next/link'
import dynamic from 'next/dynamic'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import {
  Download,
  FileIcon,
  ExternalLink,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  FileText,
  FileImage,
  ArrowRight
} from 'lucide-react'
import { getFileTypeFromMimeType } from './file-type-utils'
import { useDocumentFile } from '@/hooks/use-document-file'

// Dynamically import PDFViewer to prevent SSR issues
const PDFViewer = dynamic(
  () => import('./pdf-viewer').then((mod) => ({ default: mod.PDFViewer })),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-96 flex items-center justify-center">
        <div className="text-center">
          <div className="text-3xl mb-3 animate-pulse">⏳</div>
          <div className="text-xs text-muted-foreground">Loading PDF engine...</div>
        </div>
      </div>
    )
  }
)

interface FileViewerModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCloseAutoFocus?: (event: Event) => void
  document: {
    id: string
    name: string
    mimeType?: string
    filePath?: string
    type?: string
    size?: string | number
    extractedText?: string
    originalFile?: File
  } | null
}

export function FileViewerModal({ open, onOpenChange, onCloseAutoFocus, document }: FileViewerModalProps) {
  const [error, setError] = useState<string | null>(null)
  const [imageZoom, setImageZoom] = useState(1.0)
  const [useIframeFallback, setUseIframeFallback] = useState(false)
  const [prevDocId, setPrevDocId] = useState<string | undefined>(document?.id)

  if (document?.id !== prevDocId) {
    setPrevDocId(document?.id)
    setError(null)
    setImageZoom(1.0)
    setUseIframeFallback(false)
  }

  const documentType = useMemo(() => {
    if (!document) return 'file'
    return document.type || getFileTypeFromMimeType(document.mimeType || '', document.name) || 'file'
  }, [document])

  const ext = document?.name?.split('.').pop()?.toLowerCase() || ''
  const isPDF = documentType === 'pdf' || document?.mimeType === 'application/pdf' || ext === 'pdf'
  const isImage =
    documentType === 'image' ||
    document?.mimeType?.startsWith('image/') ||
    ['jpg', 'jpeg', 'png', 'webp', 'gif', 'svg'].includes(ext)
  const isText =
    document?.mimeType?.startsWith('text/') ||
    ['txt', 'csv', 'json', 'md'].includes(ext)

  const safeDoc = useMemo(
    () => document || { id: '', name: '' },
    [document]
  )

  const { fetchedFile, loading: isLoading, error: fileError } = useDocumentFile(
    safeDoc,
    Boolean(document && open && isPDF && !useIframeFallback)
  )

  const { userId, orgId } = useAuth()
  const documentId = document?.id
  const textQuery = useQuery({
    queryKey: ['document-preview-text', userId, orgId, documentId],
    enabled: Boolean(open && isText && userId && documentId && !document?.extractedText),
    gcTime: 0,
    retry: false,
    queryFn: async ({ signal }) => {
      if (!documentId) return ''
      const response = await fetch(`/api/v1/documents/${encodeURIComponent(documentId)}`, { signal })
      if (!response.ok) throw new Error('Document text is unavailable')
      const data = await response.json()
      return typeof data.extractedText === 'string' ? data.extractedText : ''
    },
  })
  const extractedText = document?.extractedText || textQuery.data

  if (!document) return null

  const downloadUrl = `/api/v1/documents/${document.id}/download`
  const displayError = error || fileError

  const handleDownload = async () => {
    try {
      setError(null)
      const response = await fetch(downloadUrl)
      if (!response.ok) throw new Error('Download failed')

      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const a = window.document.createElement('a')
      a.href = url
      a.download = document.name
      window.document.body.appendChild(a)
      a.click()
      window.document.body.removeChild(a)
      URL.revokeObjectURL(url)
    } catch (err) {
      console.error('Download error:', err)
      setError('Failed to download file')
    }
  }

  const handleOpenExternal = () => {
    window.open(downloadUrl, '_blank')
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent aria-describedby={undefined} onCloseAutoFocus={onCloseAutoFocus} className="flex h-[90dvh] w-[95vw] max-w-5xl flex-col overflow-hidden rounded-lg border-t-2 border-t-primary bg-card p-0">
        {/* Header */}
        <DialogHeader className="flex-shrink-0 border-b border-border bg-background py-3.5 pl-4 pr-12">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 truncate min-w-0">
              <div className="size-8 rounded-lg bg-sage/40 flex items-center justify-center text-forest shrink-0">
                {isPDF ? (
                  <FileText className="size-4" />
                ) : isImage ? (
                  <FileImage className="size-4" />
                ) : (
                  <FileIcon className="size-4" />
                )}
              </div>
              <div className="truncate text-left">
                <DialogTitle className="text-sm font-semibold text-foreground truncate">
                  {document.name}
                </DialogTitle>
                <p className="text-[11px] text-muted-foreground truncate">
                  {document.mimeType || 'Document'}
                </p>
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-1.5 shrink-0">
              {isImage && (
                <div className="hidden sm:flex items-center bg-card border border-border rounded-lg p-0.5 text-xs mr-2">
                  <Button
                    size="icon"
                    variant="ghost"
                    className="size-7"
                    onClick={() => setImageZoom((z) => Math.max(0.5, z - 0.2))}
                    title="Zoom Out"
                  >
                    <ZoomOut className="size-3.5" />
                  </Button>
                  <span className="text-[10px] font-mono px-1.5">
                    {Math.round(imageZoom * 100)}%
                  </span>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="size-7"
                    onClick={() => setImageZoom((z) => Math.min(2.5, z + 0.2))}
                    title="Zoom In"
                  >
                    <ZoomIn className="size-3.5" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="size-7"
                    onClick={() => setImageZoom(1.0)}
                    title="Reset Zoom"
                  >
                    <RotateCcw className="size-3.5" />
                  </Button>
                </div>
              )}

              <Button
                size="sm"
                variant="outline"
                onClick={handleOpenExternal}
                className="h-8 text-xs gap-1 hidden sm:inline-flex"
                title="Open raw file in new browser tab"
              >
                <ExternalLink className="size-3.5" />
                <span>New Tab</span>
              </Button>

              <Button
                size="sm"
                variant="outline"
                onClick={handleDownload}
                className="h-8 text-xs gap-1"
                title="Download file"
              >
                <Download className="size-3.5" />
                <span className="hidden sm:inline">Download</span>
              </Button>

              <Button
                asChild
                size="sm"
                className="h-8 text-xs gap-1 bg-primary text-primary-foreground hover:bg-forest/90"
              >
                <Link href={`/documents/${document.id}` as any}>
                  <span>Full Details</span>
                  <ArrowRight className="size-3.5" />
                </Link>
              </Button>
            </div>
          </div>
        </DialogHeader>

        {/* Content Body */}
        <div className="flex-1 w-full h-full overflow-hidden bg-background flex items-center justify-center relative">
          {isPDF ? (
            useIframeFallback ? (
              <iframe
                src={`${downloadUrl}#toolbar=1`}
                title={document.name}
                className="w-full h-full border-0 bg-white"
              />
            ) : isLoading ? (
              <div className="w-full h-full flex flex-col items-center justify-center space-y-3">
                <div className="text-4xl animate-bounce">📄</div>
                <p className="text-xs text-muted-foreground">Rendering encrypted PDF document...</p>
              </div>
            ) : displayError ? (
              <div className="text-center max-w-md m-3 rounded-lg border border-border bg-card p-5">
                <div className="text-4xl mb-3">⚠️</div>
                <h4 className="text-sm font-semibold mb-1">Interactive viewer unavailable</h4>
                <p className="text-xs text-muted-foreground mb-4">
                  Using native browser PDF engine fallback instead.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setUseIframeFallback(true)}
                  >
                    Load Native Iframe
                  </Button>
                  <Button
                    size="sm"
                    onClick={handleOpenExternal}
                    className="bg-primary text-primary-foreground"
                  >
                    Open in Tab
                  </Button>
                </div>
              </div>
            ) : fetchedFile ? (
              <div className="w-full h-full overflow-auto p-4 flex justify-center">
                <PDFViewer
                  file={fetchedFile}
                  fileName={document.name}
                  onDownload={handleDownload}
                  onOpenExternal={handleOpenExternal}
                  onFallbackToNative={() => setUseIframeFallback(true)}
                />
              </div>
            ) : (
              <iframe
                src={`${downloadUrl}#toolbar=1`}
                title={document.name}
                className="w-full h-full border-0 bg-white"
              />
            )
          ) : isImage ? (
            <div className="w-full h-full flex items-center justify-center p-6 overflow-auto bg-stone-900/95">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={downloadUrl}
                alt={document.name}
                style={{ transform: `scale(${imageZoom})`, transformOrigin: 'center center' }}
                className="max-h-[75vh] max-w-full rounded-lg object-contain shadow-2xl transition-transform duration-150"
                onError={() => setError('Image preview failed to load from storage')}
              />
            </div>
          ) : isText && textQuery.isFetching ? (
            <p role="status" className="p-4 text-sm text-muted-foreground">Loading document text…</p>
          ) : isText && extractedText ? (
            <div className="w-full h-full p-6 overflow-auto">
              <div className="mx-auto max-w-3xl rounded-lg border border-border bg-card p-4">
                <h4 className="text-xs font-semibold uppercase text-muted-foreground tracking-wider mb-3">
                  Extracted Document Text
                </h4>
                <pre className="font-mono text-xs leading-relaxed text-foreground whitespace-pre-wrap break-words">
                  {extractedText}
                </pre>
              </div>
            </div>
          ) : (
            <div className="text-center max-w-md m-3 rounded-lg border border-border bg-card p-5">
              <div className="size-16 rounded-2xl bg-sage/40 flex items-center justify-center text-forest mx-auto mb-3">
                <FileIcon className="size-8" />
              </div>
              <h4 className="text-base font-semibold text-foreground mb-1">{document.name}</h4>
              <p className="text-xs text-muted-foreground mb-4">
                {isText ? 'Extracted text is unavailable. Open the file to read it.' : 'Download the file to view it in another application.'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Button size="sm" onClick={handleDownload} className="bg-primary text-primary-foreground gap-1.5">
                  <Download className="size-3.5" />
                  <span>Download File</span>
                </Button>
                <Button asChild size="sm" variant="outline">
                  <Link href={`/documents/${document.id}` as any}>
                    <span>View Detail Sheet</span>
                  </Link>
                </Button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
