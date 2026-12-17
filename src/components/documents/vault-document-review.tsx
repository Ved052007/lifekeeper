'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { isInboxDocumentId } from '@/lib/inbox/contracts'
import {
  CheckCircle2,
  XCircle,
  Sparkles,
  RefreshCw,
  ExternalLink,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Download,
  Calendar,
  DollarSign,
  Tag,
  Building,
  Store,
  FileText,
  Shield,
  Clock,
  ChevronLeft,
  ChevronRight,
  Quote,
  Check,
  AlertTriangle,
  Info,
  CreditCard,
  Receipt,
  Package,
  CalendarClock,
  ArrowUpRight,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  DocumentClassification,
  ExtractedIntelligence,
} from '@/lib/ai/intelligence/types'
import { ConvertDocumentDialog } from '@/components/records/convert-document-dialog'
import { computeReminderDate, type RecordTargetType } from '@/lib/records/schemas'

interface VaultDocumentReviewProps {
  documentId: string
  initialDocument: any
  onDocumentUpdated?: (doc: any) => void
}

const CLASSIFICATION_OPTIONS: { value: DocumentClassification; label: string; icon: string }[] = [
  { value: 'INVOICE', label: 'Invoice', icon: '📄' },
  { value: 'RECEIPT', label: 'Receipt', icon: '🧾' },
  { value: 'BILL', label: 'Utility / Recurring Bill', icon: '💡' },
  { value: 'INSURANCE', label: 'Insurance Policy / Card', icon: '🛡️' },
  { value: 'WARRANTY', label: 'Warranty / Guarantee', icon: '🏷️' },
  { value: 'CONTRACT', label: 'Contract / Agreement', icon: '🖋️' },
  { value: 'TRAVEL', label: 'Travel / Boarding Pass', icon: '✈️' },
  { value: 'OTHER', label: 'Other Life Document', icon: '📁' },
]

function ConfidencePill({
  confidence,
  sourceText,
  onShowCitation,
}: {
  confidence?: number
  sourceText?: string | null
  onShowCitation: (text: string) => void
}) {
  if (confidence === undefined || confidence === 0) {
    return (
      <span className="inline-flex items-center rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
        Not detected
      </span>
    )
  }
  const score = Math.round(confidence * 100)
  const color =
    score >= 95
      ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
      : score >= 85
      ? 'bg-teal-100 text-teal-800 border-teal-300'
      : score >= 70
      ? 'bg-amber-100 text-amber-800 border-amber-300'
      : 'bg-orange-100 text-orange-800 border-orange-300'

  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      <span className={`inline-flex items-center text-[10px] font-medium border px-1.5 py-0.5 rounded-full ${color}`}>
        {score}% confidence
      </span>
      {sourceText && (
        <button
          type="button"
          onClick={() => onShowCitation(sourceText)}
          title={`Citation: "${sourceText}"`}
          className="inline-flex min-h-6 items-center gap-1 rounded bg-forest/5 px-1.5 text-xs text-forest hover:underline"
        >
          <Quote className="size-2.5" /> Source
        </button>
      )}
    </div>
  )
}

export function VaultDocumentReview(props: VaultDocumentReviewProps) {
  if (isInboxDocumentId(props.documentId)) {
    return <Button asChild variant="outline">
      <Link href={{ pathname: '/documents/inbox', query: { id: props.documentId } }}>Open review in Smart Inbox</Link>
    </Button>
  }
  return <VaultIntelligenceReview {...props} />
}

