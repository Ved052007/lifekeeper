'use client'

import React from 'react'
import Link from 'next/link'
import {
  FileText,
  FileImage,
  FileSpreadsheet,
  File,
  MoreVertical,
  Download,
  FolderSync,
  Edit3,
  Archive,
  RotateCcw,
  Trash2,
  Eye,
  Calendar,
  HardDrive,
  Folder as FolderIcon
} from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

export interface DocumentItem {
  id: string
  name: string
  size: number
  mimeType: string
  documentType: string
  workflowStatus: string
  tags: string[]
  createdAt: string
  uploadDate: string
  status: string
  folderId?: string | null
  folder?: { id: string; name: string; color?: string | null } | null
  description?: string | null
  deletedAt?: string | null
}

interface VaultDocumentCardProps {
  document: DocumentItem
  onPreview: (doc: DocumentItem) => void
  onEdit: (doc: DocumentItem) => void
  onMove: (doc: DocumentItem) => void
  onArchive: (doc: DocumentItem) => void
  onRestore: (doc: DocumentItem) => void
  onDelete: (doc: DocumentItem) => void
}

const CATEGORY_COLORS: Record<string, { label: string; badge: string }> = {
  INSURANCE: { label: 'Insurance', badge: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  HEALTH_MEDICAL: { label: 'Health & Medical', badge: 'bg-teal-50 text-teal-800 border-teal-200' },
  LEGAL_ESTATE: { label: 'Legal & Estate', badge: 'bg-amber-50 text-amber-800 border-amber-200' },
  TAXES_FINANCE: { label: 'Taxes & Finance', badge: 'bg-blue-50 text-blue-800 border-blue-200' },
  FAMILY_IDENTITY: { label: 'Family & Identity', badge: 'bg-purple-50 text-purple-800 border-purple-200' },
  PROPERTY_VEHICLE: { label: 'Property & Vehicle', badge: 'bg-stone-100 text-stone-800 border-stone-200' },
  RECEIPTS_WARRANTIES: { label: 'Warranties & Receipts', badge: 'bg-orange-50 text-orange-800 border-orange-200' },
  EMPLOYMENT_CAREER: { label: 'Employment', badge: 'bg-indigo-50 text-indigo-800 border-indigo-200' },
  OTHER: { label: 'General', badge: 'bg-warm-light text-warm-ink border-warm-border' },
}

export function VaultDocumentCard({
  document,
  onPreview,
  onEdit,
  onMove,
  onArchive,
  onRestore,
  onDelete,
}: VaultDocumentCardProps) {
  const categoryInfo = CATEGORY_COLORS[document.documentType] || CATEGORY_COLORS.OTHER

  const formatFileSize = (bytes: number) => {
    if (!bytes || bytes === 0) return '0 B'
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  const formatDate = (iso: string) => {
    try {
      const d = new Date(iso)
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    } catch {
      return 'Recent'
    }
  }

  const getFileIcon = (mimeType: string, name: string) => {
    const ext = name.split('.').pop()?.toLowerCase() || ''
    if (mimeType.includes('pdf') || ext === 'pdf') {
      return (
        <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-600">
          <FileText className="h-5 w-5" />
        </div>
      )
    }
    if (mimeType.includes('image') || ['jpg', 'jpeg', 'png'].includes(ext)) {
      return (
        <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-forest">
          <FileImage className="h-5 w-5" />
        </div>
      )
    }
    if (mimeType.includes('sheet') || ['xlsx', 'csv'].includes(ext)) {
      return (
        <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-100 flex items-center justify-center text-teal-700">
          <FileSpreadsheet className="h-5 w-5" />
        </div>
      )
    }
    return (
      <div className="w-10 h-10 rounded-xl bg-sage/50 border border-sage flex items-center justify-center text-forest">
        <File className="h-5 w-5" />
      </div>
    )
  }

  const isArchived = document.workflowStatus === 'ARCHIVED' || !!document.deletedAt

  return (
    <div className="group relative bg-card border border-warm-border rounded-xl p-4.5 hover:shadow-md hover:border-forest/40 transition-all duration-200 flex flex-col justify-between">
      <div>
        {/* Top bar: File Icon, Category, Actions */}
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-center space-x-3">
            {getFileIcon(document.mimeType, document.name)}
            <div>
              <span
                className={`inline-block px-2 py-0.5 text-[11px] font-medium rounded-md border ${categoryInfo.badge}`}
              >
                {categoryInfo.label}
              </span>
              {isArchived && (
                <span className="ml-1.5 inline-block px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider rounded bg-stone-200 text-stone-700">
                  Archived
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center space-x-1">
            <button
              type="button"
              onClick={() => onPreview(document)}
              className="p-1 rounded-lg text-warm-ink/50 hover:text-forest hover:bg-warm-light transition-colors"
              title="Quick Preview"
              aria-label="Quick preview document"
            >
              <Eye className="h-4 w-4" />
            </button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="p-1 rounded-lg text-warm-ink/50 hover:text-warm-ink hover:bg-warm-light transition-colors"
                  aria-label="Document options"
                >
                  <MoreVertical className="h-4 w-4" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48 bg-card border-warm-border shadow-lg">
                <DropdownMenuItem onClick={() => onPreview(document)} className="flex items-center text-xs text-warm-ink cursor-pointer">
                  <Eye className="mr-2 h-3.5 w-3.5 text-forest" />
                  Quick Preview
                </DropdownMenuItem>

                <DropdownMenuItem asChild>
                  <Link
                    href={`/documents/${document.id}` as any}
                    className="flex items-center text-xs text-warm-ink cursor-pointer"
                  >
                    <FileText className="mr-2 h-3.5 w-3.5 text-warm-ink/70" />
                    Full Details & Sheet
                  </Link>
                </DropdownMenuItem>

              <DropdownMenuItem asChild>
                <a
                  href={`/api/v1/documents/${document.id}/download`}
                  download={document.name}
                  className="flex items-center text-xs text-warm-ink cursor-pointer"
                >
                  <Download className="mr-2 h-3.5 w-3.5 text-warm-ink/70" />
                  Download File
                </a>
              </DropdownMenuItem>

              <DropdownMenuSeparator className="bg-warm-border" />

              <DropdownMenuItem onClick={() => onEdit(document)} className="text-xs text-warm-ink cursor-pointer">
                <Edit3 className="mr-2 h-3.5 w-3.5 text-warm-ink/70" />
                Edit Details & Tags
              </DropdownMenuItem>

              <DropdownMenuItem onClick={() => onMove(document)} className="text-xs text-warm-ink cursor-pointer">
                <FolderSync className="mr-2 h-3.5 w-3.5 text-warm-ink/70" />
                Move to Folder
              </DropdownMenuItem>

              {isArchived ? (
                <DropdownMenuItem onClick={() => onRestore(document)} className="text-xs text-forest cursor-pointer">
                  <RotateCcw className="mr-2 h-3.5 w-3.5" />
                  Restore Document
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem onClick={() => onArchive(document)} className="text-xs text-warm-ink/80 cursor-pointer">
                  <Archive className="mr-2 h-3.5 w-3.5" />
                  Archive to Trash
                </DropdownMenuItem>
              )}

              <DropdownMenuSeparator className="bg-warm-border" />

              <DropdownMenuItem
                onClick={() => onDelete(document)}
                className="text-xs text-rose-600 focus:text-rose-600 focus:bg-rose-50 cursor-pointer"
              >
                <Trash2 className="mr-2 h-3.5 w-3.5" />
                Delete Permanently
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

        {/* Document Title */}
        <Link href={`/documents/${document.id}` as any} className="block group-hover:text-forest transition-colors">
          <h3 className="font-serif text-base font-normal text-warm-ink leading-snug line-clamp-2" title={document.name}>
            {document.name}
          </h3>
        </Link>

        {/* Folder tag if present */}
        {document.folder && (
          <div className="flex items-center space-x-1.5 mt-2 text-xs text-warm-ink/70">
            <FolderIcon className="h-3 w-3 text-forest" />
            <span className="truncate">{document.folder.name}</span>
          </div>
        )}

        {/* Tags */}
        {document.tags && document.tags.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-2.5">
            {document.tags.slice(0, 3).map((tag) => (
              <span
                key={tag}
                className="px-1.5 py-0.5 rounded text-[10px] bg-sage/40 text-forest border border-sage/60 font-mono"
              >
                #{tag}
              </span>
            ))}
            {document.tags.length > 3 && (
              <span className="text-[10px] text-warm-ink/50 self-center">
                +{document.tags.length - 3}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Card Footer: Metadata (Size, Date, Status) */}
      <div className="pt-3 mt-3 border-t border-warm-border/60 flex items-center justify-between text-[11px] text-warm-ink/60">
        <span className="flex items-center space-x-1">
          <Calendar className="h-3 w-3" />
          <span>{formatDate(document.createdAt || document.uploadDate)}</span>
        </span>
        <span className="flex items-center space-x-1">
          <HardDrive className="h-3 w-3" />
          <span>{formatFileSize(document.size)}</span>
        </span>
      </div>
    </div>
  )
}
