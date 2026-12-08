'use client'

import * as React from 'react'
import Link from 'next/link'
import { X, FileText, ExternalLink, Pencil, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ConnectionLink } from '@/components/life-graph/connection-link'
import type { GraphKey } from '@/lib/life-graph/contracts'
import type { LinkedDocumentSummary } from './types'

export interface DetailFieldItem {
  label: string
  value: React.ReactNode
}

export interface DetailLinkedRecord {
  label: string
  sublabel?: string
  href: string
}

interface RecordDetailDrawerProps {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: string
  badge?: React.ReactNode
  fields: DetailFieldItem[]
  notes?: string | null
  linkedDocuments?: LinkedDocumentSummary[]
  linkedRecords?: DetailLinkedRecord[]
  onEdit?: () => void
  onDelete?: () => void
  extraActions?: React.ReactNode
  graphSource?: GraphKey
}

export function RecordDetailDrawer({
  open,
  onClose,
  title,
  subtitle,
  badge,
  fields,
  notes,
  linkedDocuments = [],
  linkedRecords = [],
  onEdit,
  onDelete,
  extraActions,
  graphSource,
}: RecordDetailDrawerProps) {
  React.useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={title}>
      <div
        className="fixed inset-0 bg-[#242721]/30 backdrop-blur-[1px] transition-opacity"
        onClick={onClose}
      />
      <aside className="relative z-10 w-full max-w-md bg-card border-l border-border shadow-xl flex flex-col h-full overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 p-5 border-b border-border bg-muted/40">
          <div className="min-w-0 space-y-1">
            {badge && <div className="mb-1.5">{badge}</div>}
            <h2 className="font-serif text-xl font-normal text-foreground leading-snug break-words">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-muted-foreground truncate">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/60 cursor-pointer shrink-0"
            aria-label="Close detail panel"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Structured Fields */}
          <div className="grid grid-cols-2 gap-3.5">
            {fields.map((field) => (
              <div key={field.label} className="space-y-1 rounded-lg border border-border/70 bg-muted/30 p-3">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {field.label}
                </div>
                <div className="text-xs font-medium text-foreground break-words">
                  {field.value ?? '—'}
                </div>
              </div>
            ))}
          </div>

          {/* Notes */}
          {notes && (
            <div className="space-y-1.5">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Notes
              </h3>
              <div className="rounded-lg border border-border bg-muted/30 p-3.5 text-xs text-foreground whitespace-pre-wrap leading-relaxed">
                {notes}
              </div>
            </div>
          )}

          {/* Connected Vault Documents */}
          <div className="space-y-2">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Connected Vault Documents ({linkedDocuments.length})
            </h3>
            {linkedDocuments.length === 0 ? (
              <p className="text-xs text-muted-foreground rounded-lg border border-dashed border-border p-3">
                No documents linked to this record yet. Edit the record to attach supporting receipts, invoices, or contracts.
              </p>
            ) : (
              <div className="space-y-2">
                {linkedDocuments.map((doc) => (
                  <Link
                    key={doc.id}
                    href={`/documents/${doc.id}` as any}
                    className="flex items-center justify-between gap-2 p-3 rounded-lg border border-border bg-card hover:bg-sage/30 transition-colors group"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="size-8 rounded-md bg-sage/60 text-forest flex items-center justify-center shrink-0">
                        <FileText className="size-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-foreground truncate group-hover:text-forest">
                          {doc.name}
                        </div>
                        <div className="text-[10px] text-muted-foreground uppercase">
                          {doc.documentType.replace(/_/g, ' ')}
                        </div>
                      </div>
                    </div>
                    <ExternalLink className="size-3.5 text-muted-foreground group-hover:text-forest shrink-0" />
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Cross-Linked Personal Records */}
          {linkedRecords.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Connected Personal Records ({linkedRecords.length})
              </h3>
              <div className="space-y-2">
                {linkedRecords.map((rec, idx) => (
                  <Link
                    key={`${rec.href}-${idx}`}
                    href={rec.href as any}
                    className="flex items-center justify-between gap-2 p-3 rounded-lg border border-border bg-muted/40 hover:bg-sage/30 transition-colors group"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-foreground truncate group-hover:text-forest">
                        {rec.label}
                      </div>
                      {rec.sublabel && (
                        <div className="text-[11px] text-muted-foreground truncate">
                          {rec.sublabel}
                        </div>
                      )}
                    </div>
                    <ExternalLink className="size-3.5 text-muted-foreground group-hover:text-forest shrink-0" />
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-border bg-muted/40 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {graphSource && <ConnectionLink source={graphSource} />}
            {extraActions}
          </div>
          <div className="flex items-center gap-2">
            {onEdit && (
              <Button variant="outline" size="sm" onClick={onEdit} className="text-xs h-8 gap-1.5 cursor-pointer">
                <Pencil className="size-3.5" />
                Edit
              </Button>
            )}
            {onDelete && (
              <Button
                variant="outline"
                size="sm"
                onClick={onDelete}
                className="text-xs h-8 gap-1.5 text-destructive hover:text-destructive hover:bg-destructive/10 border-destructive/30 cursor-pointer"
              >
                <Trash2 className="size-3.5" />
                Delete
              </Button>
            )}
          </div>
        </div>
      </aside>
    </div>
  )
}
