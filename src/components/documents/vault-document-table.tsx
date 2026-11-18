'use client'

import React from 'react'
import Link from 'next/link'
import {
  FileText,
  FileImage,
  FileSpreadsheet,
  File,
  MoreHorizontal,
  Download,
  FolderSync,
  Edit3,
  Archive,
  RotateCcw,
  Trash2,
  Eye,
  Folder as FolderIcon
} from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { DocumentItem } from './vault-document-card'

interface VaultDocumentTableProps {
  documents: DocumentItem[]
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

export function VaultDocumentTable({
  documents,
  onEdit,
  onMove,
  onArchive,
  onRestore,
  onDelete,
}: VaultDocumentTableProps) {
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
      return <FileText className="h-4 w-4 text-rose-600 shrink-0" />
    }
    if (mimeType.includes('image') || ['jpg', 'jpeg', 'png'].includes(ext)) {
      return <FileImage className="h-4 w-4 text-forest shrink-0" />
    }
    if (mimeType.includes('sheet') || ['xlsx', 'csv'].includes(ext)) {
      return <FileSpreadsheet className="h-4 w-4 text-teal-700 shrink-0" />
    }
    return <File className="h-4 w-4 text-warm-ink/60 shrink-0" />
  }

  return (
    <div className="bg-white border border-warm-border rounded-xl overflow-hidden shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-warm-border bg-warm-light/50 text-[11px] font-semibold uppercase tracking-wider text-warm-ink/60">
              <th className="py-3 px-4">Document</th>
              <th className="py-3 px-4">Category</th>
              <th className="py-3 px-4">Folder</th>
              <th className="py-3 px-4">Tags</th>
              <th className="py-3 px-4">Date Added</th>
              <th className="py-3 px-4">Size</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-warm-border/60">
            {documents.map((doc) => {
              const category = CATEGORY_COLORS[doc.documentType] || CATEGORY_COLORS.OTHER
              const isArchived = doc.workflowStatus === 'ARCHIVED' || !!doc.deletedAt

              return (
                <tr key={doc.id} className="hover:bg-warm-light/30 transition-colors group">
                  {/* Name */}
                  <td className="py-3 px-4">
                    <div className="flex items-center space-x-3">
                      {getFileIcon(doc.mimeType, doc.name)}
                      <div className="min-w-0 max-w-xs sm:max-w-sm">
                        <Link
                          href={`/documents/${doc.id}` as any}
                          className="font-medium text-warm-ink hover:text-forest transition-colors truncate block text-sm"
                          title={doc.name}
                        >
                          {doc.name}
                        </Link>
                        {isArchived && (
                          <span className="inline-block px-1.5 py-0.2 text-[9px] font-bold uppercase tracking-wider rounded bg-stone-200 text-stone-700 mt-0.5">
                            Archived
                          </span>
                        )}
                      </div>
                    </div>
                  </td>

                  {/* Category */}
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span
                      className={`inline-block px-2 py-0.5 text-xs font-medium rounded-md border ${category.badge}`}
                    >
                      {category.label}
                    </span>
                  </td>

                  {/* Folder */}
                  <td className="py-3 px-4 whitespace-nowrap text-xs text-warm-ink/70">
                    {doc.folder ? (
                      <span className="flex items-center space-x-1">
                        <FolderIcon className="h-3 w-3 text-forest" />
                        <span>{doc.folder.name}</span>
                      </span>
                    ) : (
                      <span className="text-warm-ink/40 italic">Vault Root</span>
                    )}
                  </td>

                  {/* Tags */}
                  <td className="py-3 px-4">
                    {doc.tags && doc.tags.length > 0 ? (
                      <div className="flex flex-wrap gap-1 max-w-[160px]">
                        {doc.tags.slice(0, 2).map((t) => (
                          <span
                            key={t}
                            className="px-1.5 py-0.5 rounded text-[10px] bg-sage/40 text-forest border border-sage/60 font-mono"
                          >
                            #{t}
                          </span>
                        ))}
                        {doc.tags.length > 2 && (
                          <span className="text-[10px] text-warm-ink/50 self-center">
                            +{doc.tags.length - 2}
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-warm-ink/30 text-xs">—</span>
                    )}
                  </td>

                  {/* Date */}
                  <td className="py-3 px-4 whitespace-nowrap text-xs text-warm-ink/70">
                    {formatDate(doc.createdAt || doc.uploadDate)}
                  </td>

                  {/* Size */}
                  <td className="py-3 px-4 whitespace-nowrap text-xs text-warm-ink/70 font-mono">
                    {formatFileSize(doc.size)}
                  </td>

                  {/* Actions */}
                  <td className="py-3 px-4 whitespace-nowrap text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button
                          type="button"
                          className="p-1.5 rounded-lg text-warm-ink/50 hover:text-warm-ink hover:bg-warm-light transition-colors"
                          aria-label="Options"
                        >
                          <MoreHorizontal className="h-4 w-4" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-48 bg-white border-warm-border shadow-lg">
                        <DropdownMenuItem asChild>
                          <Link
                            href={`/documents/${doc.id}` as any}
                            className="flex items-center text-xs text-warm-ink cursor-pointer"
                          >
                            <Eye className="mr-2 h-3.5 w-3.5 text-forest" />
                            View & Preview
                          </Link>
                        </DropdownMenuItem>

                        <DropdownMenuItem
                          onClick={() => {
                            window.open(`/api/v1/documents/${doc.id}/download`, '_blank')
                          }}
                          className="text-xs text-warm-ink cursor-pointer"
                        >
                          <Download className="mr-2 h-3.5 w-3.5 text-warm-ink/70" />
                          Download File
                        </DropdownMenuItem>

                        <DropdownMenuSeparator className="bg-warm-border" />

                        <DropdownMenuItem onClick={() => onEdit(doc)} className="text-xs text-warm-ink cursor-pointer">
                          <Edit3 className="mr-2 h-3.5 w-3.5 text-warm-ink/70" />
                          Edit Details & Tags
                        </DropdownMenuItem>

                        <DropdownMenuItem onClick={() => onMove(doc)} className="text-xs text-warm-ink cursor-pointer">
                          <FolderSync className="mr-2 h-3.5 w-3.5 text-warm-ink/70" />
                          Move to Folder
                        </DropdownMenuItem>

                        {isArchived ? (
                          <DropdownMenuItem onClick={() => onRestore(doc)} className="text-xs text-forest cursor-pointer">
                            <RotateCcw className="mr-2 h-3.5 w-3.5" />
                            Restore Document
                          </DropdownMenuItem>
                        ) : (
                          <DropdownMenuItem onClick={() => onArchive(doc)} className="text-xs text-warm-ink/80 cursor-pointer">
                            <Archive className="mr-2 h-3.5 w-3.5" />
                            Archive to Trash
                          </DropdownMenuItem>
                        )}

                        <DropdownMenuSeparator className="bg-warm-border" />

                        <DropdownMenuItem
                          onClick={() => onDelete(doc)}
                          className="text-xs text-rose-600 focus:text-rose-600 focus:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="mr-2 h-3.5 w-3.5" />
                          Delete Permanently
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
