'use client'

import * as React from 'react'
import { FileText, Search, X, Check } from 'lucide-react'
import { Input } from '@/components/ui/input'
import type { LinkedDocumentSummary } from './types'

interface DocumentPickerProps {
  documents: LinkedDocumentSummary[]
  selectedIds: string[]
  onChange: (ids: string[]) => void
  multiple?: boolean
  label?: string
  placeholder?: string
  emptyMessage?: string
}

export function DocumentPicker({
  documents,
  selectedIds,
  onChange,
  multiple = true,
  label = 'Linked Vault Documents',
  placeholder = 'Filter documents by name...',
  emptyMessage = 'No documents in your vault yet. Deposit receipts or invoices in Documents first.',
}: DocumentPickerProps) {
  const [query, setQuery] = React.useState('')

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return documents.slice(0, 30)
    return documents
      .filter((doc) => doc.name.toLowerCase().includes(q) || doc.documentType.toLowerCase().includes(q))
      .slice(0, 30)
  }, [documents, query])

  const selectedDocs = React.useMemo(
    () => documents.filter((d) => selectedIds.includes(d.id)),
    [documents, selectedIds]
  )

  const toggleDoc = (docId: string) => {
    if (multiple) {
      if (selectedIds.includes(docId)) {
        onChange(selectedIds.filter((id) => id !== docId))
      } else {
        onChange([...selectedIds, docId])
      }
    } else {
      if (selectedIds[0] === docId) {
        onChange([])
      } else {
        onChange([docId])
      }
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="text-xs font-medium text-foreground">{label}</label>
        {selectedIds.length > 0 && (
          <button
            type="button"
            onClick={() => onChange([])}
            className="text-[11px] text-muted-foreground hover:text-foreground cursor-pointer"
          >
            Clear selection
          </button>
        )}
      </div>

      {selectedDocs.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {selectedDocs.map((doc) => (
            <span
              key={doc.id}
              className="inline-flex items-center gap-1.5 rounded-md bg-sage/70 border border-border px-2 py-1 text-[11px] text-forest font-medium"
            >
              <FileText className="size-3 shrink-0" />
              <span className="max-w-[200px] truncate">{doc.name}</span>
              <button
                type="button"
                onClick={() => toggleDoc(doc.id)}
                className="text-forest/70 hover:text-forest cursor-pointer"
                aria-label={`Remove ${doc.name}`}
              >
                <X className="size-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      {documents.length === 0 ? (
        <p className="text-[11px] text-muted-foreground rounded-md border border-dashed border-border bg-muted/20 p-3">
          {emptyMessage}
        </p>
      ) : (
        <div className="rounded-lg border border-border bg-card overflow-hidden">
          <div className="relative border-b border-border/80">
            <Search className="size-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={placeholder}
              className="h-8 pl-8 text-xs border-0 shadow-none focus-visible:ring-0 rounded-none"
            />
          </div>
          <div className="max-h-36 overflow-y-auto divide-y divide-border/50">
            {filtered.length === 0 ? (
              <div className="p-3 text-[11px] text-muted-foreground text-center">
                No matching vault documents
              </div>
            ) : (
              filtered.map((doc) => {
                const isSelected = selectedIds.includes(doc.id)
                return (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => toggleDoc(doc.id)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                      isSelected ? 'bg-sage/40 text-forest font-medium' : 'hover:bg-muted/40 text-foreground'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="size-3.5 shrink-0 text-muted-foreground" />
                      <span className="truncate">{doc.name}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[10px] text-muted-foreground uppercase">
                        {doc.documentType.replace(/_/g, ' ')}
                      </span>
                      <span
                        className={`size-4 rounded border flex items-center justify-center ${
                          isSelected
                            ? 'bg-forest border-forest text-white'
                            : 'border-border bg-card'
                        }`}
                      >
                        {isSelected && <Check className="size-3" />}
                      </span>
                    </div>
                  </button>
                )
              })
            )}
          </div>
        </div>
      )}
    </div>
  )
}
