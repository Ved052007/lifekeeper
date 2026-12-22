'use client'

import * as React from 'react'
import {
  CreditCard,
  Receipt,
  ShieldCheck,
  Package,
  CalendarClock,
  FileText,
  Sparkles,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import {
  buildRecordDraftFromIntelligence,
  suggestRecordTypeForDocument,
  type RecordTargetType,
} from '@/lib/records/schemas'
import type { ExtractedIntelligence } from '@/lib/ai/intelligence/types'
import { FREQUENCY_LABELS, LIFE_CATEGORY_LABELS } from './types'

interface ApprovedDocumentSource {
  id: string
  name: string
  documentType?: string | null
  intelligence?: Partial<ExtractedIntelligence> | null
}

interface ConvertDocumentDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  document: ApprovedDocumentSource | null
  approvedDocuments?: ApprovedDocumentSource[]
  defaultRecordType?: RecordTargetType
  onConverted?: (result: any) => void
}

const TARGET_TYPES: Array<{
  value: RecordTargetType
  label: string
  icon: React.ComponentType<{ className?: string }>
}> = [
  { value: 'SUBSCRIPTION', label: 'Subscription', icon: CreditCard },
  { value: 'BILL', label: 'Bill', icon: Receipt },
  { value: 'WARRANTY', label: 'Warranty', icon: ShieldCheck },
  { value: 'ASSET', label: 'Asset', icon: Package },
  { value: 'IMPORTANT_DATE', label: 'Important Date', icon: CalendarClock },
]

