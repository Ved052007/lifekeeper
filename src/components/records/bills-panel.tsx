'use client'

import * as React from 'react'
import Link from 'next/link'
import { useAuth } from '@clerk/nextjs'
import {
  Receipt,
  Plus,
  Search,
  ArrowUpDown,
  FileText,
  Pencil,
  Trash2,
  Eye,
  CheckCircle2,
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
  FREQUENCY_LABELS,
  formatShortDate,
  toDateInputValue,
  type BillRecord,
  type LinkedDocumentSummary,
} from './types'

interface BillsPanelProps {
  recordId?: string | null
  vaultDocuments: LinkedDocumentSummary[]
  onChanged?: () => void
  onOpenConvert?: () => void
}

const PAYMENT_STATUS_STYLE: Record<string, string> = {
  UPCOMING: 'bg-sage text-forest border-forest/20',
  DUE_SOON: 'bg-amber-50 text-amber-800 border-amber-200',
  PAID: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  OVERDUE: 'bg-[#B9785C]/15 text-[#8E4F35] border-[#B9785C]/40',
  CANCELLED: 'bg-stone-100 text-stone-600 border-stone-200',
}

export function BillsPanel({ recordId, vaultDocuments, onChanged, onOpenConvert }: BillsPanelProps) {
  const { isLoaded: isAuthLoaded, userId } = useAuth()
  const [items, setItems] = React.useState<BillRecord[]>([])
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [unauthenticated, setUnauthenticated] = React.useState(false)

  const [searchInput, setSearchInput] = React.useState('')
  const [search, setSearch] = React.useState('')
  const [statusFilter, setStatusFilter] = React.useState('ALL')
  const [freqFilter, setFreqFilter] = React.useState('ALL')
  const [sortBy, setSortBy] = React.useState('dueDate')
  const [sortOrder, setSortOrder] = React.useState<'asc' | 'desc'>('asc')
  const [page, setPage] = React.useState(1)
  const [total, setTotal] = React.useState(0)
  const [totalPages, setTotalPages] = React.useState(1)

  const [selected, setSelected] = React.useState<BillRecord | null>(null)
  const closeDetails = useLinkedRecord('/api/v1/records/bills', recordId, setSelected)
  const [formOpen, setFormOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<BillRecord | null>(null)
  const [deleteTarget, setDeleteTarget] = React.useState<BillRecord | null>(null)
  const [saving, setSaving] = React.useState(false)
  const [deleting, setDeleting] = React.useState(false)
  const [formError, setFormError] = React.useState<string | null>(null)

  const [provider, setProvider] = React.useState('')
  const [amount, setAmount] = React.useState('')
  const [currency, setCurrency] = React.useState('USD')
  const [dueDate, setDueDate] = React.useState('')
  const [billingFrequency, setBillingFrequency] = React.useState('MONTHLY')
  const [paymentStatus, setPaymentStatus] = React.useState('UPCOMING')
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
        ...(statusFilter !== 'ALL' ? { paymentStatus: statusFilter } : {}),
        ...(freqFilter !== 'ALL' ? { billingFrequency: freqFilter } : {}),
      })
      const res = await fetch(`/api/v1/records/bills?${qs.toString()}`)
      if (res.status === 401) {
        setUnauthenticated(true)
        setItems([])
        setTotal(0)
        return
      }
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to load bills')
      setUnauthenticated(false)
      setItems(data.items || [])
      setTotal(data.pagination?.total || 0)
      setTotalPages(data.pagination?.totalPages || 1)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load bills')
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
          ...(statusFilter !== 'ALL' ? { paymentStatus: statusFilter } : {}),
          ...(freqFilter !== 'ALL' ? { billingFrequency: freqFilter } : {}),
        })
        const res = await fetch(`/api/v1/records/bills?${qs.toString()}`)
        if (cancelled) return
        if (res.status === 401) {
          setUnauthenticated(true)
          setItems([])
          setTotal(0)
          return
        }
        const data = await res.json()
        if (cancelled) return
        if (!res.ok) throw new Error(data.error || 'Failed to load bills')
        setError(null)
        setUnauthenticated(false)
        setItems(data.items || [])
        setTotal(data.pagination?.total || 0)
        setTotalPages(data.pagination?.totalPages || 1)
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load bills')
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
    setProvider('')
    setAmount('')
    setCurrency('USD')
    setDueDate(new Date().toISOString().split('T')[0])
    setBillingFrequency('MONTHLY')
    setPaymentStatus('UPCOMING')
    setNotes('')
    setDocumentIds([])
    setFormError(null)
    setFormOpen(true)
  }

  const openEdit = (item: BillRecord) => {
    setEditing(item)
    setProvider(item.provider)
    setAmount(String(item.amount))
    setCurrency(item.currency || 'USD')
    setDueDate(toDateInputValue(item.dueDate))
    setBillingFrequency(item.billingFrequency)
    setPaymentStatus(item.paymentStatus)
    setNotes(item.notes || '')
    setDocumentIds((item.documents || []).map((d) => d.id))
    setFormError(null)
    setSelected(null)
    setFormOpen(true)
  }

  const handleMarkPaid = async (item: BillRecord) => {
    try {
      const res = await fetch(`/api/v1/records/bills/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paymentStatus: 'PAID' }),
      })
      if (!res.ok) throw new Error('Failed to mark bill as paid')
      await fetchItems()
      if (onChanged) onChanged()
      if (selected?.id === item.id) {
        const data = await res.json()
        setSelected(data.item)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed')
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setFormError(null)
    try {
      const payload = {
        provider: provider.trim(),
        amount: Number(amount || 0),
        currency: currency.trim().toUpperCase() || 'USD',
        dueDate,
        billingFrequency,
        paymentStatus,
        notes: notes.trim() || null,
        documentIds,
      }
      const url = editing ? `/api/v1/records/bills/${editing.id}` : '/api/v1/records/bills'
      const res = await fetch(url, {
        method: editing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Failed to save bill')
      setFormOpen(false)
      await fetchItems()
      if (onChanged) onChanged()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save bill')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      const res = await fetch(`/api/v1/records/bills/${deleteTarget.id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error('Failed to delete bill')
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
              placeholder="Search bills by provider..."
              className="h-9 pl-8 text-xs bg-card"
            />
          </div>

          <select
            aria-label="Filter by payment status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value)
              setPage(1)
            }}
            className="h-9 rounded-md border border-border bg-card px-2.5 text-xs"
          >
            <option value="ALL">All Statuses</option>
            <option value="UPCOMING">Upcoming</option>
            <option value="DUE_SOON">Due Soon</option>
            <option value="OVERDUE">Overdue</option>
            <option value="PAID">Paid</option>
            <option value="CANCELLED">Cancelled</option>
          </select>

          <select
            aria-label="Filter by frequency"
            value={freqFilter}
            onChange={(e) => {
              setFreqFilter(e.target.value)
              setPage(1)
            }}
            className="h-9 rounded-md border border-border bg-card px-2.5 text-xs"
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
            Add Bill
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
            <div className="p-8 text-center text-xs text-muted-foreground">Loading bills...</div>
          ) : items.length === 0 ? (
            <div className="p-8">
              <EmptyState
                icon={Receipt}
                title={unauthenticated ? 'Sign in to Track Bills' : 'No Bills Recorded'}
                description={
                  unauthenticated
                    ? 'Sign in to manage household utility bills, statements, and payment deadlines.'
                    : 'Track utility bills, medical statements, and invoices linked to their original PDFs so you never miss a due date.'
                }
                actionLabel={unauthenticated ? undefined : 'Add First Bill'}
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
                        <button type="button" onClick={() => toggleSort('provider')} className="inline-flex items-center gap-1 hover:text-foreground cursor-pointer">
                          Provider <ArrowUpDown className="size-3" />
                        </button>
                      </th>
                      <th className="py-3 px-4">
                        <button type="button" onClick={() => toggleSort('amount')} className="inline-flex items-center gap-1 hover:text-foreground cursor-pointer">
                          Amount <ArrowUpDown className="size-3" />
                        </button>
                      </th>
                      <th className="py-3 px-4">
                        <button type="button" onClick={() => toggleSort('dueDate')} className="inline-flex items-center gap-1 hover:text-foreground cursor-pointer">
                          Due Date <ArrowUpDown className="size-3" />
                        </button>
                      </th>
                      <th className="py-3 px-4 hidden sm:table-cell">Frequency</th>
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
                        <td className="py-3 px-4 font-medium text-foreground">{item.provider}</td>
                        <td className="py-3 px-4 font-mono font-medium text-foreground">
                          {formatRecordCurrency(item.amount, item.currency)}
                        </td>
                        <td className="py-3 px-4 text-foreground whitespace-nowrap">
                          {formatShortDate(item.dueDate)}
                        </td>
                        <td className="py-3 px-4 hidden sm:table-cell text-muted-foreground">
                          {FREQUENCY_LABELS[item.billingFrequency] || item.billingFrequency}
                        </td>
                        <td className="py-3 px-4">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded border text-[10px] font-medium ${PAYMENT_STATUS_STYLE[item.paymentStatus] || 'bg-stone-100'}`}>
                            {item.paymentStatus.replace('_', ' ')}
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
                            </div>
                          ) : (
                            <span className="text-[11px] text-muted-foreground">—</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          <div className="inline-flex items-center gap-1">
                            {item.paymentStatus !== 'PAID' && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleMarkPaid(item)}
                                className="h-7 px-2 text-[11px] text-forest hover:text-forest hover:bg-sage/60"
                                title="Mark as Paid"
                              >
                                <CheckCircle2 className="size-3.5 mr-1" /> Paid
                              </Button>
                            )}
                            <Button variant="ghost" size="sm" onClick={() => setSelected(item)} className="h-7 w-7 p-0" aria-label="View details">
                              <Eye className="size-3.5" />
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => openEdit(item)} className="h-7 w-7 p-0" aria-label="Edit bill">
                              <Pencil className="size-3.5" />
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(item)} className="h-7 w-7 p-0 text-destructive hover:text-destructive" aria-label="Delete bill">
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
                <span>Showing {items.length} of {total} bill{total === 1 ? '' : 's'}</span>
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
        graphSource={selected ? { kind: 'EXPENSE', id: selected.id } : undefined}
        title={selected?.provider || ''}
        subtitle={selected ? `${formatRecordCurrency(selected.amount, selected.currency)} · Due ${formatShortDate(selected.dueDate)}` : ''}
        badge={selected ? <Badge variant="sage" size="sm" className="text-[10px]">BILL · {selected.paymentStatus.replace('_', ' ')}</Badge> : null}
        fields={
          selected
            ? [
                { label: 'Provider', value: selected.provider },
                { label: 'Amount', value: formatRecordCurrency(selected.amount, selected.currency) },
                { label: 'Due Date', value: formatShortDate(selected.dueDate) },
                { label: 'Billing Frequency', value: FREQUENCY_LABELS[selected.billingFrequency] || selected.billingFrequency },
                { label: 'Payment Status', value: selected.paymentStatus.replace('_', ' ') },
                { label: 'Paid On', value: formatShortDate(selected.paidAt) },
              ]
            : []
        }
        notes={selected?.notes}
        linkedDocuments={selected?.documents || []}
        linkedRecords={(selected?.importantDates || []).map((d) => ({
          label: d.title,
          sublabel: `Reminder · ${formatShortDate(d.dueDate)}`,
          href: '/reminders',
        }))}
        extraActions={
          selected && selected.paymentStatus !== 'PAID' ? (
            <Button variant="forest" size="sm" onClick={() => handleMarkPaid(selected)} className="text-xs h-8 gap-1.5 cursor-pointer">
              <CheckCircle2 className="size-3.5" /> Mark Paid
            </Button>
          ) : null
        }
        onEdit={selected ? () => openEdit(selected) : undefined}
        onDelete={selected ? () => setDeleteTarget(selected) : undefined}
      />

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle serif>{editing ? 'Edit Bill' : 'Add Bill'}</DialogTitle>
            <DialogDescription>Record bill provider, amount due, payment status, and attach supporting statements.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {formError && <div className="rounded-md border border-destructive/30 bg-destructive/5 p-2.5 text-xs text-destructive">{formError}</div>}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium">Provider *</label>
                <Input required value={provider} onChange={(e) => setProvider(e.target.value)} placeholder="e.g. ConEdison Electric" className="h-9 text-xs" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Amount *</label>
                <Input required type="number" step="0.01" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="148.20" className="h-9 text-xs" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Currency</label>
                <Input value={currency} onChange={(e) => setCurrency(e.target.value.toUpperCase())} className="h-9 text-xs uppercase" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Due Date *</label>
                <Input required type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="h-9 text-xs" />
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
                <label className="text-xs font-medium">Payment Status</label>
                <select value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value)} className="w-full h-9 rounded-md border border-border bg-card px-2.5 text-xs">
                  <option value="UPCOMING">Upcoming</option>
                  <option value="DUE_SOON">Due Soon</option>
                  <option value="OVERDUE">Overdue</option>
                  <option value="PAID">Paid</option>
                  <option value="CANCELLED">Cancelled</option>
                </select>
              </div>
            </div>

            <DocumentPicker documents={vaultDocuments} selectedIds={documentIds} onChange={setDocumentIds} multiple label="Linked Bill Statements & Invoices" />

            <div className="space-y-1">
              <label className="text-xs font-medium">Notes</label>
              <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Account number, autopay settings..." className="text-xs" />
            </div>

            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setFormOpen(false)} disabled={saving} className="text-xs">Cancel</Button>
              <Button type="submit" variant="forest" size="sm" disabled={saving} className="text-xs cursor-pointer">
                {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Bill'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete Bill"
        description={`Delete bill record for "${deleteTarget?.provider}"? Linked vault documents remain untouched.`}
        confirmLabel="Delete Bill"
        variant="destructive"
        loading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  )
}
