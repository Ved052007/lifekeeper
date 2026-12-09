'use client'

import * as React from 'react'
import Link from 'next/link'
import dynamic from 'next/dynamic'
import { useRouter, useSearchParams } from 'next/navigation'
import { useAuth } from '@clerk/nextjs'
import {
  CreditCard,
  Receipt,
  ShieldCheck,
  Package,
  CalendarClock,
  Sparkles,
  ScanSearch,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { formatRecordCurrency, type RecordTargetType } from '@/lib/records/schemas'
import { AssetsPanel } from './assets-panel'
import type { RecordsSummaryData } from './types'

function RecordsPanelLoading() {
  return <p role="status" className="rounded-lg border border-border bg-card p-5 text-sm text-muted-foreground">Loading records panel…</p>
}

const SubscriptionsPanel = dynamic(() => import('./subscriptions-panel').then(module => module.SubscriptionsPanel), { loading: RecordsPanelLoading })
const BillsPanel = dynamic(() => import('./bills-panel').then(module => module.BillsPanel), { loading: RecordsPanelLoading })
const WarrantiesPanel = dynamic(() => import('./warranties-panel').then(module => module.WarrantiesPanel), { loading: RecordsPanelLoading })
const ImportantDatesPanel = dynamic(() => import('./important-dates-panel').then(module => module.ImportantDatesPanel), { loading: RecordsPanelLoading })
const ConvertDocumentDialog = dynamic(() => import('./convert-document-dialog').then(module => module.ConvertDocumentDialog), { loading: RecordsPanelLoading })

type RecordsTab = 'assets' | 'warranties' | 'bills' | 'subscriptions' | 'dates'

const TAB_TO_RECORD_TYPE: Record<RecordsTab, RecordTargetType> = {
  assets: 'ASSET',
  warranties: 'WARRANTY',
  bills: 'BILL',
  subscriptions: 'SUBSCRIPTION',
  dates: 'IMPORTANT_DATE',
}

const EMPTY_SUMMARY: RecordsSummaryData = {
  authenticated: false,
  counts: {
    subscriptions: 0,
    activeSubscriptions: 0,
    bills: 0,
    unpaidBills: 0,
    warranties: 0,
    expiringWarranties: 0,
    assets: 0,
    importantDates: 0,
    upcomingImportantDates: 0,
  },
  metrics: {
    monthlySubscriptionSpend: 0,
    unpaidBillsTotal: 0,
    totalAssetValue: 0,
  },
  vaultDocuments: [],
  approvedDocuments: [],
  linkOptions: {
    subscriptions: [],
    bills: [],
    warranties: [],
    assets: [],
  },
}

const VALID_TABS: RecordsTab[] = ['assets', 'warranties', 'bills', 'subscriptions', 'dates']

export function PersonalRecordsHub({ timeline }: { timeline?: React.ReactNode }) {
  const { isLoaded, userId } = useAuth()
  const router = useRouter()
  const searchParams = useSearchParams()
  const recordId = searchParams.get('record')
  const tabParam = (searchParams.get('tab') || 'assets') as RecordsTab
  const activeTab: RecordsTab = VALID_TABS.includes(tabParam) ? tabParam : 'assets'

  const [summary, setSummary] = React.useState<RecordsSummaryData>(EMPTY_SUMMARY)
  const [summaryUnavailable, setSummaryUnavailable] = React.useState(false)
  const [convertOpen, setConvertOpen] = React.useState(false)
  const [refreshTick, setRefreshTick] = React.useState(0)

  React.useEffect(() => {
    if (!isLoaded || !userId) return
    let cancelled = false
    const run = async () => {
      try {
        const res = await fetch('/api/v1/records/summary')
        if (!res.ok) throw new Error('Records summary unavailable')
        const data = await res.json()
        if (!data?.success) throw new Error('Records summary unavailable')
        if (!cancelled) {
          setSummary(data)
          setSummaryUnavailable(false)
        }
      } catch {
        if (!cancelled) setSummaryUnavailable(true)
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [refreshTick, isLoaded, userId])

  const handleTabChange = (next: string) => {
    const t = next as RecordsTab
    router.replace(`/records?tab=${t}` as any, { scroll: false })
  }

  const triggerRefresh = () => {
    setRefreshTick((n) => n + 1)
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Editorial Header */}
      <div className="archive-page-heading">
        <div>
          <h1 className="font-serif text-3xl font-normal text-foreground">
            Personal Records
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            Manage assets, finances and dates linked to your documents.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <Button asChild variant="outline" size="sm" className="gap-1.5 h-9 text-xs">
            <Link href="/records/actions?view=review"><ScanSearch className="size-3.5" aria-hidden="true" /> Review actions</Link>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setConvertOpen(true)}
            className="gap-1.5 h-9 text-xs cursor-pointer bg-card border-border hover:bg-muted"
          >
            <Sparkles className="size-3.5 text-forest" />
            <span>Convert Approved Document</span>
            {summary.approvedDocuments.length > 0 && (
              <span className="ml-1 rounded bg-sage px-1.5 py-0.5 text-[10px] font-semibold text-forest tabular-nums">
                {summary.approvedDocuments.length}
              </span>
            )}
          </Button>
        </div>
      </div>

      {summaryUnavailable ? (
        <div role="alert" className="flex items-center gap-3 text-sm">
          Records summary is unavailable.
          <Button variant="outline" size="sm" onClick={triggerRefresh}>Retry</Button>
        </div>
      ) : (
        <dl className="archive-ledger grid-cols-2 sm:grid-cols-3 xl:grid-cols-5">
          {[
            ["Assets", summary.counts.assets],
            ["Expiring warranties", summary.counts.expiringWarranties],
            ["Unpaid bills", formatRecordCurrency(summary.metrics.unpaidBillsTotal)],
            ["Monthly subscriptions", formatRecordCurrency(summary.metrics.monthlySubscriptionSpend)],
            ["Upcoming dates", summary.counts.upcomingImportantDates],
          ].map(([label, value]) => (
            <div key={label} className="space-y-2 px-4 py-3 last:col-span-2 xl:last:col-span-1">
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="font-serif text-xl tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {timeline}
      {/* Unified Domain Tabs */}
      <Tabs value={activeTab} onValueChange={handleTabChange} className="space-y-5">
        <TabsList variant="underline" className="h-auto w-full flex-wrap justify-start gap-x-5 gap-y-0 border-b border-border">
          <TabsTrigger value="assets" variant="underline" className="min-h-11 gap-1.5 text-sm">
            <Package className="size-3.5" /> Assets ({summary.counts.assets})
          </TabsTrigger>
          <TabsTrigger value="warranties" variant="underline" className="min-h-11 gap-1.5 text-sm">
            <ShieldCheck className="size-3.5" /> Warranties ({summary.counts.warranties})
          </TabsTrigger>
          <TabsTrigger value="bills" variant="underline" className="min-h-11 gap-1.5 text-sm">
            <Receipt className="size-3.5" /> Bills ({summary.counts.bills})
          </TabsTrigger>
          <TabsTrigger value="subscriptions" variant="underline" className="min-h-11 gap-1.5 text-sm">
            <CreditCard className="size-3.5" /> Subscriptions ({summary.counts.subscriptions})
          </TabsTrigger>
          <TabsTrigger value="dates" variant="underline" className="min-h-11 gap-1.5 text-sm">
            <CalendarClock className="size-3.5" /> Important Dates ({summary.counts.importantDates})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="assets">
          <AssetsPanel
            recordId={recordId}
            key={`assets-${refreshTick}`}
            vaultDocuments={summary.vaultDocuments}
            warrantyOptions={summary.linkOptions.warranties}
            onChanged={triggerRefresh}
          />
        </TabsContent>

        <TabsContent value="warranties">
          <WarrantiesPanel
            recordId={recordId}
            key={`warranties-${refreshTick}`}
            vaultDocuments={summary.vaultDocuments}
            onChanged={triggerRefresh}
          />
        </TabsContent>

        <TabsContent value="bills">
          <BillsPanel
            recordId={recordId}
            key={`bills-${refreshTick}`}
            vaultDocuments={summary.vaultDocuments}
            onChanged={triggerRefresh}
          />
        </TabsContent>

        <TabsContent value="subscriptions">
          <SubscriptionsPanel
            recordId={recordId}
            key={`subs-${refreshTick}`}
            vaultDocuments={summary.vaultDocuments}
            onChanged={triggerRefresh}
          />
        </TabsContent>

        <TabsContent value="dates">
          <ImportantDatesPanel
            key={`dates-${refreshTick}`}
            vaultDocuments={summary.vaultDocuments}
            linkOptions={summary.linkOptions}
            onChanged={triggerRefresh}
          />
        </TabsContent>
      </Tabs>

      {/* Approved Document Conversion Modal */}
      {convertOpen && <ConvertDocumentDialog
        open={convertOpen}
        onOpenChange={setConvertOpen}
        document={null}
        approvedDocuments={summary.approvedDocuments}
        defaultRecordType={TAB_TO_RECORD_TYPE[activeTab]}
        onConverted={() => {
          triggerRefresh()
        }}
      />}
    </div>
  )
}
