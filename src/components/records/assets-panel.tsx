'use client'

import * as React from 'react'
import Link from 'next/link'
import { useAuth } from '@clerk/nextjs'
import {
  Package,
  Plus,
  Search,
  ArrowUpDown,
  FileText,
  ShieldCheck,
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
import { formatRecordCurrency } from '@/lib/records/schemas'
import { DocumentPicker } from './document-picker'
import { RecordDetailDrawer } from './record-detail-drawer'
import { useLinkedRecord } from '@/components/life-graph/use-linked-record'
import {
  LIFE_CATEGORY_LABELS,
  formatShortDate,
  toDateInputValue,
  type AssetRecord,
  type LinkedDocumentSummary,
} from './types'

interface AssetsPanelProps {
  recordId?: string | null
  vaultDocuments: LinkedDocumentSummary[]
  warrantyOptions: Array<{
    id: string
    label: string
    expirationDate?: string | null
    warrantyDuration?: string | null
  }>
  onChanged?: () => void
  onOpenConvert?: () => void
}

export function AssetsPanel({
  recordId,
  vaultDocuments,
  warrantyOptions,
  onChanged,
  onOpenConvert,
}: AssetsPanelProps) {
  const { isLoaded: isAuthLoaded, userId } = useAuth()
  const [items, setItems] = React.useState<AssetRecord[]>([])
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [unauthenticated, setUnauthenticated] = React.useState(false)

  const [searchInput, setSearchInput] = React.useState('')
  const [search, setSearch] = React.useState('')
  const [categoryFilter, setCategoryFilter] = React.useState('ALL')
  const [warrantyFilter, setWarrantyFilter] = React.useState('ALL')
  const [sortBy, setSortBy] = React.useState('createdAt')
  const [sortOrder, setSortOrder] = React.useState<'asc' | 'desc'>('desc')
  const [page, setPage] = React.useState(1)
  const [total, setTotal] = React.useState(0)
  const [totalPages, setTotalPages] = React.useState(1)

  const [selected, setSelected] = React.useState<AssetRecord | null>(null)
  const closeDetails = useLinkedRecord('/api/v1/records/assets', recordId, setSelected)
  const [formOpen, setFormOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<AssetRecord | null>(null)
  const [deleteTarget, setDeleteTarget] = React.useState<AssetRecord | null>(null)
  const [saving, setSaving] = React.useState(false)
  const [deleting, setDeleting] = React.useState(false)
  const [formError, setFormError] = React.useState<string | null>(null)

  const [name, setName] = React.useState('')
  const [category, setCategory] = React.useState('PROPERTY_VEHICLE')
  const [identifier, setIdentifier] = React.useState('')
  const [purchaseDate, setPurchaseDate] = React.useState('')
  const [purchasePrice, setPurchasePrice] = React.useState('')
  const [currency, setCurrency] = React.useState('USD')
  const [warrantyId, setWarrantyId] = React.useState('')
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
        ...(categoryFilter !== 'ALL' ? { category: categoryFilter } : {}),
        ...(warrantyFilter !== 'ALL' ? { hasWarranty: warrantyFilter } : {}),
      })
      const res = await fetch(`/api/v1/records/assets?${qs.toString()}`)
      if (res.status === 401) {
        setUnauthenticated(true)
        setItems([])
        setTotal(0)
        return
      }
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to load assets')
      setUnauthenticated(false)
      setItems(data.items || [])
      setTotal(data.pagination?.total || 0)
      setTotalPages(data.pagination?.totalPages || 1)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load assets')
    } finally {
      setLoading(false)
    }
  }, [isAuthLoaded, userId, page, sortBy, sortOrder, search, categoryFilter, warrantyFilter])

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
          ...(categoryFilter !== 'ALL' ? { category: categoryFilter } : {}),
          ...(warrantyFilter !== 'ALL' ? { hasWarranty: warrantyFilter } : {}),
        })
        const res = await fetch(`/api/v1/records/assets?${qs.toString()}`)
        if (cancelled) return
        if (res.status === 401) {
          setUnauthenticated(true)
          setItems([])
          setTotal(0)
          return
        }
        const data = await res.json()
        if (cancelled) return
        if (!res.ok) throw new Error(data.error || 'Failed to load assets')
        setError(null)
        setUnauthenticated(false)
        setItems(data.items || [])
        setTotal(data.pagination?.total || 0)
        setTotalPages(data.pagination?.totalPages || 1)
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load assets')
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
  }, [isAuthLoaded, userId, page, sortBy, sortOrder, search, categoryFilter, warrantyFilter])

  const openCreate = () => {
    setEditing(null)
    setName('')
    setCategory('RECEIPTS_WARRANTIES')
    setIdentifier('')
    setPurchaseDate('')
    setPurchasePrice('')
    setCurrency('USD')
    setWarrantyId('')
    setReceiptDocIds([])
    setNotes('')
    setFormError(null)
    setFormOpen(true)
  }

  const openEdit = (item: AssetRecord) => {
    setEditing(item)
    setName(item.name)
    setCategory(item.category)
    setIdentifier(item.identifier || '')
    setPurchaseDate(toDateInputValue(item.purchaseDate))
    setPurchasePrice(
      item.purchasePrice != null
        ? String(item.purchasePrice)
        : item.estimatedValue != null
        ? String(item.estimatedValue)
        : ''
    )
    setCurrency(item.currency || 'USD')
    setWarrantyId(item.warrantyId || '')
    setReceiptDocIds(item.receiptDocumentId ? [item.receiptDocumentId] : [])
    setNotes(item.notes || item.description || '')
    setFormError(null)
    setSelected(null)
    setFormOpen(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setFormError(null)
    try {
      const numericPrice = purchasePrice !== '' ? Number(purchasePrice) : null
      const payload = {
        name: name.trim(),
        category,
        identifier: identifier.trim() || null,
        purchaseDate: purchaseDate || null,
        purchasePrice: numericPrice,
        estimatedValue: numericPrice,
        currency: currency.trim().toUpperCase() || 'USD',
        warrantyId: warrantyId || null,
        receiptDocumentId: receiptDocIds[0] || null,
        notes: notes.trim() || null,
      }
      const url = editing ? `/api/v1/records/assets/${editing.id}` : '/api/v1/records/assets'
      const res = await fetch(url, {
        method: editing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Failed to save asset')
      setFormOpen(false)
      await fetchItems()
      if (onChanged) onChanged()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save asset')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      const res = await fetch(`/api/v1/records/assets/${deleteTarget.id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error('Failed to delete asset')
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

  const getAssetDocuments = (asset: AssetRecord | null): LinkedDocumentSummary[] => {
    if (!asset) return []
    const map = new Map<string, LinkedDocumentSummary>()
    if (asset.receiptDocument) map.set(asset.receiptDocument.id, asset.receiptDocument)
    for (const d of asset.documents || []) map.set(d.id, d)
    return Array.from(map.values())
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
              placeholder="Search assets, serials, notes..."
              className="h-9 pl-8 text-xs bg-card"
            />
          </div>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value)
              setPage(1)
            }}
            className="h-9 rounded-md border border-border bg-card px-2.5 text-xs"
          >
            <option value="ALL">All Categories</option>
            {Object.entries(LIFE_CATEGORY_LABELS).map(([k, lbl]) => (
              <option key={k} value={k}>{lbl}</option>
            ))}
          </select>

          <select
            aria-label="Filter by warranty status"
            value={warrantyFilter}
            onChange={(e) => {
              setWarrantyFilter(e.target.value)
              setPage(1)
            }}
            className="h-9 rounded-md border border-border bg-card px-2.5 text-xs"
          >
            <option value="ALL">Warranty: Any</option>
            <option value="true">Has Linked Warranty</option>
            <option value="false">No Warranty Linked</option>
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
            Add Asset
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
            <div className="p-8 text-center text-xs text-muted-foreground">Loading personal assets...</div>
          ) : items.length === 0 ? (
            <div className="p-8">
              <EmptyState
                icon={Package}
                title={unauthenticated ? 'Sign in to Manage Assets' : 'No Personal Assets Registered'}
                description={
                  unauthenticated
                    ? 'Sign in to catalog laptops, vehicles, appliances, and property with linked receipts and warranties.'
                    : 'Register high-value items like a laptop, vehicle, or appliance and connect them directly to their purchase receipt and warranty record.'
                }
                actionLabel={unauthenticated ? undefined : 'Add Personal Asset'}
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
                        <button type="button" onClick={() => toggleSort('name')} className="inline-flex items-center gap-1 hover:text-foreground cursor-pointer">
                          Item <ArrowUpDown className="size-3" />
                        </button>
                      </th>
                      <th className="py-3 px-4 hidden sm:table-cell">Category</th>
                      <th className="py-3 px-4">
                        <button type="button" onClick={() => toggleSort('purchaseDate')} className="inline-flex items-center gap-1 hover:text-foreground cursor-pointer">
                          Purchased <ArrowUpDown className="size-3" />
                        </button>
                      </th>
                      <th className="py-3 px-4">
                        <button type="button" onClick={() => toggleSort('purchasePrice')} className="inline-flex items-center gap-1 hover:text-foreground cursor-pointer">
                          Price <ArrowUpDown className="size-3" />
                        </button>
                      </th>
                      <th className="py-3 px-4 hidden md:table-cell">Warranty</th>
                      <th className="py-3 px-4 hidden lg:table-cell">Receipt</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70 text-xs">
                    {items.map((item) => (
                      <tr
                        key={item.id}
                        className="hover:bg-muted/40 transition-colors cursor-pointer"
                        onClick={() => setSelected(item)}
                      >
                        <td className="py-3 px-4">
                          <div className="font-medium text-foreground">{item.name}</div>
                          {item.identifier && (
                            <div className="text-[10px] font-mono text-muted-foreground">{item.identifier}</div>
                          )}
                        </td>
                        <td className="py-3 px-4 hidden sm:table-cell">
                          <Badge variant="sage" size="sm" className="text-[10px]">
                            {LIFE_CATEGORY_LABELS[item.category] || item.category}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 text-foreground whitespace-nowrap">
                          {formatShortDate(item.purchaseDate)}
                        </td>
                        <td className="py-3 px-4 font-mono font-medium text-foreground">
                          {formatRecordCurrency(item.purchasePrice ?? item.estimatedValue, item.currency)}
                        </td>
                        <td className="py-3 px-4 hidden md:table-cell">
                          {item.warranty ? (
                            <div className="inline-flex items-center gap-1.5 text-[11px] text-forest">
                              <ShieldCheck className="size-3.5 shrink-0" />
                              <span>
                                {item.warranty.expirationDate
                                  ? `Exp ${formatShortDate(item.warranty.expirationDate)}`
                                  : item.warranty.warrantyDuration || 'Covered'}
                              </span>
                            </div>
                          ) : (
                            <span className="text-[11px] text-muted-foreground">—</span>
                          )}
                        </td>
                        <td className="py-3 px-4 hidden lg:table-cell" onClick={(e) => e.stopPropagation()}>
                          {item.receiptDocument ? (
                            <Link
                              href={`/documents/${item.receiptDocument.id}` as any}
                              className="inline-flex items-center gap-1 rounded bg-sage/60 px-2 py-0.5 text-[10px] font-medium text-forest hover:bg-sage"
                            >
                              <FileText className="size-2.5" />
                              <span className="max-w-[120px] truncate">{item.receiptDocument.name}</span>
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
                            <Button variant="ghost" size="sm" onClick={() => openEdit(item)} className="h-7 w-7 p-0" aria-label="Edit asset">
                              <Pencil className="size-3.5" />
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(item)} className="h-7 w-7 p-0 text-destructive hover:text-destructive" aria-label="Delete asset">
                              <Trash2 className="size-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between px-4 py-3 border-t border-border bg-muted/30 text-xs text-muted-foreground">
                <span>Showing {items.length} of {total} asset{total === 1 ? '' : 's'}</span>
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
        graphSource={selected ? { kind: 'ASSET', id: selected.id } : undefined}
        title={selected?.name || ''}
        subtitle={selected ? LIFE_CATEGORY_LABELS[selected.category] || selected.category : ''}
        badge={selected ? <Badge variant="sage" size="sm" className="text-[10px]">ASSET</Badge> : null}
        fields={
          selected
            ? [
                { label: 'Category', value: LIFE_CATEGORY_LABELS[selected.category] || selected.category },
                { label: 'Purchase Date', value: formatShortDate(selected.purchaseDate) },
                {
                  label: 'Purchase Price',
                  value: formatRecordCurrency(selected.purchasePrice ?? selected.estimatedValue, selected.currency),
                },
                { label: 'Serial / Identifier', value: selected.identifier || '—' },
                {
                  label: 'Warranty Coverage',
                  value: selected.warranty
                    ? `${selected.warranty.product}${selected.warranty.expirationDate ? ` (Expires ${formatShortDate(selected.warranty.expirationDate)})` : ''}`
                    : 'Not linked',
                },
              ]
            : []
        }
        notes={selected?.notes || selected?.description}
        linkedDocuments={getAssetDocuments(selected)}
        linkedRecords={[
          ...(selected?.warranty
            ? [
                {
                  label: `Warranty: ${selected.warranty.product}`,
                  sublabel: selected.warranty.expirationDate
                    ? `Expires ${formatShortDate(selected.warranty.expirationDate)}`
                    : selected.warranty.warrantyDuration || 'Active warranty record',
                  href: '/records?tab=warranties',
                },
              ]
            : []),
          ...(selected?.reminders || []).map((r) => ({
            label: r.title,
            sublabel: `Important Date · ${formatShortDate(r.dueDate)}`,
            href: '/reminders',
          })),
        ]}
        onEdit={selected ? () => openEdit(selected) : undefined}
        onDelete={selected ? () => setDeleteTarget(selected) : undefined}
      />

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle serif>{editing ? 'Edit Personal Asset' : 'Add Personal Asset'}</DialogTitle>
            <DialogDescription>
              Catalog a tangible asset and connect its purchase receipt and warranty record.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {formError && <div className="rounded-md border border-destructive/30 bg-destructive/5 p-2.5 text-xs text-destructive">{formError}</div>}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium">Item Name *</label>
                <Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. MacBook Pro 16" className="h-9 text-xs" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Category</label>
                <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full h-9 rounded-md border border-border bg-card px-2.5 text-xs">
                  {Object.entries(LIFE_CATEGORY_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>{lbl}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Purchase Date</label>
                <Input type="date" value={purchaseDate} onChange={(e) => setPurchaseDate(e.target.value)} className="h-9 text-xs" />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2 space-y-1">
                  <label className="text-xs font-medium">Purchase Price</label>
                  <Input type="number" step="0.01" min="0" value={purchasePrice} onChange={(e) => setPurchasePrice(e.target.value)} placeholder="2499.00" className="h-9 text-xs" />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium">Currency</label>
                  <Input value={currency} onChange={(e) => setCurrency(e.target.value.toUpperCase())} className="h-9 text-xs uppercase" />
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Serial / VIN / Policy #</label>
                <Input value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="Optional identifier" className="h-9 text-xs font-mono" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Linked Warranty Record</label>
                <select value={warrantyId} onChange={(e) => setWarrantyId(e.target.value)} className="w-full h-9 rounded-md border border-border bg-card px-2.5 text-xs">
                  <option value="">No warranty linked</option>
                  {warrantyOptions.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.label}{w.expirationDate ? ` (Exp ${formatShortDate(w.expirationDate)})` : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <DocumentPicker
              documents={vaultDocuments}
              selectedIds={receiptDocIds}
              onChange={setReceiptDocIds}
              multiple={false}
              label="Linked Purchase Receipt"
            />

            <div className="space-y-1">
              <label className="text-xs font-medium">Notes</label>
              <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Specs, store location, insurance rider notes..." className="text-xs" />
            </div>

            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setFormOpen(false)} disabled={saving} className="text-xs">Cancel</Button>
              <Button type="submit" variant="forest" size="sm" disabled={saving} className="text-xs cursor-pointer">
                {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Asset'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete Asset"
        description={`Delete "${deleteTarget?.name}" from your assets inventory? Linked receipts and warranty records will remain intact.`}
        confirmLabel="Delete Asset"
        variant="destructive"
        loading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  )
}