export function ConvertDocumentDialog({
  open,
  onOpenChange,
  document: initialDoc,
  approvedDocuments = [],
  defaultRecordType,
  onConverted,
}: ConvertDocumentDialogProps) {
  const [selectedDocId, setSelectedDocId] = React.useState<string>(initialDoc?.id || '')
  const activeDoc = React.useMemo(() => {
    if (initialDoc) return initialDoc
    return approvedDocuments.find((d) => d.id === selectedDocId) || approvedDocuments[0] || null
  }, [initialDoc, approvedDocuments, selectedDocId])

  const [selectedRecordType, setSelectedRecordType] = React.useState<RecordTargetType | null>(null)
  const recordType: RecordTargetType =
    selectedRecordType ||
    defaultRecordType ||
    suggestRecordTypeForDocument(activeDoc?.intelligence as ExtractedIntelligence | null)

  const baseDraft = React.useMemo(() => {
    if (!activeDoc) return {} as Record<string, any>
    return buildRecordDraftFromIntelligence(
      { id: activeDoc.id, name: activeDoc.name },
      activeDoc.intelligence,
      recordType
    )
  }, [activeDoc, recordType])

  const [draftOverrides, setDraftOverrides] = React.useState<Record<string, any>>({})
  const draft = React.useMemo(
    () => ({ ...baseDraft, ...draftOverrides }),
    [baseDraft, draftOverrides]
  )

  const billActionable = !['PAID', 'CANCELLED'].includes(draft.paymentStatus || 'UPCOMING')
  const [createImportantDate, setCreateImportantDate] = React.useState(true)
  const [createLinkedWarrantyOverride, setCreateLinkedWarrantyOverride] = React.useState<boolean | null>(null)
  const createLinkedWarranty =
    createLinkedWarrantyOverride !== null
      ? createLinkedWarrantyOverride
      : Boolean(baseDraft.createLinkedWarranty)
  const setCreateLinkedWarranty = (next: boolean) => setCreateLinkedWarrantyOverride(next)

  const [submitting, setSubmitting] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setSelectedRecordType(null)
      setDraftOverrides({})
      setCreateLinkedWarrantyOverride(null)
      setError(null)
    }
    onOpenChange(nextOpen)
  }

  const handleSelectDoc = (docId: string) => {
    setSelectedDocId(docId)
    setSelectedRecordType(null)
    setDraftOverrides({})
    setCreateLinkedWarrantyOverride(null)
    setError(null)
  }

  const handleSelectRecordType = (nextType: RecordTargetType) => {
    setSelectedRecordType(nextType)
    setDraftOverrides({})
    setCreateLinkedWarrantyOverride(null)
    setError(null)
  }

  const updateField = (key: string, value: any) => {
    setDraftOverrides((prev) => ({ ...prev, [key]: value }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeDoc) return

    setSubmitting(true)
    setError(null)

    try {
      let payload: any

      if (recordType === 'SUBSCRIPTION') {
        payload = {
          recordType: 'SUBSCRIPTION',
          createImportantDate,
          data: {
            name: draft.name,
            provider: draft.provider,
            price: draft.price,
            currency: draft.currency,
            billingFrequency: draft.billingFrequency || 'MONTHLY',
            nextPaymentDate: draft.nextPaymentDate || null,
            startDate: draft.startDate || null,
            status: draft.status || 'ACTIVE',
            notes: draft.notes || null,
            documentIds: [activeDoc.id],
          },
        }
      } else if (recordType === 'BILL') {
        payload = {
          recordType: 'BILL',
          createImportantDate: billActionable && createImportantDate,
          data: {
            provider: draft.provider,
            amount: draft.amount,
            currency: draft.currency,
            dueDate: draft.dueDate,
            billingFrequency: draft.billingFrequency || 'MONTHLY',
            paymentStatus: draft.paymentStatus || 'UPCOMING',
            notes: draft.notes || null,
            documentIds: [activeDoc.id],
          },
        }
      } else if (recordType === 'WARRANTY') {
        payload = {
          recordType: 'WARRANTY',
          createImportantDate,
          data: {
            product: draft.product,
            manufacturer: draft.manufacturer || null,
            purchaseDate: draft.purchaseDate || null,
            warrantyDuration: draft.warrantyDuration || null,
            expirationDate: draft.expirationDate || null,
            receiptDocumentId: activeDoc.id,
            notes: draft.notes || null,
          },
        }
      } else if (recordType === 'ASSET') {
        payload = {
          recordType: 'ASSET',
          createLinkedWarranty,
          createImportantDate: createLinkedWarranty && createImportantDate,
          data: {
            name: draft.name,
            category: draft.category || 'PROPERTY_VEHICLE',
            identifier: draft.identifier || null,
            purchaseDate: draft.purchaseDate || null,
            purchasePrice: draft.purchasePrice !== '' && draft.purchasePrice != null ? Number(draft.purchasePrice) : null,
            currency: draft.currency,
            receiptDocumentId: activeDoc.id,
            notes: draft.notes || null,
          },
          ...(createLinkedWarranty
            ? {
                warrantyData: {
                  product: draft.name,
                  manufacturer: activeDoc.intelligence?.issuer?.value || activeDoc.intelligence?.vendor?.value || null,
                  purchaseDate: draft.purchaseDate || null,
                  warrantyDuration: draft.warrantyDuration || null,
                  expirationDate: draft.warrantyExpirationDate || null,
                  receiptDocumentId: activeDoc.id,
                  notes: draft.notes || null,
                },
              }
            : {}),
        }
      } else {
        payload = {
          recordType: 'IMPORTANT_DATE',
          data: {
            title: draft.title,
            dueDate: draft.dueDate,
            description: draft.description || null,
            category: draft.category || 'PERSONAL',
            status: draft.status || 'UPCOMING',
            priority: draft.priority || 'MEDIUM',
            reminderLeadDays: Number(draft.reminderLeadDays ?? 7),
            isRecurring: Boolean(draft.isRecurring),
            recurrenceRule: draft.isRecurring ? draft.recurrenceRule || 'ANNUAL' : null,
            documentId: activeDoc.id,
          },
        }
      }

      const res = await fetch(`/api/v1/documents/${activeDoc.id}/intelligence/convert`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(data.error || 'Failed to create personal record from document')
      }

      if (onConverted) onConverted(data)
      handleOpenChange(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Conversion failed')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2 mb-1">
            <Badge variant="sage" size="sm" className="text-[10px]">
              <Sparkles className="size-3 mr-1" /> APPROVED DOCUMENT CONVERSION
            </Badge>
          </div>
          <DialogTitle serif>Convert Document to Personal Record</DialogTitle>
          <DialogDescription>
            Review and confirm the pre-filled fields before persisting a permanent personal record linked to this approved document.
          </DialogDescription>
        </DialogHeader>

        {!activeDoc ? (
          <div className="rounded-lg border border-dashed border-border bg-muted/20 p-6 text-center space-y-2">
            <p className="text-xs font-medium text-foreground">No Approved Documents Available</p>
            <p className="text-xs text-muted-foreground">
              Open a document in the Vault, review its AI-extracted intelligence, and click Approve before converting it into a personal record.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Approved Document Selector (if opened from Hub) */}
            {!initialDoc && approvedDocuments.length > 0 && (
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground">Approved Source Document</label>
                <select
                  value={activeDoc.id}
                  onChange={(e) => handleSelectDoc(e.target.value)}
                  className="w-full h-9 rounded-md border border-border bg-card px-3 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-forest/30"
                >
                  {approvedDocuments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.intelligence?.classification?.value || d.documentType})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Source Document Pill */}
            <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-sage/30 px-3 py-2">
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="size-4 text-forest shrink-0" />
                <span className="text-xs font-medium text-foreground truncate">{activeDoc.name}</span>
              </div>
              <span className="inline-flex items-center gap-1 text-[10px] font-medium text-forest shrink-0">
                <CheckCircle2 className="size-3" /> Approved Source
              </span>
            </div>

            {/* Target Record Type Selector */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">Create Record As</label>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                {TARGET_TYPES.map((t) => {
                  const Icon = t.icon
                  const active = recordType === t.value
                  return (
                    <button
                      key={t.value}
                      type="button"
                      onClick={() => handleSelectRecordType(t.value)}
                      className={`flex flex-col items-center justify-center gap-1 rounded-lg border px-2 py-2 text-[11px] font-medium transition-all cursor-pointer ${
                        active
                          ? 'bg-forest text-white border-forest shadow-subtle'
                          : 'bg-card text-foreground border-border hover:bg-sage/40'
                      }`}
                    >
                      <Icon className="size-3.5" />
                      <span>{t.label}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            {error && (
              <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive flex items-center gap-2">
                <AlertCircle className="size-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Dynamic Fields by Record Type */}
            {recordType === 'SUBSCRIPTION' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium">Service Name *</label>
                  <Input
                    required
                    value={draft.name || ''}
                    onChange={(e) => updateField('name', e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium">Provider *</label>
                  <Input
                    required
                    value={draft.provider || ''}
                    onChange={(e) => updateField('provider', e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium">Price *</label>
                  <Input
                    required
                    type="number"
                    step="any"
                    min="0"
                    value={draft.price ?? ''}
                    onChange={(e) => updateField('price', e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium">Currency</label>
                  <Input
                    required pattern="[A-Za-z]{3}" placeholder="Currency code" value={draft.currency ?? ''}
                    onChange={(e) => updateField('currency', e.target.value.toUpperCase())}
                    className="h-9 text-xs uppercase"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium">Billing Frequency</label>
                  <select
                    value={draft.billingFrequency || 'MONTHLY'}
                    onChange={(e) => updateField('billingFrequency', e.target.value)}
                    className="w-full h-9 rounded-md border border-border bg-card px-2.5 text-xs"
                  >
                    {Object.entries(FREQUENCY_LABELS).map(([k, lbl]) => (
                      <option key={k} value={k}>{lbl}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium">Next Payment Date</label>
                  <Input
                    type="date"
                    value={draft.nextPaymentDate || ''}
                    onChange={(e) => updateField('nextPaymentDate', e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <label className="text-xs font-medium">Notes</label>
                  <Textarea
                    rows={2}
                    value={draft.notes || ''}
                    onChange={(e) => updateField('notes', e.target.value)}
                    className="text-xs"
                  />
                </div>
                <label className="sm:col-span-2 flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
                  <input
                    type="checkbox"
                    checked={createImportantDate}
                    onChange={(e) => setCreateImportantDate(e.target.checked)}
                    className="rounded border-border accent-forest"
                  />
                  Also schedule an Important Date reminder for the next renewal
                </label>
              </div>
            )}

            {recordType === 'BILL' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium">Provider *</label>
                  <Input
                    required
                    value={draft.provider || ''}
                    onChange={(e) => updateField('provider', e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium">Amount *</label>
                  <Input
                    required
                    type="number"
                    step="any"
                    min="0"
                    value={draft.amount ?? ''}
                    onChange={(e) => updateField('amount', e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium">Currency</label>
                  <Input
                    required pattern="[A-Za-z]{3}" placeholder="Currency code" value={draft.currency ?? ''}
                    onChange={(e) => updateField('currency', e.target.value.toUpperCase())}
                    className="h-9 text-xs uppercase"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium">Due Date *</label>
                  <Input
                    required
                    type="date"
                    value={draft.dueDate || ''}
                    onChange={(e) => updateField('dueDate', e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium">Billing Frequency</label>
                  <select
                    value={draft.billingFrequency || 'MONTHLY'}
                    onChange={(e) => updateField('billingFrequency', e.target.value)}
                    className="w-full h-9 rounded-md border border-border bg-card px-2.5 text-xs"
                  >
                    {Object.entries(FREQUENCY_LABELS).map(([k, lbl]) => (
                      <option key={k} value={k}>{lbl}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium">Payment Status</label>
                  <select
                    value={draft.paymentStatus || 'UPCOMING'}
                    onChange={(e) => updateField('paymentStatus', e.target.value)}
                    className="w-full h-9 rounded-md border border-border bg-card px-2.5 text-xs"
                  >
                    <option value="UPCOMING">Upcoming</option>
                    <option value="DUE_SOON">Due Soon</option>
                    <option value="PAID">Paid</option>
                    <option value="OVERDUE">Overdue</option>
                  </select>
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <label className="text-xs font-medium">Notes</label>
                  <Textarea
                    rows={2}
                    value={draft.notes || ''}
                    onChange={(e) => updateField('notes', e.target.value)}
                    className="text-xs"
                  />
                </div>
                <label className="sm:col-span-2 flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!billActionable}
                    checked={billActionable && createImportantDate}
                    onChange={(e) => setCreateImportantDate(e.target.checked)}
                    className="rounded border-border accent-forest"
                  />
                  {billActionable ? 'Schedule a due-date reminder if one does not already exist' : 'Paid and cancelled bills do not need a payment reminder'}
                </label>
              </div>
            )}

            {recordType === 'WARRANTY' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium">Product *</label>
                  <Input
                    required
                    value={draft.product || ''}
                    onChange={(e) => updateField('product', e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium">Manufacturer</label>
                  <Input
                    value={draft.manufacturer || ''}
                    onChange={(e) => updateField('manufacturer', e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium">Purchase Date</label>
                  <Input
                    type="date"
                    value={draft.purchaseDate || ''}
                    onChange={(e) => updateField('purchaseDate', e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium">Warranty Duration</label>
                  <Input
                    value={draft.warrantyDuration || ''}
                    onChange={(e) => updateField('warrantyDuration', e.target.value)}
                    placeholder="e.g. 2 years"
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <label className="text-xs font-medium">Expiration Date</label>
                  <Input
                    type="date"
                    value={draft.expirationDate || ''}
                    onChange={(e) => updateField('expirationDate', e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <label className="text-xs font-medium">Notes</label>
                  <Textarea
                    rows={2}
                    value={draft.notes || ''}
                    onChange={(e) => updateField('notes', e.target.value)}
                    className="text-xs"
                  />
                </div>
                <label className="sm:col-span-2 flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
                  <input
                    type="checkbox"
                    checked={createImportantDate}
                    onChange={(e) => setCreateImportantDate(e.target.checked)}
                    className="rounded border-border accent-forest"
                  />
                  Schedule expiration reminder 30 days before warranty ends
                </label>
              </div>
            )}

            {recordType === 'ASSET' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium">Item Name *</label>
                  <Input
                    required
                    value={draft.name || ''}
                    onChange={(e) => updateField('name', e.target.value)}
                    placeholder="e.g. MacBook Pro 16"
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium">Category</label>
                  <select
                    value={draft.category || 'RECEIPTS_WARRANTIES'}
                    onChange={(e) => updateField('category', e.target.value)}
                    className="w-full h-9 rounded-md border border-border bg-card px-2.5 text-xs"
                  >
                    {Object.entries(LIFE_CATEGORY_LABELS).map(([k, lbl]) => (
                      <option key={k} value={k}>{lbl}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium">Purchase Date</label>
                  <Input
                    type="date"
                    value={draft.purchaseDate || ''}
                    onChange={(e) => updateField('purchaseDate', e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2 space-y-1">
                    <label className="text-xs font-medium">Purchase Price</label>
                    <Input
                      type="number"
                      step="any"
                      min="0"
                      value={draft.purchasePrice ?? ''}
                      onChange={(e) => updateField('purchasePrice', e.target.value)}
                      className="h-9 text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium">Currency</label>
                    <Input
                      required pattern="[A-Za-z]{3}" placeholder="Currency code" value={draft.currency ?? ''}
                      onChange={(e) => updateField('currency', e.target.value.toUpperCase())}
                      className="h-9 text-xs uppercase"
                    />
                  </div>
                </div>
                <div className="sm:col-span-2 rounded-lg border border-border bg-muted/40 p-3 space-y-2.5">
                  <label className="flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
                    <input
                      type="checkbox"
                      checked={createLinkedWarranty}
                      onChange={(e) => setCreateLinkedWarranty(e.target.checked)}
                      className="rounded border-border accent-forest"
                    />
                    Also create and link a Warranty record for this asset
                  </label>
                  {createLinkedWarranty && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                      <div className="space-y-1">
                        <label className="text-[11px] text-muted-foreground">Warranty Duration</label>
                        <Input
                          value={draft.warrantyDuration || ''}
                          onChange={(e) => updateField('warrantyDuration', e.target.value)}
                          placeholder="e.g. 2 years"
                          className="h-8 text-xs bg-card"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] text-muted-foreground">Warranty Expiration</label>
                        <Input
                          type="date"
                          value={draft.warrantyExpirationDate || ''}
                          onChange={(e) => updateField('warrantyExpirationDate', e.target.value)}
                          className="h-8 text-xs bg-card"
                        />
                      </div>
                    </div>
                  )}
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <label className="text-xs font-medium">Notes</label>
                  <Textarea
                    rows={2}
                    value={draft.notes || ''}
                    onChange={(e) => updateField('notes', e.target.value)}
                    className="text-xs"
                  />
                </div>
              </div>
            )}

            {recordType === 'IMPORTANT_DATE' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1 sm:col-span-2">
                  <label className="text-xs font-medium">Title *</label>
                  <Input
                    required
                    value={draft.title || ''}
                    onChange={(e) => updateField('title', e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium">Date *</label>
                  <Input
                    required
                    type="date"
                    value={draft.dueDate || ''}
                    onChange={(e) => updateField('dueDate', e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium">Remind Me (days before)</label>
                  <Input
                    type="number"
                    min="0"
                    max="365"
                    value={draft.reminderLeadDays ?? 7}
                    onChange={(e) => updateField('reminderLeadDays', e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <label className="text-xs font-medium">Description</label>
                  <Textarea
                    rows={2}
                    value={draft.description || ''}
                    onChange={(e) => updateField('description', e.target.value)}
                    className="text-xs"
                  />
                </div>
              </div>
            )}

            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onOpenChange(false)}
                disabled={submitting}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="forest"
                size="sm"
                disabled={submitting}
                className="text-xs cursor-pointer"
              >
                {submitting ? 'Saving Record...' : 'Confirm & Create Record'}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
