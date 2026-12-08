'use client'

import * as React from 'react'
import Link from 'next/link'
import { useAuth } from '@clerk/nextjs'
import {
  ShieldCheck,
  Plus,
  Search,
  ArrowUpDown,
  FileText,
  Pencil,
  Trash2,
  Eye,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
} from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { EmptyState } from '@/components/ui/empty-state'
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { computeWarrantyExpiration } from '@/lib/records/schemas'
import { DocumentPicker } from './document-picker'
import { RecordDetailDrawer } from './record-detail-drawer'
import { useLinkedRecord } from '@/components/life-graph/use-linked-record'
import {
  formatShortDate,
  toDateInputValue,
  type LinkedDocumentSummary,
  type WarrantyRecord,
} from './types'

interface WarrantiesPanelProps {
  recordId?: string | null
  vaultDocuments: LinkedDocumentSummary[]
  onChanged?: () => void
  onOpenConvert?: () => void
}

function getWarrantyStatus(expirationDate?: string | null) {
  if (!expirationDate) return { label: 'No Expiry', cls: 'bg-stone-100 text-stone-700 border-stone-200' }
  const diffDays = Math.ceil((new Date(expirationDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
  if (diffDays < 0) return { label: 'Expired', cls: 'bg-stone-100 text-stone-600 border-stone-200' }
  if (diffDays <= 60) return { label: `Expiring (${diffDays}d)`, cls: 'bg-[#B9785C]/15 text-[#8E4F35] border-[#B9785C]/40' }
  return { label: 'Active', cls: 'bg-sage text-forest border-forest/20' }
}

export function WarrantiesPanel({ recordId, vaultDocuments, onChanged, onOpenConvert }: WarrantiesPanelProps) {
  const { isLoaded: isAuthLoaded, userId } = useAuth()
  const [items, setItems] = React.useState<WarrantyRecord[]>([])
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [unauthenticated, setUnauthenticated] = React.useState(false)

  const [searchInput, setSearchInput] = React.useState('')
  const [search, setSearch] = React.useState('')
  const [expiryFilter, setExpiryFilter] = React.useState('ALL')
  const [sortBy, setSortBy] = React.useState('expirationDate')
  const [sortOrder, setSortOrder] = React.useState<'asc' | 'desc'>('asc')
  const [page, setPage] = React.useState(1)
  const [total, setTotal] = React.useState(0)
  const [totalPages, setTotalPages] = React.useState(1)

  const [selected, setSelected] = React.useState<WarrantyRecord | null>(null)
  const closeDetails = useLinkedRecord('/api/v1/records/warranties', recordId, setSelected)
  const [formOpen, setFormOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<WarrantyRecord | null>(null)
  const [deleteTarget, setDeleteTarget] = React.useState<WarrantyRecord | null>(null)
  const [saving, setSaving] = React.useState(false)
  const [deleting, setDeleting] = React.useState(false)
  const [formError, setFormError] = React.useState<string | null>(null)

  const [product, setProduct] = React.useState('')
  const [manufacturer, setManufacturer] = React.useState('')
  const [purchaseDate, setPurchaseDate] = React.useState('')
  const [warrantyDuration, setWarrantyDuration] = React.useState('')
  const [expirationDate, setExpirationDate] = React.useState('')
  const [receiptDocIds, setReceiptDocIds] = React.useState<string[]>([])
  const [notes, setNotes] = React.useState('')

  React.useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput)
      setPage(1)
    }, 300)
    return () => clearTimeout(t)
  }, [searchInput])

  const fetchItems = React.useCallback(async () => {
    if (!isAuthLoaded) return
    if (!userId) {
      setUnauthenticated(true)
      setItems([])
      setTotal(0)
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const qs = new URLSearchParams({
        page: String(page),
        limit: '15',
        sortBy,
        sortOrder,
        ...(search ? { search } : {}),
        ...(expiryFilter !== 'ALL' ? { expiryStatus: expiryFilter } : {}),
      })
      const res = await fetch(`/api/v1/records/warranties?${qs.toString()}`)
      if (res.status === 401) {
        setUnauthenticated(true)
        setItems([])
        setTotal(0)
        return
      }
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to load warranties')
      setUnauthenticated(false)
      setItems(data.items || [])
      setTotal(data.pagination?.total || 0)
      setTotalPages(data.pagination?.totalPages || 1)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load warranties')
    } finally {
      setLoading(false)
    }
  }, [isAuthLoaded, userId, page, sortBy, sortOrder, search, expiryFilter])

  React.useEffect(() => {
    if (!isAuthLoaded) return
    let cancelled = false
    const run = async () => {
      if (!userId) {
        await Promise.resolve()
        if (cancelled) return
        setUnauthenticated(true)
        setItems([])
        setTotal(0)
        setLoading(false)
        return
      }
      try {
        const qs = new URLSearchParams({
          page: String(page),
          limit: '15',
          sortBy,
          sortOrder,
          ...(search ? { search } : {}),
          ...(expiryFilter !== 'ALL' ? { expiryStatus: expiryFilter } : {}),
        })
        const res = await fetch(`/api/v1/records/warranties?${qs.toString()}`)
        if (cancelled) return
        if (res.status === 401) {
          setUnauthenticated(true)
          setItems([])
          setTotal(0)
          return
        }
        const data = await res.json()
        if (cancelled) return
        if (!res.ok) throw new Error(data.error || 'Failed to load warranties')
        setError(null)
        setUnauthenticated(false)
        setItems(data.items || [])
        setTotal(data.pagination?.total || 0)
        setTotalPages(data.pagination?.totalPages || 1)
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load warranties')
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [isAuthLoaded, userId, page, sortBy, sortOrder, search, expiryFilter])

  const openCreate = () => {
    setEditing(null)
    setProduct('')
    setManufacturer('')
    setPurchaseDate('')
    setWarrantyDuration('1 year')
    setExpirationDate('')
    setReceiptDocIds([])
    setNotes('')
    setFormError(null)
    setFormOpen(true)
  }

  const openEdit = (item: WarrantyRecord) => {
    setEditing(item)
    setProduct(item.product)
    setManufacturer(item.manufacturer || '')
    setPurchaseDate(toDateInputValue(item.purchaseDate))
    setWarrantyDuration(item.warrantyDuration || '')
    setExpirationDate(toDateInputValue(item.expirationDate))
    setReceiptDocIds(item.receiptDocumentId ? [item.receiptDocumentId] : [])
    setNotes(item.notes || '')
    setFormError(null)
    setSelected(null)
    setFormOpen(true)
  }

  const handleAutoComputeExpiry = () => {
    const computed = computeWarrantyExpiration(purchaseDate, warrantyDuration)
    if (computed) {
      setExpirationDate(computed.toISOString().split('T')[0])
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setFormError(null)
    try {
      const payload = {
        product: product.trim(),
        manufacturer: manufacturer.trim() || null,
        purchaseDate: purchaseDate || null,
        warrantyDuration: warrantyDuration.trim() || null,
        expirationDate: expirationDate || null,
        receiptDocumentId: receiptDocIds[0] || null,
        notes: notes.trim() || null,
      }
      const url = editing ? `/api/v1/records/warranties/${editing.id}` : '/api/v1/records/warranties'
      const res = await fetch(url, {
        method: editing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Failed to save warranty')
      setFormOpen(false)
      await fetchItems()
      if (onChanged) onChanged()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save warranty')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      const res = await fetch(`/api/v1/records/warranties/${deleteTarget.id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error('Failed to delete warranty')
      if (selected?.id === deleteTarget.id) setSelected(null)
      setDeleteTarget(null)
      await fetchItems()
      if (onChanged) onChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed')
    } finally {
      setDeleting(false)
    }
  }

  const toggleSort = (field: string) => {
    if (sortBy === field) setSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'))
    else {
      setSortBy(field)
      setSortOrder('asc')
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="size-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search products or manufacturers..."
              className="h-9 pl-8 text-xs bg-card"
            />
          </div>

          <select
            aria-label="Filter by coverage status"
            value={expiryFilter}
            onChange={(e) => {
              setExpiryFilter(e.target.value)
              setPage(1)
            }}
            className="h-9 rounded-md border border-border bg-card px-2.5 text-xs"
          >
            <option value="ALL">All Coverage</option>
            <option value="ACTIVE">Active</option>
            <option value="EXPIRING_SOON">Expiring (60d)</option>
            <option value="EXPIRED">Expired</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          {onOpenConvert && (
            <Button variant="outline" size="sm" onClick={onOpenConvert} className="h-9 text-xs cursor-pointer">
              From Approved Doc
            </Button>
          )}
          <Button variant="forest" size="sm" onClick={openCreate} className="h-9 text-xs gap-1.5 cursor-pointer shadow-none">
            <Plus className="size-4" />
            Add Warranty
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive flex items-center gap-2">
          <AlertCircle className="size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <Card className="border-border bg-card shadow-none rounded-lg overflow-hidden">
        <CardContent className="p-0">
          {loading ? (
            <div className="p-8 text-center text-xs text-muted-foreground">Loading warranties...</div>
          ) : items.length === 0 ? (
            <div className="p-8">
              <EmptyState
                icon={ShieldCheck}
                title={unauthenticated ? 'Sign in to Track Warranties' : 'No Warranties Registered'}
                description={
                  unauthenticated
                    ? 'Sign in to track product warranties, expiration dates, and purchase receipts.'
                    : 'Register appliance, electronics, and equipment warranties linked directly to their purchase receipts and assets.'
                }
                actionLabel={unauthenticated ? undefined : 'Add Warranty'}
                onAction={unauthenticated ? undefined : openCreate}
                variant="muted"
              />
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-border bg-muted/50 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      <th className="py-3 px-4">
                        <button type="button" onClick={() => toggleSort('product')} className="inline-flex items-center gap-1 hover:text-foreground cursor-pointer">
                          Product <ArrowUpDown className="size-3" />
                        </button>
                      </th>
                      <th className="py-3 px-4 hidden sm:table-cell">Duration</th>
                      <th className="py-3 px-4">
                        <button type="button" onClick={() => toggleSort('expirationDate')} className="inline-flex items-center gap-1 hover:text-foreground cursor-pointer">
                          Expires <ArrowUpDown className="size-3" />
                        </button>
                      </th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 hidden md:table-cell">Linked Receipt</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70 text-xs">
                    {items.map((item) => {
                      const badge = getWarrantyStatus(item.expirationDate)
                      return (
                        <tr
                          key={item.id}
                          className="hover:bg-muted/40 transition-colors cursor-pointer"
                          onClick={() => setSelected(item)}
                        >
                          <td className="py-3 px-4">
                            <div className="font-medium text-foreground">{item.product}</div>
                            <div className="text-[11px] text-muted-foreground">
                              {item.manufacturer || 'Unknown manufacturer'}
                            </div>
                          </td>
                          <td className="py-3 px-4 hidden sm:table-cell text-muted-foreground">
                            {item.warrantyDuration || '—'}
                          </td>
                          <td className="py-3 px-4 text-foreground whitespace-nowrap">
                            {formatShortDate(item.expirationDate)}
                          </td>
                          <td className="py-3 px-4">
                            <span className={`inline-flex items-center px-2 py-0.5 rounded border text-[10px] font-medium ${badge.cls}`}>
                              {badge.label}
                            </span>
                          </td>
                          <td className="py-3 px-4 hidden md:table-cell" onClick={(e) => e.stopPropagation()}>
                            {item.receiptDocument ? (
                              <Link
                                href={`/documents/${item.receiptDocument.id}` as any}
                                className="inline-flex items-center gap-1 rounded bg-sage/60 px-2 py-0.5 text-[10px] font-medium text-forest hover:bg-sage"
                              >
                                <FileText className="size-2.5" />
                                <span className="max-w-[130px] truncate">{item.receiptDocument.name}</span>
                              </Link>
                            ) : (
                              <span className="text-[11px] text-muted-foreground">—</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                            <div className="inline-flex items-center gap-1">
                              <Button variant="ghost" size="sm" onClick={() => setSelected(item)} className="h-7 w-7 p-0" aria-label="View details">
                                <Eye className="size-3.5" />
                              </Button>
                              <Button variant="ghost" size="sm" onClick={() => openEdit(item)} className="h-7 w-7 p-0" aria-label="Edit warranty">
                                <Pencil className="size-3.5" />
                              </Button>
                              <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(item)} className="h-7 w-7 p-0 text-destructive hover:text-destructive" aria-label="Delete warranty">
                                <Trash2 className="size-3.5" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between px-4 py-3 border-t border-border bg-muted/30 text-xs text-muted-foreground">
                <span>Showing {items.length} of {total} warrant{total === 1 ? 'y' : 'ies'}</span>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="h-7 px-2 text-xs">
                    <ChevronLeft className="size-3.5" /> Prev
                  </Button>
                  <span className="text-[11px]">Page {page} of {totalPages}</span>
                  <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))} className="h-7 px-2 text-xs">
                    Next <ChevronRight className="size-3.5" />
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <RecordDetailDrawer
        open={Boolean(selected)}
        onClose={closeDetails}
        title={selected?.product || ''}
        subtitle={selected?.manufacturer || undefined}
        badge={selected ? <Badge variant="sage" size="sm" className="text-[10px]">WARRANTY · {getWarrantyStatus(selected.expirationDate).label}</Badge> : null}
        fields={
          selected
            ? [
                { label: 'Product', value: selected.product },
                { label: 'Manufacturer', value: selected.manufacturer || '—' },
                { label: 'Purchase Date', value: formatShortDate(selected.purchaseDate) },
                { label: 'Warranty Duration', value: selected.warrantyDuration || '—' },
                { label: 'Expiration Date', value: formatShortDate(selected.expirationDate) },
              ]
            : []
        }
        notes={selected?.notes}
        linkedDocuments={selected?.receiptDocument ? [selected.receiptDocument] : []}
        linkedRecords={[
          ...(selected?.assets || []).map((a) => ({
            label: a.name,
            sublabel: 'Linked Asset',
            href: '/records?tab=assets',
          })),
          ...(selected?.importantDates || []).map((d) => ({
            label: d.title,
            sublabel: `Reminder · ${formatShortDate(d.dueDate)}`,
            href: '/reminders',
          })),
        ]}
        onEdit={selected ? () => openEdit(selected) : undefined}
        onDelete={selected ? () => setDeleteTarget(selected) : undefined}
      />

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle serif>{editing ? 'Edit Warranty' : 'Add Warranty'}</DialogTitle>
            <DialogDescription>Store coverage terms, expiration dates, and link the original purchase receipt.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {formError && <div className="rounded-md border border-destructive/30 bg-destructive/5 p-2.5 text-xs text-destructive">{formError}</div>}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium">Product *</label>
                <Input required value={product} onChange={(e) => setProduct(e.target.value)} placeholder="e.g. MacBook Pro 16" className="h-9 text-xs" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Manufacturer</label>
                <Input value={manufacturer} onChange={(e) => setManufacturer(e.target.value)} placeholder="e.g. Apple" className="h-9 text-xs" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Purchase Date</label>
                <Input type="date" value={purchaseDate} onChange={(e) => setPurchaseDate(e.target.value)} className="h-9 text-xs" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Warranty Duration</label>
                <Input value={warrantyDuration} onChange={(e) => setWarrantyDuration(e.target.value)} placeholder="e.g. 2 years" className="h-9 text-xs" />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium">Expiration Date</label>
                  {purchaseDate && warrantyDuration && (
                    <button type="button" onClick={handleAutoComputeExpiry} className="text-[11px] text-forest hover:underline cursor-pointer">
                      Auto-calculate from purchase date
                    </button>
                  )}
                </div>
                <Input type="date" value={expirationDate} onChange={(e) => setExpirationDate(e.target.value)} className="h-9 text-xs" />
              </div>
            </div>

            <DocumentPicker
              documents={vaultDocuments}
              selectedIds={receiptDocIds}
              onChange={setReceiptDocIds}
              multiple={false}
              label="Linked Purchase Receipt / Warranty Card"
            />

            <div className="space-y-1">
              <label className="text-xs font-medium">Notes</label>
              <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Serial number, AppleCare agreement ID, claim instructions..." className="text-xs" />
            </div>

            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setFormOpen(false)} disabled={saving} className="text-xs">Cancel</Button>
              <Button type="submit" variant="forest" size="sm" disabled={saving} className="text-xs cursor-pointer">
                {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Warranty'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete Warranty"
        description={`Delete warranty record for "${deleteTarget?.product}"? Any linked asset or receipt document will remain intact.`}
        confirmLabel="Delete Warranty"
        variant="destructive"
        loading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  )
}
