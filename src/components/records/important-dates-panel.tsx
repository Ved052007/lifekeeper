'use client'

import * as React from 'react'
import Link from 'next/link'
import { useAuth } from '@clerk/nextjs'
import {
  BellRing,
  Plus,
  Search,
  ArrowUpDown,
  FileText,
  Pencil,
  Trash2,
  Eye,
  CheckCircle2,
  Repeat,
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
import { DocumentPicker } from './document-picker'
import { RecordDetailDrawer } from './record-detail-drawer'
import {
  LIFE_CATEGORY_LABELS,
  formatShortDate,
  toDateInputValue,
  type ImportantDateRecord,
  type LinkedDocumentSummary,
  type RecordsSummaryData,
} from './types'

interface ImportantDatesPanelProps {
  vaultDocuments: LinkedDocumentSummary[]
  linkOptions: RecordsSummaryData['linkOptions']
  onChanged?: () => void
  onOpenConvert?: () => void
}

const PRIORITY_STYLE: Record<string, string> = {
  CRITICAL: 'bg-[#B9785C]/20 text-[#7F3F25] border-[#B9785C]/40',
  HIGH: 'bg-amber-50 text-amber-800 border-amber-200',
  MEDIUM: 'bg-sage text-forest border-forest/20',
  LOW: 'bg-stone-100 text-stone-700 border-stone-200',
}

type RelatedKind = 'NONE' | 'SUBSCRIPTION' | 'BILL' | 'WARRANTY' | 'ASSET'

export function ImportantDatesPanel({
  vaultDocuments,
  linkOptions,
  onChanged,
  onOpenConvert,
}: ImportantDatesPanelProps) {
  const { isLoaded: isAuthLoaded, userId } = useAuth()
  const [items, setItems] = React.useState<ImportantDateRecord[]>([])
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [unauthenticated, setUnauthenticated] = React.useState(false)

  const [searchInput, setSearchInput] = React.useState('')
  const [search, setSearch] = React.useState('')
  const [statusFilter, setStatusFilter] = React.useState('ACTIVE')
  const [priorityFilter, setPriorityFilter] = React.useState('ALL')
  const [sortBy, setSortBy] = React.useState('dueDate')
  const [sortOrder, setSortOrder] = React.useState<'asc' | 'desc'>('asc')
  const [page, setPage] = React.useState(1)
  const [total, setTotal] = React.useState(0)
  const [totalPages, setTotalPages] = React.useState(1)

  const [selected, setSelected] = React.useState<ImportantDateRecord | null>(null)
  const [formOpen, setFormOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<ImportantDateRecord | null>(null)
  const [deleteTarget, setDeleteTarget] = React.useState<ImportantDateRecord | null>(null)
  const [saving, setSaving] = React.useState(false)
  const [deleting, setDeleting] = React.useState(false)
  const [formError, setFormError] = React.useState<string | null>(null)

  const [title, setTitle] = React.useState('')
  const [dueDate, setDueDate] = React.useState('')
  const [description, setDescription] = React.useState('')
  const [category, setCategory] = React.useState('PERSONAL')
  const [status, setStatus] = React.useState('UPCOMING')
  const [priority, setPriority] = React.useState('MEDIUM')
  const [reminderLeadDays, setReminderLeadDays] = React.useState('7')
  const [isRecurring, setIsRecurring] = React.useState(false)
  const [recurrenceRule, setRecurrenceRule] = React.useState('ANNUAL')
  const [inAppNotify, setInAppNotify] = React.useState(true)
  const [emailNotify, setEmailNotify] = React.useState(false)
  const [relatedKind, setRelatedKind] = React.useState<RelatedKind>('NONE')
  const [relatedId, setRelatedId] = React.useState('')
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
        ...(priorityFilter !== 'ALL' ? { priority: priorityFilter } : {}),
      })
      const res = await fetch(`/api/v1/records/important-dates?${qs.toString()}`)
      if (res.status === 401) {
        setUnauthenticated(true)
        setItems([])
        setTotal(0)
        return
      }
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to load important dates')
      setUnauthenticated(false)
      setItems(data.items || [])
      setTotal(data.pagination?.total || 0)
      setTotalPages(data.pagination?.totalPages || 1)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load important dates')
    } finally {
      setLoading(false)
    }
  }, [isAuthLoaded, userId, page, sortBy, sortOrder, search, statusFilter, priorityFilter])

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
          ...(priorityFilter !== 'ALL' ? { priority: priorityFilter } : {}),
        })
        const res = await fetch(`/api/v1/records/important-dates?${qs.toString()}`)
        if (cancelled) return
        if (res.status === 401) {
          setUnauthenticated(true)
          setItems([])
          setTotal(0)
          return
        }
        const data = await res.json()
        if (cancelled) return
        if (!res.ok) throw new Error(data.error || 'Failed to load important dates')
        setError(null)
        setUnauthenticated(false)
        setItems(data.items || [])
        setTotal(data.pagination?.total || 0)
        setTotalPages(data.pagination?.totalPages || 1)
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load important dates')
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
  }, [isAuthLoaded, userId, page, sortBy, sortOrder, search, statusFilter, priorityFilter])

  const openCreate = () => {
    setEditing(null)
    setTitle('')
    setDueDate(new Date().toISOString().split('T')[0])
    setDescription('')
    setCategory('PERSONAL')
    setStatus('UPCOMING')
    setPriority('MEDIUM')
    setReminderLeadDays('7')
    setIsRecurring(false)
    setRecurrenceRule('ANNUAL')
    setInAppNotify(true)
    setEmailNotify(false)
    setRelatedKind('NONE')
    setRelatedId('')
    setDocumentIds([])
    setFormError(null)
    setFormOpen(true)
  }

  const openEdit = (item: ImportantDateRecord) => {
    setEditing(item)
    setTitle(item.title)
    setDueDate(toDateInputValue(item.dueDate))
    setDescription(item.description || '')
    setCategory(item.category)
    setStatus(item.status)
    setPriority(item.priority)
    setReminderLeadDays(String(item.reminderLeadDays ?? 7))
    setIsRecurring(Boolean(item.isRecurring))
    setRecurrenceRule(item.recurrenceRule || 'ANNUAL')
    setInAppNotify(item.reminderChannels?.inApp !== false)
    setEmailNotify(item.reminderChannels?.email === true)
    if (item.subscriptionId) {
      setRelatedKind('SUBSCRIPTION')
      setRelatedId(item.subscriptionId)
    } else if (item.billId) {
      setRelatedKind('BILL')
      setRelatedId(item.billId)
    } else if (item.warrantyId) {
      setRelatedKind('WARRANTY')
      setRelatedId(item.warrantyId)
    } else if (item.assetId) {
      setRelatedKind('ASSET')
      setRelatedId(item.assetId)
    } else {
      setRelatedKind('NONE')
      setRelatedId('')
    }
    setDocumentIds(item.documentId ? [item.documentId] : [])
    setFormError(null)
    setSelected(null)
    setFormOpen(true)
  }

  const handleMarkStatus = async (item: ImportantDateRecord, nextStatus: 'COMPLETED' | 'DISMISSED') => {
    try {
      const res = await fetch(`/api/v1/records/important-dates/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      })
      if (!res.ok) throw new Error('Failed to update status')
      await fetchItems()
      if (onChanged) onChanged()
      if (selected?.id === item.id) {
        const d = await res.json()
        setSelected(d.item)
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
        title: title.trim(),
        dueDate: editing && toDateInputValue(editing.dueDate) === dueDate ? editing.dueDate : dueDate,
        description: description.trim() || null,
        category,
        status,
        priority,
        reminderLeadDays: Number(reminderLeadDays || 7),
        isRecurring,
        recurrenceRule: isRecurring ? recurrenceRule : null,
        reminderChannels: { inApp: inAppNotify, email: emailNotify },
        documentId: documentIds[0] || null,
        subscriptionId: relatedKind === 'SUBSCRIPTION' && relatedId ? relatedId : null,
        billId: relatedKind === 'BILL' && relatedId ? relatedId : null,
        warrantyId: relatedKind === 'WARRANTY' && relatedId ? relatedId : null,
        assetId: relatedKind === 'ASSET' && relatedId ? relatedId : null,
      }
      const url = editing
        ? `/api/v1/records/important-dates/${editing.id}`
        : '/api/v1/records/important-dates'
      const res = await fetch(url, {
        method: editing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Failed to save important date')
      setFormOpen(false)
      await fetchItems()
      if (onChanged) onChanged()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save important date')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      const res = await fetch(`/api/v1/records/important-dates/${deleteTarget.id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error('Failed to delete important date')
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

  const getRelatedRecordSummary = (item: ImportantDateRecord) => {
    if (item.subscription) return { label: `Subscription: ${item.subscription.name}`, href: '/subscriptions' }
    if (item.bill) return { label: `Bill: ${item.bill.provider}`, href: '/records?tab=bills' }
    if (item.warranty) return { label: `Warranty: ${item.warranty.product}`, href: '/records?tab=warranties' }
    if (item.asset) return { label: `Asset: ${item.asset.name}`, href: '/records?tab=assets' }
    return null
  }

  const toggleSort = (field: string) => {
    if (sortBy === field) setSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'))
    else {
      setSortBy(field)
      setSortOrder('asc')
    }
  }

  const currentRelatedOptions =
    relatedKind === 'SUBSCRIPTION'
      ? linkOptions.subscriptions
      : relatedKind === 'BILL'
      ? linkOptions.bills
      : relatedKind === 'WARRANTY'
      ? linkOptions.warranties
      : relatedKind === 'ASSET'
      ? linkOptions.assets
      : []

  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="size-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search important dates..."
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
            className="h-9 rounded-md border border-border bg-card px-2.5 text-xs"
          >
            <option value="ACTIVE">Upcoming & Due</option>
            <option value="ALL">All Statuses</option>
            <option value="COMPLETED">Completed</option>
            <option value="DISMISSED">Dismissed</option>
          </select>

          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value)
              setPage(1)
            }}
            className="h-9 rounded-md border border-border bg-card px-2.5 text-xs"
          >
            <option value="ALL">All Priorities</option>
            <option value="CRITICAL">Critical</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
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
            Add Important Date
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
            <div className="p-8 text-center text-xs text-muted-foreground">Loading important dates...</div>
          ) : items.length === 0 ? (
            <div className="p-8">
              <EmptyState
                icon={BellRing}
                title={unauthenticated ? 'Sign in to Manage Important Dates' : 'No Important Dates Scheduled'}
                description={
                  unauthenticated
                    ? 'Sign in to schedule renewal dates, tax deadlines, warranty expirations, and custom reminders.'
                    : 'Schedule deadlines and milestones connected directly to your subscriptions, bills, warranties, assets, and vault documents.'
                }
                actionLabel={unauthenticated ? undefined : 'Add Important Date'}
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
                        <button type="button" onClick={() => toggleSort('title')} className="inline-flex items-center gap-1 hover:text-foreground cursor-pointer">
                          Milestone <ArrowUpDown className="size-3" />
                        </button>
                      </th>
                      <th className="py-3 px-4">
                        <button type="button" onClick={() => toggleSort('dueDate')} className="inline-flex items-center gap-1 hover:text-foreground cursor-pointer">
                          Date <ArrowUpDown className="size-3" />
                        </button>
                      </th>
                      <th className="py-3 px-4 hidden md:table-cell">Related Record</th>
                      <th className="py-3 px-4 hidden lg:table-cell">Document</th>
                      <th className="py-3 px-4">Reminder</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70 text-xs">
                    {items.map((item) => {
                      const related = getRelatedRecordSummary(item)
                      return (
                        <tr
                          key={item.id}
                          className="hover:bg-muted/40 transition-colors cursor-pointer"
                          onClick={() => setSelected(item)}
                        >
                          <td className="py-3 px-4">
                            <div className="font-medium text-foreground flex items-center gap-1.5">
                              <span>{item.title}</span>
                              {item.isRecurring && <Repeat className="size-3 text-forest shrink-0" />}
                            </div>
                            {item.description && (
                              <div className="text-[11px] text-muted-foreground max-w-xs truncate">
                                {item.description}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap text-foreground">
                            <div>{formatShortDate(item.dueDate)}</div>
                            <span className={`mt-0.5 inline-flex items-center px-1.5 py-0.5 rounded border text-[9px] font-medium ${PRIORITY_STYLE[item.priority] || ''}`}>
                              {item.priority}
                            </span>
                          </td>
                          <td className="py-3 px-4 hidden md:table-cell" onClick={(e) => e.stopPropagation()}>
                            {related ? (
                              <Link
                                href={related.href as any}
                                className="inline-flex items-center rounded bg-muted/50 border border-border px-2 py-0.5 text-[10px] font-medium text-foreground hover:bg-sage/40"
                              >
                                {related.label}
                              </Link>
                            ) : (
                              <span className="text-[11px] text-muted-foreground">—</span>
                            )}
                          </td>
                          <td className="py-3 px-4 hidden lg:table-cell" onClick={(e) => e.stopPropagation()}>
                            {item.document ? (
                              <Link
                                href={`/documents/${item.document.id}` as any}
                                className="inline-flex items-center gap-1 rounded bg-sage/60 px-2 py-0.5 text-[10px] font-medium text-forest hover:bg-sage"
                              >
                                <FileText className="size-2.5" />
                                <span className="max-w-[110px] truncate">{item.document.name}</span>
                              </Link>
                            ) : (
                              <span className="text-[11px] text-muted-foreground">—</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-[11px] text-muted-foreground whitespace-nowrap">
                            <div>{item.reminderLeadDays ?? 7}d before</div>
                            <div className="text-[10px] uppercase">{item.status}</div>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                            <div className="inline-flex items-center gap-1">
                              {item.status !== 'COMPLETED' && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleMarkStatus(item, 'COMPLETED')}
                                  className="h-7 px-2 text-[11px] text-forest hover:bg-sage/60"
                                >
                                  <CheckCircle2 className="size-3.5 mr-1" /> Done
                                </Button>
                              )}
                              <Button variant="ghost" size="sm" onClick={() => setSelected(item)} className="h-7 w-7 p-0" aria-label="View details">
                                <Eye className="size-3.5" />
                              </Button>
                              <Button variant="ghost" size="sm" onClick={() => openEdit(item)} className="h-7 w-7 p-0" aria-label="Edit important date">
                                <Pencil className="size-3.5" />
                              </Button>
                              <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(item)} className="h-7 w-7 p-0 text-destructive hover:text-destructive" aria-label="Delete important date">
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
                <span>Showing {items.length} of {total} date{total === 1 ? '' : 's'}</span>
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
        graphSource={selected ? { kind: 'REMINDER', id: selected.id } : undefined}
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.title || ''}
        subtitle={selected ? `${formatShortDate(selected.dueDate)} · ${LIFE_CATEGORY_LABELS[selected.category] || selected.category}` : ''}
        badge={selected ? <Badge variant="sage" size="sm" className="text-[10px]">IMPORTANT DATE · {selected.status}</Badge> : null}
        fields={
          selected
            ? [
                { label: 'Target Date', value: formatShortDate(selected.dueDate) },
                { label: 'Reminder Alert', value: `${selected.reminderLeadDays ?? 7} days prior (${formatShortDate(selected.reminderDate)})` },
                { label: 'Priority', value: selected.priority },
                { label: 'Recurrence', value: selected.isRecurring ? selected.recurrenceRule || 'Recurring' : 'One-time' },
                {
                  label: 'Notification Channels',
                  value: [
                    selected.reminderChannels?.inApp !== false ? 'In-App' : null,
                    selected.reminderChannels?.email === true ? 'Email' : null,
                  ]
                    .filter(Boolean)
                    .join(', ') || 'In-App',
                },
              ]
            : []
        }
        notes={selected?.description}
        linkedDocuments={selected?.document ? [selected.document] : []}
        linkedRecords={
          selected && getRelatedRecordSummary(selected)
            ? [{ label: getRelatedRecordSummary(selected)!.label, href: getRelatedRecordSummary(selected)!.href }]
            : []
        }
        extraActions={
          selected && selected.status !== 'COMPLETED' ? (
            <Button variant="forest" size="sm" onClick={() => handleMarkStatus(selected, 'COMPLETED')} className="text-xs h-8 gap-1.5 cursor-pointer">
              <CheckCircle2 className="size-3.5" /> Mark Complete
            </Button>
          ) : null
        }
        onEdit={selected ? () => openEdit(selected) : undefined}
        onDelete={selected ? () => setDeleteTarget(selected) : undefined}
      />

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle serif>{editing ? 'Edit Important Date' : 'Add Important Date'}</DialogTitle>
            <DialogDescription>
              Schedule a milestone or deadline and connect it to a related record, vault document, and reminder settings.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {formError && <div className="rounded-md border border-destructive/30 bg-destructive/5 p-2.5 text-xs text-destructive">{formError}</div>}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1 sm:col-span-2">
                <label className="text-xs font-medium">Title *</label>
                <Input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Passport Renewal Window" className="h-9 text-xs" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Date *</label>
                <Input required type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="h-9 text-xs" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Priority</label>
                <select value={priority} onChange={(e) => setPriority(e.target.value)} className="w-full h-9 rounded-md border border-border bg-card px-2.5 text-xs">
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                  <option value="CRITICAL">Critical</option>
                </select>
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
                <label className="text-xs font-medium">Status</label>
                <select value={status} onChange={(e) => setStatus(e.target.value)} className="w-full h-9 rounded-md border border-border bg-card px-2.5 text-xs">
                  <option value="UPCOMING">Upcoming</option>
                  <option value="DUE_SOON">Due Soon</option>
                  <option value="OVERDUE">Overdue</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="DISMISSED">Dismissed</option>
                </select>
              </div>

              {/* Related Record Linker */}
              <div className="space-y-1">
                <label className="text-xs font-medium">Related Record Type</label>
                <select
                  value={relatedKind}
                  onChange={(e) => {
                    setRelatedKind(e.target.value as RelatedKind)
                    setRelatedId('')
                  }}
                  className="w-full h-9 rounded-md border border-border bg-card px-2.5 text-xs"
                >
                  <option value="NONE">None</option>
                  <option value="SUBSCRIPTION">Subscription</option>
                  <option value="BILL">Bill</option>
                  <option value="WARRANTY">Warranty</option>
                  <option value="ASSET">Asset</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Related Record</label>
                <select
                  value={relatedId}
                  onChange={(e) => setRelatedId(e.target.value)}
                  disabled={relatedKind === 'NONE'}
                  className="w-full h-9 rounded-md border border-border bg-card px-2.5 text-xs disabled:opacity-50"
                >
                  <option value="">Select record...</option>
                  {currentRelatedOptions.map((opt) => (
                    <option key={opt.id} value={opt.id}>{opt.label}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Reminder Settings Box */}
            <div className="rounded-lg border border-border bg-muted/40 p-3 space-y-2.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Reminder Settings
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium">Notify Lead Time (days before)</label>
                  <Input
                    type="number"
                    min="0"
                    max="365"
                    value={reminderLeadDays}
                    onChange={(e) => setReminderLeadDays(e.target.value)}
                    className="h-8 text-xs bg-card"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium">Recurrence</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={isRecurring}
                      onChange={(e) => setIsRecurring(e.target.checked)}
                      className="rounded border-border accent-forest"
                    />
                    <select
                      disabled={!isRecurring}
                      value={recurrenceRule}
                      onChange={(e) => setRecurrenceRule(e.target.value)}
                      className="flex-1 h-8 rounded-md border border-border bg-card px-2 text-xs disabled:opacity-50"
                    >
                      <option value="MONTHLY">Monthly</option>
                      <option value="QUARTERLY">Quarterly</option>
                      <option value="SEMI_ANNUAL">Every 6 Months</option>
                      <option value="ANNUAL">Annual</option>
                    </select>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-4 text-xs">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={inAppNotify} onChange={(e) => setInAppNotify(e.target.checked)} className="accent-forest" />
                  In-App Alert
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={emailNotify} onChange={(e) => setEmailNotify(e.target.checked)} className="accent-forest" />
                  Email Notification
                </label>
              </div>
            </div>

            <DocumentPicker
              documents={vaultDocuments}
              selectedIds={documentIds}
              onChange={setDocumentIds}
              multiple={false}
              label="Related Vault Document"
            />

            <div className="space-y-1">
              <label className="text-xs font-medium">Description</label>
              <Textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Action steps, reference numbers, renewal instructions..." className="text-xs" />
            </div>

            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setFormOpen(false)} disabled={saving} className="text-xs">Cancel</Button>
              <Button type="submit" variant="forest" size="sm" disabled={saving} className="text-xs cursor-pointer">
                {saving ? 'Saving...' : editing ? 'Save Changes' : 'Save Important Date'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete Important Date"
        description={`Delete "${deleteTarget?.title}"? Linked records and vault documents will remain intact.`}
        confirmLabel="Delete Date"
        variant="destructive"
        loading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  )
}
