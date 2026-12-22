'use client'

import * as React from 'react'
import Link from 'next/link'
import { useAuth } from '@clerk/nextjs'
import {
  CreditCard,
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
import { formatRecordCurrency, normalizeMonthlyCost, type BillingFrequency } from '@/lib/records/schemas'
import { DocumentPicker } from './document-picker'
import { RecordDetailDrawer } from './record-detail-drawer'
import { useLinkedRecord } from '@/components/life-graph/use-linked-record'
import {
  FREQUENCY_LABELS,
  formatShortDate,
  toDateInputValue,
  type LinkedDocumentSummary,
  type SubscriptionRecord,
} from './types'

interface SubscriptionsPanelProps {
  recordId?: string | null
  vaultDocuments: LinkedDocumentSummary[]
  onChanged?: () => void
  onOpenConvert?: () => void
}

const STATUS_BADGE: Record<string, string> = {
  ACTIVE: 'bg-sage text-forest border-forest/20',
  TRIAL: 'bg-amber-50 text-amber-800 border-amber-200',
  PAUSED: 'bg-stone-100 text-stone-700 border-stone-200',
  CANCELLED: 'bg-rose-50 text-rose-700 border-rose-200',
  EXPIRED: 'bg-stone-100 text-stone-600 border-stone-200',
}

export function SubscriptionsPanel({
  recordId,
  vaultDocuments,
  onChanged,
  onOpenConvert,
}: SubscriptionsPanelProps) {
  const { isLoaded: isAuthLoaded, userId } = useAuth()
  const [items, setItems] = React.useState<SubscriptionRecord[]>([])
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [unauthenticated, setUnauthenticated] = React.useState(false)

  // Query state
  const [searchInput, setSearchInput] = React.useState('')
  const [search, setSearch] = React.useState('')
  const [statusFilter, setStatusFilter] = React.useState('ALL')
  const [freqFilter, setFreqFilter] = React.useState('ALL')
  const [sortBy, setSortBy] = React.useState('nextPaymentDate')
  const [sortOrder, setSortOrder] = React.useState<'asc' | 'desc'>('asc')
  const [page, setPage] = React.useState(1)
  const [total, setTotal] = React.useState(0)
  const [totalPages, setTotalPages] = React.useState(1)

  // Detail & Dialog state
  const [selected, setSelected] = React.useState<SubscriptionRecord | null>(null)
  const closeDetails = useLinkedRecord('/api/v1/records/subscriptions', recordId, setSelected)
  const [formOpen, setFormOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<SubscriptionRecord | null>(null)
  const [deleteTarget, setDeleteTarget] = React.useState<SubscriptionRecord | null>(null)
  const [saving, setSaving] = React.useState(false)
  const [deleting, setDeleting] = React.useState(false)
  const [formError, setFormError] = React.useState<string | null>(null)

  // Form fields
  const [name, setName] = React.useState('')
  const [provider, setProvider] = React.useState('')
  const [price, setPrice] = React.useState('')
  const [currency, setCurrency] = React.useState('USD')
  const [billingFrequency, setBillingFrequency] = React.useState<string>('MONTHLY')
  const [nextPaymentDate, setNextPaymentDate] = React.useState('')
  const [startDate, setStartDate] = React.useState('')
  const [status, setStatus] = React.useState('ACTIVE')
  const [notes, setNotes] = React.useState('')
  const [documentIds, setDocumentIds] = React.useState<string[]>([])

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
        ...(statusFilter !== 'ALL' ? { status: statusFilter } : {}),
        ...(freqFilter !== 'ALL' ? { billingFrequency: freqFilter } : {}),
      })
      const res = await fetch(`/api/v1/records/subscriptions?${qs.toString()}`)
      if (res.status === 401) {
        setUnauthenticated(true)
        setItems([])
        setTotal(0)
        return
      }
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to load subscriptions')
      setUnauthenticated(false)
      setItems(data.items || [])
      setTotal(data.pagination?.total || 0)
      setTotalPages(data.pagination?.totalPages || 1)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load subscriptions')
    } finally {
      setLoading(false)
    }
  }, [isAuthLoaded, userId, page, sortBy, sortOrder, search, statusFilter, freqFilter])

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
          ...(statusFilter !== 'ALL' ? { status: statusFilter } : {}),
          ...(freqFilter !== 'ALL' ? { billingFrequency: freqFilter } : {}),
        })
        const res = await fetch(`/api/v1/records/subscriptions?${qs.toString()}`)
        if (cancelled) return
        if (res.status === 401) {
          setUnauthenticated(true)
          setItems([])
          setTotal(0)
          return
        }
        const data = await res.json()
        if (cancelled) return
        if (!res.ok) throw new Error(data.error || 'Failed to load subscriptions')
        setError(null)
        setUnauthenticated(false)
        setItems(data.items || [])
        setTotal(data.pagination?.total || 0)
        setTotalPages(data.pagination?.totalPages || 1)
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load subscriptions')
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
  }, [isAuthLoaded, userId, page, sortBy, sortOrder, search, statusFilter, freqFilter])

  const openCreate = () => {
    setEditing(null)
    setName('')
    setProvider('')
    setPrice('')
    setCurrency('USD')
    setBillingFrequency('MONTHLY')
    setNextPaymentDate('')
    setStartDate(new Date().toISOString().split('T')[0])
    setStatus('ACTIVE')
    setNotes('')
    setDocumentIds([])
    setFormError(null)
    setFormOpen(true)
  }

  const openEdit = (item: SubscriptionRecord) => {
    setEditing(item)
    setName(item.name)
    setProvider(item.provider)
    setPrice(String(item.price))
    setCurrency(item.currency || 'USD')
    setBillingFrequency(item.billingFrequency)
    setNextPaymentDate(toDateInputValue(item.nextPaymentDate))
    setStartDate(toDateInputValue(item.startDate))
    setStatus(item.status)
    setNotes(item.notes || '')
    setDocumentIds((item.documents || []).map((d) => d.id))
    setFormError(null)
    setSelected(null)
    setFormOpen(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setFormError(null)
    try {
      const payload = {
        name: name.trim(),
        provider: provider.trim(),
        price: Number(price || 0),
        currency: currency.trim().toUpperCase(),
        billingFrequency,
        nextPaymentDate: nextPaymentDate || null,
        startDate: startDate || null,
        status,
        notes: notes.trim() || null,
        documentIds,
      }
      const url = editing
        ? `/api/v1/records/subscriptions/${editing.id}`
        : '/api/v1/records/subscriptions'
      const res = await fetch(url, {
        method: editing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Failed to save subscription')
      setFormOpen(false)
      await fetchItems()
      if (onChanged) onChanged()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save subscription')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      const res = await fetch(`/api/v1/records/subscriptions/${deleteTarget.id}`, {
        method: 'DELETE',
      })
      if (!res.ok) {
        const d = await res.json().catch(() => ({}))
        throw new Error(d.error || 'Failed to delete subscription')
      }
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
    if (sortBy === field) {
      setSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortBy(field)
      setSortOrder('asc')
    }
  }

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="size-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search subscriptions or providers..."
              className="h-9 pl-8 text-xs bg-card"
            />
          </div>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value)
              setPage(1)
            }}
            className="h-9 rounded-md border border-border bg-card px-2.5 text-xs text-foreground"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="TRIAL">Trial</option>
            <option value="PAUSED">Paused</option>
            <option value="CANCELLED">Cancelled</option>
            <option value="EXPIRED">Expired</option>
          </select>

          <select
            aria-label="Filter by frequency"
            value={freqFilter}
            onChange={(e) => {
              setFreqFilter(e.target.value)
              setPage(1)
            }}
            className="h-9 rounded-md border border-border bg-card px-2.5 text-xs text-foreground"
          >
            <option value="ALL">All Frequencies</option>
            {Object.entries(FREQUENCY_LABELS).map(([k, lbl]) => (
              <option key={k} value={k}>{lbl}</option>
            ))}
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
            Add Subscription
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive flex items-center gap-2">
          <AlertCircle className="size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Table Card */}
      <Card className="border-border bg-card shadow-none rounded-lg overflow-hidden">
        <CardContent className="p-0">
          {loading ? (
            <div className="p-8 text-center text-xs text-muted-foreground">Loading subscriptions...</div>
          ) : items.length === 0 ? (
            <div className="p-8">
              <EmptyState
                icon={CreditCard}
                title={unauthenticated ? 'Sign in to Manage Subscriptions' : 'No Subscriptions Tracked Yet'}
                description={
                  unauthenticated
                    ? 'Sign in to track recurring services, renewal dates, and linked invoices in your personal vault.'
                    : 'Track software memberships, utilities, cloud storage, and recurring services connected directly to their supporting invoices.'
                }
                actionLabel={unauthenticated ? undefined : 'Add Subscription'}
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
                          Service <ArrowUpDown className="size-3" />
                        </button>
                      </th>
                      <th className="py-3 px-4">
                        <button type="button" onClick={() => toggleSort('price')} className="inline-flex items-center gap-1 hover:text-foreground cursor-pointer">
                          Price <ArrowUpDown className="size-3" />
                        </button>
                      </th>
                      <th className="py-3 px-4 hidden sm:table-cell">Frequency</th>
                      <th className="py-3 px-4">
                        <button type="button" onClick={() => toggleSort('nextPaymentDate')} className="inline-flex items-center gap-1 hover:text-foreground cursor-pointer">
                          Next Payment <ArrowUpDown className="size-3" />
                        </button>
                      </th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 hidden md:table-cell">Documents</th>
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
                          <div className="text-[11px] text-muted-foreground">{item.provider}</div>
                        </td>
                        <td className="py-3 px-4 font-mono font-medium text-foreground">
                          {formatRecordCurrency(item.price, item.currency)}
                          <div className="text-[10px] font-sans text-muted-foreground">
                            ~{formatRecordCurrency(normalizeMonthlyCost(item.price, item.billingFrequency as BillingFrequency, item.currency), item.currency)}/mo
                          </div>
                        </td>
                        <td className="py-3 px-4 hidden sm:table-cell text-muted-foreground">
                          {FREQUENCY_LABELS[item.billingFrequency] || item.billingFrequency}
                        </td>
                        <td className="py-3 px-4 text-foreground whitespace-nowrap">
                          {formatShortDate(item.nextPaymentDate)}
                        </td>
                        <td className="py-3 px-4">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded border text-[10px] font-medium ${STATUS_BADGE[item.status] || 'bg-stone-100 text-stone-700'}`}>
                            {item.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 hidden md:table-cell" onClick={(e) => e.stopPropagation()}>
                          {item.documents?.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {item.documents.slice(0, 2).map((doc) => (
                                <Link
                                  key={doc.id}
                                  href={`/documents/${doc.id}` as any}
                                  className="inline-flex items-center gap-1 rounded bg-sage/60 px-2 py-0.5 text-[10px] font-medium text-forest hover:bg-sage"
                                >
                                  <FileText className="size-2.5" />
                                  <span className="max-w-[110px] truncate">{doc.name}</span>
                                </Link>
                              ))}
                              {item.documents.length > 2 && (
                                <span className="text-[10px] text-muted-foreground">+{item.documents.length - 2}</span>
                              )}
                            </div>
                          ) : (
                            <span className="text-[11px] text-muted-foreground">—</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          <div className="inline-flex items-center gap-1">
                            <Button variant="ghost" size="sm" onClick={() => setSelected(item)} className="h-7 w-7 p-0" aria-label="View details">
                              <Eye className="size-3.5" />
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => openEdit(item)} className="h-7 w-7 p-0" aria-label="Edit subscription">
                              <Pencil className="size-3.5" />
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(item)} className="h-7 w-7 p-0 text-destructive hover:text-destructive" aria-label="Delete subscription">
                              <Trash2 className="size-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination Footer */}
              <div className="flex items-center justify-between px-4 py-3 border-t border-border bg-muted/30 text-xs text-muted-foreground">
                <span>
                  Showing {items.length} of {total} subscription{total === 1 ? '' : 's'}
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="h-7 px-2 text-xs"
                  >
                    <ChevronLeft className="size-3.5" /> Prev
                  </Button>
                  <span className="text-[11px]">Page {page} of {totalPages}</span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="h-7 px-2 text-xs"
                  >
                    Next <ChevronRight className="size-3.5" />
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Detail Drawer */}
      <RecordDetailDrawer
        open={Boolean(selected)}
        onClose={closeDetails}
        graphSource={selected ? { kind: 'SUBSCRIPTION', id: selected.id } : undefined}
        title={selected?.name || ''}
        subtitle={selected?.provider}
        badge={
          selected ? (
            <Badge variant="sage" size="sm" className="text-[10px]">
              SUBSCRIPTION · {selected.status}
            </Badge>
          ) : null
        }
        fields={
          selected
            ? [
                { label: 'Provider', value: selected.provider },
                { label: 'Price', value: formatRecordCurrency(selected.price, selected.currency) },
                { label: 'Billing Frequency', value: FREQUENCY_LABELS[selected.billingFrequency] || selected.billingFrequency },
                {
                  label: 'Monthly equivalent at listed price',
                  value: formatRecordCurrency(
                    normalizeMonthlyCost(selected.price, selected.billingFrequency as BillingFrequency, selected.currency),
                    selected.currency
                  ),
                },
                { label: 'Next Payment', value: formatShortDate(selected.nextPaymentDate) },
                { label: 'Start Date', value: formatShortDate(selected.startDate) },
              ]
            : []
        }
        notes={selected?.notes}
        linkedDocuments={selected?.documents || []}
        linkedRecords={(selected?.importantDates || []).map((d) => ({
          label: d.title,
          sublabel: `Important Date · ${formatShortDate(d.dueDate)} (${d.status})`,
          href: '/reminders',
        }))}
        onEdit={selected ? () => openEdit(selected) : undefined}
        onDelete={selected ? () => setDeleteTarget(selected) : undefined}
      />

      {/* Create / Edit Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle serif>{editing ? 'Edit Subscription' : 'Add Subscription'}</DialogTitle>
            <DialogDescription>
              Track recurring subscription pricing, renewal cycle, and link supporting invoices from your vault.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {formError && (
              <div className="rounded-md border border-destructive/30 bg-destructive/5 p-2.5 text-xs text-destructive">
                {formError}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium">Name *</label>
                <Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. iCloud+ 2TB" className="h-9 text-xs" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Provider *</label>
                <Input required value={provider} onChange={(e) => setProvider(e.target.value)} placeholder="e.g. Apple" className="h-9 text-xs" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Price *</label>
                <Input required type="number" step="any" min="0" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="9.99" className="h-9 text-xs" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Currency</label>
                <Input value={currency} onChange={(e) => setCurrency(e.target.value.toUpperCase())} placeholder="USD" className="h-9 text-xs uppercase" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Billing Frequency</label>
                <select value={billingFrequency} onChange={(e) => setBillingFrequency(e.target.value)} className="w-full h-9 rounded-md border border-border bg-card px-2.5 text-xs">
                  {Object.entries(FREQUENCY_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>{lbl}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Status</label>
                <select value={status} onChange={(e) => setStatus(e.target.value)} className="w-full h-9 rounded-md border border-border bg-card px-2.5 text-xs">
                  <option value="ACTIVE">Active</option>
                  <option value="TRIAL">Trial</option>
                  <option value="PAUSED">Paused</option>
                  <option value="CANCELLED">Cancelled</option>
                  <option value="EXPIRED">Expired</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Next Payment Date</label>
                <Input type="date" value={nextPaymentDate} onChange={(e) => setNextPaymentDate(e.target.value)} className="h-9 text-xs" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Start Date</label>
                <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="h-9 text-xs" />
              </div>
            </div>

            <DocumentPicker
              documents={vaultDocuments}
              selectedIds={documentIds}
              onChange={setDocumentIds}
              multiple
              label="Linked Invoices & Supporting Documents"
            />

            <div className="space-y-1">
              <label className="text-xs font-medium">Notes</label>
              <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Account email, cancellation terms, plan tier..." className="text-xs" />
            </div>

            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setFormOpen(false)} disabled={saving} className="text-xs">
                Cancel
              </Button>
              <Button type="submit" variant="forest" size="sm" disabled={saving} className="text-xs cursor-pointer">
                {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Subscription'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete Subscription"
        description={`Are you sure you want to delete "${deleteTarget?.name}"? Linked vault documents will remain safely stored in your vault.`}
        confirmLabel="Delete Subscription"
        variant="destructive"
        loading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  )
}