function VaultIntelligenceReview({
  documentId,
  initialDocument,
  onDocumentUpdated,
}: VaultDocumentReviewProps) {
  const fieldId = React.useId()
  const [doc, setDoc] = useState(initialDocument)
  const [intelligence, setIntelligence] = useState<ExtractedIntelligence | null>(
    initialDocument?.analysis?.intelligence || null
  )

  // Zoom & Viewer state
  const [zoom, setZoom] = useState(1.0)
  const [page, setPage] = useState(1)
  const [totalPages] = useState(1)

  // Editable fields state
  const [classification, setClassification] = useState<DocumentClassification>(
    intelligence?.classification?.value || 'OTHER'
  )
  const [issuer, setIssuer] = useState(intelligence?.issuer?.value || '')
  const [vendor, setVendor] = useState(intelligence?.vendor?.value || '')
  const [documentDate, setDocumentDate] = useState(intelligence?.documentDate?.value || '')
  const [amount, setAmount] = useState<string>(
    intelligence?.amount?.value != null ? String(intelligence.amount.value) : ''
  )
  const [currency, setCurrency] = useState(intelligence?.currency?.value || 'USD')
  const [dueDate, setDueDate] = useState(intelligence?.dueDate?.value || '')
  const [expirationDate, setExpirationDate] = useState(intelligence?.expirationDate?.value || '')
  const [renewalDate, setRenewalDate] = useState(intelligence?.renewalDate?.value || '')
  const [warrantyDuration, setWarrantyDuration] = useState(intelligence?.warrantyDuration?.value || '')
  const [invoiceNumber, setInvoiceNumber] = useState(intelligence?.invoiceNumber?.value || '')
  const [policyNumber, setPolicyNumber] = useState(intelligence?.policyNumber?.value || '')
  const [relevantTerms, setRelevantTerms] = useState<string[]>(intelligence?.relevantTerms?.value || [])
  const [includePurchase, setIncludePurchase] = useState(false)
  const [newTermInput, setNewTermInput] = useState('')
  const [summary, setSummary] = useState(intelligence?.summary || '')

  // Operation states
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [editingApproved, setEditingApproved] = useState(false)
  const [isApproving, setIsApproving] = useState(false)
  const [isRejecting, setIsRejecting] = useState(false)
  const [rejectModalOpen, setRejectModalOpen] = useState(false)
  const [rejectReason, setRejectReason] = useState('')
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null)
  const [activeCitation, setActiveCitation] = useState<string | null>(null)
  const [convertDialogOpen, setConvertDialogOpen] = useState(false)
  const [convertDefaultType, setConvertDefaultType] = useState<RecordTargetType | undefined>(undefined)

  // Apply extracted intelligence fields to state
  const applyIntelligenceFields = React.useCallback((intel: ExtractedIntelligence) => {
    setIntelligence(intel)
    setIncludePurchase(false)
    setClassification(intel.classification?.value || 'OTHER')
    setIssuer(intel.issuer?.value || '')
    setVendor(intel.vendor?.value || '')
    setDocumentDate(intel.documentDate?.value || '')
    setAmount(intel.amount?.value != null ? String(intel.amount.value) : '')
    setCurrency(intel.currency?.value || 'USD')
    setDueDate(intel.dueDate?.value || '')
    setExpirationDate(intel.expirationDate?.value || '')
    setRenewalDate(intel.renewalDate?.value || '')
    setWarrantyDuration(intel.warrantyDuration?.value || '')
    setInvoiceNumber(intel.invoiceNumber?.value || '')
    setPolicyNumber(intel.policyNumber?.value || '')
    setRelevantTerms(intel.relevantTerms?.value || [])
    setSummary(intel.summary || '')
  }, [])

  // Determine file type
  const mimeType = doc?.mimeType || ''
  const isPdf = mimeType === 'application/pdf' || doc?.name?.toLowerCase().endsWith('.pdf')
  const isImage = mimeType.startsWith('image/') || /\.(jpg|jpeg|png|webp|gif|svg)$/i.test(doc?.name || '')
  const downloadUrl = `/api/v1/documents/${documentId}/download`
  const captureStatus = doc?.processing?.capture === true ? doc.processing.currentStatus : null
  const capturePending = captureStatus === 'QUEUED' || captureStatus === 'PROCESSING'

  React.useEffect(() => {
    if (!capturePending) return
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout>
    async function refresh() {
      try {
        const response = await fetch(`/api/v1/documents/${documentId}`, { signal: controller.signal, cache: 'no-store' })
        if (!response.ok) throw new Error('Could not check extraction status')
        const latest = await response.json()
        if (controller.signal.aborted) return
        const status = latest.processing?.currentStatus
        if (status === 'QUEUED' || status === 'PROCESSING') {
          timer = setTimeout(refresh, 3000)
          return
        }
        setDoc(latest)
        if (latest.analysis?.intelligence) applyIntelligenceFields(latest.analysis.intelligence)
        setStatusMessage(status === 'COMPLETED'
          ? { type: 'success', text: 'Extraction ready for review.' }
          : { type: 'error', text: latest.processing?.error || 'Extraction did not finish.' })
        onDocumentUpdated?.(latest)
      } catch {
        if (!controller.signal.aborted) timer = setTimeout(refresh, 5000)
      }
    }
    timer = setTimeout(refresh, 3000)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [capturePending, documentId, applyIntelligenceFields, onDocumentUpdated])

  // Trigger AI Intelligence Analysis
  const handleAnalyze = async () => {
    try {
      setIsAnalyzing(true)
      setStatusMessage({ type: 'info', text: 'Extracting document intelligence with AI...' })

      const res = await fetch(`/api/v1/documents/${documentId}/intelligence`, {
        method: 'POST',
      })
      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || 'Failed to extract document intelligence')
      }
      if (data.queued) {
        setDoc((current: any) => ({ ...current, processing: { ...current?.processing, capture: true, currentStatus: 'QUEUED' } }))
        setStatusMessage({ type: 'info', text: 'Extraction queued.' })
        return
      }

      if (data.intelligence) {
        applyIntelligenceFields(data.intelligence)
      }
      setStatusMessage({ type: 'success', text: 'Document intelligence extracted successfully!' })
      if (onDocumentUpdated) onDocumentUpdated(data)
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Analysis failed' })
    } finally {
      setIsAnalyzing(false)
    }
  }

  const reviewStatus = intelligence?.reviewStatus || doc?.workflowStatus || 'PENDING'
  const approved = reviewStatus === 'APPROVED'
  const locked = (approved && !editingApproved) || isApproving || isRejecting || isAnalyzing || capturePending
  const automaticAsset = classification === 'INSURANCE' || classification === 'WARRANTY'
  const optionalAsset = !automaticAsset && Number(amount) > 500
  const dates = [
    { id: 'due', label: 'Payment Due Date', value: dueDate, set: setDueDate, source: intelligence?.dueDate },
    { id: 'renewal', label: 'Renewal Date', value: renewalDate, set: setRenewalDate, source: intelligence?.renewalDate },
    { id: 'expiration', label: 'Expiration Date', value: expirationDate, set: setExpirationDate, source: intelligence?.expirationDate },
  ]
  const target = dates.find(date => date.value)
  const alertDate = target && Number.isFinite(Date.parse(target.value))
    ? computeReminderDate(new Date(target.value), 7).toISOString().slice(0, 10)
    : null

  // Handle Approve & Sync to Personal Records
  const handleApprove = async () => {
    if (locked || captureStatus === 'FAILED') return
    try {
      setIsApproving(true)
      setStatusMessage(null)

      const payload = {
        sourceGeneration: doc?.content?.capture?.generation,
        previousReview: editingApproved ? intelligence?.reviewedAt ?? null : undefined,
        classification,
        issuer: issuer.trim() || null,
        vendor: vendor.trim() || null,
        documentDate: documentDate.trim() || null,
        amount: amount ? parseFloat(amount) : null,
        currency: currency.trim() || 'USD',
        dueDate: dueDate.trim() || null,
        expirationDate: expirationDate.trim() || null,
        renewalDate: renewalDate.trim() || null,
        warrantyDuration: warrantyDuration.trim() || null,
        invoiceNumber: invoiceNumber.trim() || null,
        policyNumber: policyNumber.trim() || null,
        relevantTerms,
        summary: summary.trim(),
        createReminder: !approved,
        createAsset: !approved && (automaticAsset || (optionalAsset && includePurchase)),
      }

      const res = await fetch(`/api/v1/documents/${documentId}/intelligence/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error || 'Failed to approve document intelligence')
      }

      applyIntelligenceFields(data.intelligence)
      setEditingApproved(false)
      const created = [data.createdReminder && 'a reminder', data.createdAsset && 'an asset'].filter(Boolean)
      setDoc((prev: any) => ({ ...prev, workflowStatus: 'APPROVED' }))
      setStatusMessage({
        type: 'success',
        text: approved ? 'Document details saved. Existing records and reminders are unchanged.'
          : created.length ? `Approved. Created ${created.join(' and ')}.` : 'Document approved.',
      })
      if (onDocumentUpdated) onDocumentUpdated(data)
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Approval failed' })
    } finally {
      setIsApproving(false)
    }
  }

  // Handle Reject
  const handleReject = async () => {
    try {
      setIsRejecting(true)
      const res = await fetch(`/api/v1/documents/${documentId}/intelligence/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: rejectReason.trim() }),
      })

      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error || 'Failed to reject document intelligence')
      }

      setIntelligence(data.intelligence)
      setDoc((prev: any) => ({ ...prev, workflowStatus: 'REJECTED' }))
      setRejectModalOpen(false)
      setStatusMessage({ type: 'info', text: 'Document intelligence marked as rejected.' })
      if (onDocumentUpdated) onDocumentUpdated(data)
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Rejection failed' })
    } finally {
      setIsRejecting(false)
    }
  }


  return (
    <div className="space-y-4">
      {/* Status Alert Banner */}
      {statusMessage && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-center justify-between gap-3 ${
            statusMessage.type === 'success'
              ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
              : statusMessage.type === 'error'
              ? 'bg-red-50 text-red-900 border-red-200'
              : 'bg-blue-50 text-blue-900 border-blue-200'
          }`}
        >
          <div role={statusMessage.type === 'error' ? 'alert' : 'status'} className="flex items-center gap-2">
            {statusMessage.type === 'success' ? (
              <CheckCircle2 className="size-4 text-emerald-600 shrink-0" />
            ) : statusMessage.type === 'error' ? (
              <AlertTriangle className="size-4 text-red-600 shrink-0" />
            ) : (
              <Info className="size-4 text-blue-600 shrink-0" />
            )}
            <span>{statusMessage.text}</span>
          </div>
          <button
            type="button"
            aria-label="Dismiss review message"
            onClick={() => setStatusMessage(null)}
            className="grid size-6 shrink-0 place-items-center rounded font-bold text-current"
          >
            ×
          </button>
        </div>
      )}

      {/* Review Header Banner */}
      <div className="bg-card border border-warm-border rounded-2xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <div className="shrink-0 rounded-lg bg-forest/10 p-2.5 text-forest">
            <Sparkles className="size-5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-foreground">Review extracted details</h2>
              {reviewStatus === 'APPROVED' ? (
                <Badge className="bg-emerald-100 text-emerald-800 border-emerald-300 text-[10px]">
                  <Check className="size-3 mr-1" /> Approved
                </Badge>
              ) : reviewStatus === 'REJECTED' ? (
                <Badge className="bg-rose-100 text-rose-800 border-rose-300 text-[10px]">
                  <XCircle className="size-3 mr-1" /> Rejected
                </Badge>
              ) : (
                <Badge className="bg-amber-100 text-amber-800 border-amber-300 text-[10px]">
                  <Clock className="size-3 mr-1" /> Awaiting Review
                </Badge>
              )}
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              {approved ? 'Editing document details leaves linked records and reminders unchanged.' : (
                <>
                  {target && alertDate
                    ? `Approval creates one reminder for ${target.label.toLowerCase()} (${target.value}), with an alert set for ${alertDate} (7 days earlier).`
                    : 'Enter a payment due date, renewal date or expiration date to create a reminder.'}
                  {automaticAsset && ' Approval also creates an asset.'}
                </>
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleAnalyze}
            disabled={approved || locked}
            className="text-xs border-warm-border hover:bg-warm-light/50"
          >
            <RefreshCw className={`size-3.5 mr-1.5 ${isAnalyzing ? 'animate-spin' : ''}`} />
            {capturePending ? 'Extraction pending' : isAnalyzing ? 'Analyzing...' : captureStatus === 'FAILED' ? 'Retry extraction' : 'Re-Analyze with AI'}
          </Button>

          {approved && !editingApproved && (
            <Button type="button" size="sm" variant="outline" onClick={() => setEditingApproved(true)}>
              Edit document details
            </Button>
          )}
          {approved && editingApproved && (
            <>
              <Button type="button" size="sm" variant="outline" disabled={isApproving} onClick={() => {
                if (intelligence) applyIntelligenceFields(intelligence)
                setEditingApproved(false)
                setNewTermInput('')
              }}>Cancel edits</Button>
              <Button type="button" size="sm" onClick={handleApprove} disabled={locked || captureStatus === 'FAILED'}>
                Save document details
              </Button>
            </>
          )}
          {reviewStatus !== 'APPROVED' && (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setRejectModalOpen(true)}
                disabled={locked}
                className="border-terracotta/40 text-xs text-terracotta hover:bg-terracotta/10 hover:text-terracotta"
              >
                <XCircle className="size-3.5 mr-1.5" />
                Reject
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handleApprove}
                disabled={locked || captureStatus === 'FAILED'}
                className="text-xs bg-forest hover:bg-forest/90 text-primary-foreground font-medium shadow-sm"
              >
                <Check className={`size-3.5 mr-1.5 ${isApproving ? 'animate-spin' : ''}`} />
                {isApproving ? 'Approving...' : 'Approve & Create Records'}
              </Button>
            </>
          )}

        </div>
      </div>

      {/* Active Citation Popup Banner */}
      {activeCitation && (
        <div className="p-3 bg-stone-900 text-warm-white rounded-xl text-xs flex items-center justify-between gap-3 shadow-lg">
          <div className="flex items-center gap-2">
            <Quote className="size-4 text-emerald-400 shrink-0" />
            <span className="font-mono text-[11px] leading-relaxed">
              Source Citation: &ldquo;{activeCitation}&rdquo;
            </span>
          </div>
          <button
            type="button"
            aria-label="Close source citation"
            onClick={() => setActiveCitation(null)}
            className="grid size-6 shrink-0 place-items-center rounded text-sm font-bold text-warm-white"
          >
            ×
          </button>
        </div>
      )}

      {/* MAIN SPLIT-SCREEN LAYOUT */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: ORIGINAL DOCUMENT PREVIEW (6 cols) */}
        <div className="lg:col-span-6 space-y-3">
          <div className="bg-card border border-warm-border rounded-2xl overflow-hidden shadow-sm flex flex-col h-[750px]">
            {/* Document Viewer Toolbar */}
            <div className="p-3 bg-warm-light/60 border-b border-warm-border flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2">
                <FileText className="size-4 text-forest" />
                <span className="text-xs font-semibold text-warm-ink truncate max-w-[200px]">
                  {doc?.name}
                </span>
              </div>

              {/* Zoom & Page controls */}
              <div className="flex items-center gap-1 text-xs">
                {isPdf && totalPages > 1 && (
                  <div className="flex items-center gap-1 mr-2 bg-card px-2 py-0.5 rounded border border-warm-border">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage(p => Math.max(1, p - 1))}
                      className="p-1 hover:text-forest disabled:opacity-40"
                    >
                      <ChevronLeft className="size-3" />
                    </button>
                    <span className="text-[11px] font-mono">{page} / {totalPages}</span>
                    <button
                      type="button"
                      disabled={page >= totalPages}
                      onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                      className="p-1 hover:text-forest disabled:opacity-40"
                    >
                      <ChevronRight className="size-3" />
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setZoom(z => Math.max(0.6, z - 0.2))}
                  title="Zoom Out"
                  className="p-1.5 rounded hover:bg-stone-200 text-warm-ink/70"
                >
                  <ZoomOut className="size-3.5" />
                </button>
                <span className="font-mono text-[11px] px-1 text-warm-ink/70">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom(z => Math.min(2.5, z + 0.2))}
                  title="Zoom In"
                  className="p-1.5 rounded hover:bg-stone-200 text-warm-ink/70"
                >
                  <ZoomIn className="size-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoom(1.0)}
                  title="Reset Zoom"
                  className="p-1.5 rounded hover:bg-stone-200 text-warm-ink/70"
                >
                  <RotateCcw className="size-3.5" />
                </button>

                <div className="h-4 w-px bg-warm-border mx-1" />

                <a
                  href={downloadUrl}
                  target="_blank"
                  rel="noreferrer"
                  title="Open in New Tab"
                  className="p-1.5 rounded hover:bg-stone-200 text-warm-ink/70"
                >
                  <ExternalLink className="size-3.5" />
                </a>
                <a
                  href={downloadUrl}
                  download={doc?.name}
                  title="Download File"
                  className="p-1.5 rounded hover:bg-stone-200 text-warm-ink/70"
                >
                  <Download className="size-3.5" />
                </a>
              </div>
            </div>

            {/* Viewer Content Area */}
            <div className="flex-1 bg-stone-100 overflow-auto p-4 flex items-center justify-center relative">
              {isPdf ? (
                <iframe
                  src={`${downloadUrl}#toolbar=1&page=${page}&zoom=${Math.round(zoom * 100)}`}
                  title={doc?.name}
                  className="w-full h-full rounded border border-warm-border bg-white shadow-sm"
                />
              ) : isImage ? (
                <div
                  className="transition-transform duration-150 origin-top flex items-center justify-center max-w-full"
                  style={{ transform: `scale(${zoom})` }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={downloadUrl}
                    alt={doc?.name}
                    className="max-h-[680px] max-w-full object-contain rounded shadow-md"
                  />
                </div>
              ) : (
                <div className="w-full h-full bg-card rounded-xl p-4 overflow-y-auto font-mono text-xs text-warm-ink/90 whitespace-pre-wrap leading-relaxed border border-warm-border">
                  {doc?.extractedText || 'No text content available for this file.'}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: EXTRACTED INTELLIGENCE & REVIEW WORKSPACE (6 cols) */}
        <div className="lg:col-span-6 space-y-4">
          <div className="bg-card border border-warm-border rounded-2xl p-5 shadow-sm space-y-5">
            {/* Classification & Confidence Header */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor={`${fieldId}-classification`} className="text-xs font-semibold text-warm-ink uppercase tracking-wider flex items-center gap-1.5">
                  <Tag className="size-3 text-forest" /> Document Classification
                </label>
                <ConfidencePill
                  confidence={intelligence?.classification?.confidence}
                  sourceText={intelligence?.classification?.sourceText}
                  onShowCitation={setActiveCitation}
                />
              </div>
              <select
                disabled={locked}
                id={`${fieldId}-classification`}
                value={classification}
                onChange={e => setClassification(e.target.value as DocumentClassification)}
                className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {CLASSIFICATION_OPTIONS.map(opt => (
                  <option key={opt.value} value={opt.value}>
                    {opt.icon} {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Extracted Fields Form */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* 1. Issuer */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor={`${fieldId}-issuer`} className="text-xs font-medium text-warm-ink flex items-center gap-1">
                    <Building className="size-3 text-forest" /> Issuer / Organization
                  </label>
                  <ConfidencePill
                    confidence={intelligence?.issuer?.confidence}
                    sourceText={intelligence?.issuer?.sourceText}
                    onShowCitation={setActiveCitation}
                  />
                </div>
                <Input
                  readOnly={locked}
                  id={`${fieldId}-issuer`}
                  value={issuer}
                  onChange={e => setIssuer(e.target.value)}
                  placeholder="e.g. Acme Corp, State Farm"
                  className="h-8 text-xs bg-warm-light/20"
                />
              </div>

              {/* 2. Vendor */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor={`${fieldId}-vendor`} className="text-xs font-medium text-warm-ink flex items-center gap-1">
                    <Store className="size-3 text-forest" /> Vendor / Merchant
                  </label>
                  <ConfidencePill
                    confidence={intelligence?.vendor?.confidence}
                    sourceText={intelligence?.vendor?.sourceText}
                    onShowCitation={setActiveCitation}
                  />
                </div>
                <Input
                  readOnly={locked}
                  id={`${fieldId}-vendor`}
                  value={vendor}
                  onChange={e => setVendor(e.target.value)}
                  placeholder="e.g. Best Buy, Amazon"
                  className="h-8 text-xs bg-warm-light/20"
                />
              </div>

              {/* 3. Document Date */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor={`${fieldId}-document-date`} className="text-xs font-medium text-warm-ink flex items-center gap-1">
                    <Calendar className="size-3 text-forest" /> Document Date
                  </label>
                  <ConfidencePill
                    confidence={intelligence?.documentDate?.confidence}
                    sourceText={intelligence?.documentDate?.sourceText}
                    onShowCitation={setActiveCitation}
                  />
                </div>
                <Input
                  readOnly={locked}
                  id={`${fieldId}-document-date`}
                  type="date"
                  value={documentDate}
                  onChange={e => setDocumentDate(e.target.value)}
                  className="h-8 text-xs bg-warm-light/20 font-mono"
                />
              </div>

              {/* 4. Total Amount & Currency */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor={`${fieldId}-amount`} className="text-xs font-medium text-warm-ink flex items-center gap-1">
                    <DollarSign className="size-3 text-forest" /> Total Amount
                  </label>
                  <ConfidencePill
                    confidence={intelligence?.amount?.confidence}
                    sourceText={intelligence?.amount?.sourceText}
                    onShowCitation={setActiveCitation}
                  />
                </div>
                <div className="flex gap-2">
                  <select
                    disabled={locked}
                    aria-label="Currency"
                    value={currency}
                    onChange={e => setCurrency(e.target.value)}
                    className="h-8 w-20 shrink-0 rounded-md border border-border bg-background px-2 font-mono text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="GBP">GBP (£)</option>
                    <option value="CAD">CAD ($)</option>
                    <option value="INR">INR (₹)</option>
                    {!['USD', 'EUR', 'GBP', 'CAD', 'INR'].includes(currency) && <option value={currency}>{currency}</option>}
                  </select>
                  <Input
                    readOnly={locked}
                    id={`${fieldId}-amount`}
                    type="number"
                    step="0.01"
                    value={amount}
                    onChange={e => setAmount(e.target.value)}
                    placeholder="0.00"
                    className="h-8 min-w-0 flex-1 bg-warm-light/20 font-mono text-xs"
                  />
                </div>
                {!approved && optionalAsset && (
                  <label className="flex items-center gap-2 text-xs">
                    <input type="checkbox" disabled={locked} checked={includePurchase}
                      onChange={e => setIncludePurchase(e.target.checked)} />
                    Create a purchase asset on approval
                  </label>
                )}
              </div>

              {dates.map(({ id, label, value, set, source }) => (
                <div key={id} className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between">
                    <label htmlFor={`${fieldId}-${id}-date`} className="text-xs font-medium text-warm-ink flex items-center gap-1">
                      <Clock className="size-3 text-forest" /> {label}
                    </label>
                    <ConfidencePill
                      confidence={source?.confidence}
                      sourceText={source?.sourceText}
                      onShowCitation={setActiveCitation}
                    />
                  </div>
                  <Input
                    id={`${fieldId}-${id}-date`}
                    type="date"
                    readOnly={locked}
                    value={value}
                    onChange={e => set(e.target.value)}
                    className="h-8 text-xs bg-warm-light/20 font-mono"
                  />
                </div>
              ))}

              {/* Invoice Number */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor={`${fieldId}-invoice-number`} className="text-xs font-medium text-warm-ink">Invoice #</label>
                  <ConfidencePill
                    confidence={intelligence?.invoiceNumber?.confidence}
                    sourceText={intelligence?.invoiceNumber?.sourceText}
                    onShowCitation={setActiveCitation}
                  />
                </div>
                <Input
                  readOnly={locked}
                  id={`${fieldId}-invoice-number`}
                  value={invoiceNumber}
                  onChange={e => setInvoiceNumber(e.target.value)}
                  placeholder="e.g. INV-2024-001"
                  className="h-8 text-xs bg-warm-light/20 font-mono"
                />
              </div>

              {/* 8. Policy Number */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor={`${fieldId}-policy-number`} className="text-xs font-medium text-warm-ink">Policy # / ID</label>
                  <ConfidencePill
                    confidence={intelligence?.policyNumber?.confidence}
                    sourceText={intelligence?.policyNumber?.sourceText}
                    onShowCitation={setActiveCitation}
                  />
                </div>
                <Input
                  readOnly={locked}
                  id={`${fieldId}-policy-number`}
                  value={policyNumber}
                  onChange={e => setPolicyNumber(e.target.value)}
                  placeholder="e.g. POL-987654"
                  className="h-8 text-xs bg-warm-light/20 font-mono"
                />
              </div>

              {/* 9. Warranty Duration */}
              <div className="space-y-1.5 md:col-span-2">
                <div className="flex items-center justify-between">
                  <label htmlFor={`${fieldId}-warranty-duration`} className="text-xs font-medium text-warm-ink">Warranty Duration / Guarantee</label>
                  <ConfidencePill
                    confidence={intelligence?.warrantyDuration?.confidence}
                    sourceText={intelligence?.warrantyDuration?.sourceText}
                    onShowCitation={setActiveCitation}
                  />
                </div>
                <Input
                  readOnly={locked}
                  id={`${fieldId}-warranty-duration`}
                  value={warrantyDuration}
                  onChange={e => setWarrantyDuration(e.target.value)}
                  placeholder="e.g. 2 Years Limited Warranty, 90-day return window"
                  className="h-8 text-xs bg-warm-light/20"
                />
              </div>
            </div>

            {/* Relevant Terms Chips */}
            <div className="space-y-2">
              <label htmlFor={`${fieldId}-term`} className="text-xs font-semibold text-warm-ink uppercase tracking-wider block">
                Relevant Terms & Conditions
              </label>
              <div className="flex flex-wrap gap-1.5 items-center">
                {relevantTerms.map((term, idx) => (
                  <span
                    key={idx}
                    className="inline-flex min-w-0 max-w-full items-center gap-1 rounded-md border border-border bg-muted px-2 text-xs text-foreground"
                  >
                    <span className="min-w-0 break-words">{term}</span>
                    <button
                      type="button"
                      disabled={locked}
                      aria-label={`Remove term: ${term}`}
                      onClick={() => setRelevantTerms(ts => ts.filter((_, i) => i !== idx))}
                      className="grid size-6 shrink-0 place-items-center rounded text-muted-foreground hover:text-foreground"
                    >
                      ×
                    </button>
                  </span>
                ))}
                <div className="flex items-center gap-1">
                  <Input
                    disabled={locked}
                    id={`${fieldId}-term`}
                    value={newTermInput}
                    onChange={e => setNewTermInput(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter' && newTermInput.trim()) {
                        e.preventDefault()
                        setRelevantTerms(ts => [...ts, newTermInput.trim()])
                        setNewTermInput('')
                      }
                    }}
                    placeholder={locked ? 'Read-only' : '+ Add term (press Enter)'}
                    className="h-7 text-xs w-48 bg-warm-light/30"
                  />
                </div>
              </div>
            </div>

            {/* AI Summary */}
            <div className="space-y-1.5">
              <label htmlFor={`${fieldId}-summary`} className="text-xs font-semibold text-warm-ink uppercase tracking-wider block">
                Document Summary
              </label>
              <Textarea
                readOnly={locked}
                id={`${fieldId}-summary`}
                value={summary}
                onChange={e => setSummary(e.target.value)}
                rows={2}
                placeholder="AI-generated document summary..."
                className="text-xs bg-warm-light/20 resize-none"
              />
            </div>

            {/* Linked Records & Convert to Personal Record (only available after explicit user approval) */}
            {reviewStatus === 'APPROVED' && (
              <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-emerald-900 flex items-center gap-1.5">
                    <CheckCircle2 className="size-4 text-emerald-600" />
                    Convert to Personal Records
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      setConvertDefaultType(undefined)
                      setConvertDialogOpen(true)
                    }}
                    className="h-7 px-2.5 text-[11px] bg-forest hover:bg-forest-hover text-white gap-1"
                  >
                    <Sparkles className="size-3" />
                    Convert Approved Data
                  </Button>
                </div>

                <p className="text-[11px] text-emerald-900/80">
                  Choose a record type to create a linked persistent record from this approved document:
                </p>

                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { type: 'SUBSCRIPTION' as RecordTargetType, label: 'Subscription', icon: CreditCard },
                      { type: 'BILL' as RecordTargetType, label: 'Bill', icon: Receipt },
                      { type: 'WARRANTY' as RecordTargetType, label: 'Warranty', icon: Shield },
                      { type: 'ASSET' as RecordTargetType, label: 'Asset', icon: Package },
                      { type: 'IMPORTANT_DATE' as RecordTargetType, label: 'Important Date', icon: CalendarClock },
                    ]
                  ).map((item) => {
                    const Icon = item.icon
                    return (
                      <Button
                        key={item.type}
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setConvertDefaultType(item.type)
                          setConvertDialogOpen(true)
                        }}
                        className="h-7 px-2.5 text-[11px] bg-card border-emerald-200 text-emerald-950 hover:bg-emerald-100/60 gap-1"
                      >
                        <Icon className="size-3 text-forest" />
                        {item.label}
                      </Button>
                    )
                  })}
                </div>

                {/* Persisted linked personal records */}
                {intelligence?.linkedRecords && intelligence.linkedRecords.length > 0 && (
                  <div className="pt-2 border-t border-emerald-200/80 space-y-1.5">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-900/70">
                      Linked Personal Records ({intelligence.linkedRecords.length})
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      {intelligence.linkedRecords.map((rec, idx) => {
                        const href =
                          rec.href ||
                          (rec.type === 'SUBSCRIPTION'
                            ? '/subscriptions'
                            : rec.type === 'BILL'
                            ? '/records?tab=bills'
                            : rec.type === 'WARRANTY'
                            ? '/records?tab=warranties'
                            : rec.type === 'ASSET'
                            ? '/records?tab=assets'
                            : '/reminders')
                        return (
                          <Link
                            key={`${rec.type}-${rec.id}-${idx}`}
                            href={href as any}
                            className="p-2 bg-card rounded-lg border border-emerald-100 hover:border-forest/40 flex items-center justify-between gap-2 transition-colors"
                          >
                            <div className="min-w-0">
                              <div className="font-medium text-emerald-950 truncate">{rec.title}</div>
                              <div className="text-[10px] text-emerald-800/70 uppercase tracking-wide">
                                {rec.type.replace('_', ' ')}
                              </div>
                            </div>
                            <ArrowUpRight className="size-3.5 text-forest shrink-0" />
                          </Link>
                        )
                      })}
                    </div>
                  </div>
                )}

                {(!intelligence?.linkedRecords || intelligence.linkedRecords.length === 0) &&
                  (intelligence?.linkedReminderId || intelligence?.linkedAssetId) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs pt-1">
                      {intelligence?.linkedReminderId && (
                        <Link
                          href={{ pathname: '/reminders', query: { record: intelligence.linkedReminderId } }}
                          className="p-2 bg-card rounded-lg border border-emerald-100 hover:border-forest/40 flex items-center gap-2"
                        >
                          <Clock className="size-3.5 text-emerald-600" />
                          <div>
                            <div className="font-medium text-emerald-950">{intelligence.linkedReminderTitle || 'Reminder'}</div>
                            <div className="text-[11px] text-emerald-800/80">Due {target?.value}</div>
                          </div>
                        </Link>
                      )}
                      {intelligence?.linkedAssetId && (
                        <Link
                          href={{ pathname: '/records', query: { tab: 'assets', record: intelligence.linkedAssetId } }}
                          className="p-2 bg-card rounded-lg border border-emerald-100 hover:border-forest/40 flex items-center gap-2"
                        >
                          <Shield className="size-3.5 text-emerald-600" />
                          <div>
                            <div className="font-medium text-emerald-950">
                              {intelligence.linkedAssetName || 'Asset'}
                            </div>
                            <div className="text-[11px] text-emerald-800/80">{issuer || vendor || 'Active Record'}</div>
                          </div>
                        </Link>
                      )}
                    </div>
                  )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Convert Approved Document to Personal Record Dialog */}
      <ConvertDocumentDialog
        open={convertDialogOpen}
        onOpenChange={setConvertDialogOpen}
        document={{
          id: documentId,
          name: doc?.name || 'Approved Document',
          intelligence: {
            ...(intelligence || {}),
            classification: { value: classification, confidence: intelligence?.classification?.confidence ?? 1 },
            issuer: { value: issuer || null, confidence: intelligence?.issuer?.confidence ?? 1 },
            vendor: { value: vendor || null, confidence: intelligence?.vendor?.confidence ?? 1 },
            documentDate: { value: documentDate || null, confidence: intelligence?.documentDate?.confidence ?? 1 },
            amount: { value: amount ? parseFloat(amount) : null, confidence: intelligence?.amount?.confidence ?? 1 },
            currency: { value: currency || 'USD', confidence: intelligence?.currency?.confidence ?? 1 },
            dueDate: { value: dueDate || null, confidence: intelligence?.dueDate?.confidence ?? 1 },
            expirationDate: { value: expirationDate || null, confidence: intelligence?.expirationDate?.confidence ?? 1 },
            renewalDate: { value: renewalDate || null, confidence: intelligence?.renewalDate?.confidence ?? 1 },
            warrantyDuration: { value: warrantyDuration || null, confidence: intelligence?.warrantyDuration?.confidence ?? 1 },
            invoiceNumber: { value: invoiceNumber || null, confidence: intelligence?.invoiceNumber?.confidence ?? 1 },
            policyNumber: { value: policyNumber || null, confidence: intelligence?.policyNumber?.confidence ?? 1 },
            relevantTerms: { value: relevantTerms, confidence: intelligence?.relevantTerms?.confidence ?? 1 },
            summary,
          },
        }}
        defaultRecordType={convertDefaultType}
        onConverted={(result) => {
          const updatedLinks = Array.isArray(result?.linkedRecords) ? result.linkedRecords : []
          if (updatedLinks.length > 0) {
            setIntelligence((prev) =>
              prev
                ? {
                    ...prev,
                    linkedRecords: updatedLinks,
                  }
                : prev
            )
          }
          setStatusMessage({
            type: 'success',
            text: `Created linked ${String(result?.recordType || 'personal').toLowerCase().replace('_', ' ')} record from this approved document.`,
          })
          if (onDocumentUpdated) onDocumentUpdated(result)
        }}
      />

      {/* Reject Confirmation Modal */}
      <Dialog open={rejectModalOpen} onOpenChange={setRejectModalOpen}>
        <DialogContent className="max-w-md bg-card border border-warm-border rounded-2xl p-5">
          <DialogHeader>
            <DialogTitle className="text-sm font-semibold text-warm-ink flex items-center gap-2">
              <XCircle className="size-4 text-rose-600" /> Reject Document Intelligence
            </DialogTitle>
            <DialogDescription>Your original document will stay in the vault.</DialogDescription>
          </DialogHeader>
          <div className="py-3 space-y-3">
            <label htmlFor={`${fieldId}-rejection`} className="text-xs font-medium text-foreground">Reason for rejection (optional)</label>
            <Textarea
              id={`${fieldId}-rejection`}
              value={rejectReason}
              onChange={e => setRejectReason(e.target.value)}
              placeholder="e.g. Document is corrupted, or belongs to another personal profile..."
              rows={3}
              className="text-xs"
            />
          </div>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setRejectModalOpen(false)}
              className="text-xs"
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleReject}
              disabled={isRejecting}
              className="text-xs bg-rose-600 hover:bg-rose-700 text-white"
            >
              {isRejecting ? 'Rejecting...' : 'Confirm Reject'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
