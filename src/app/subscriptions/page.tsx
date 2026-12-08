"use client"

import * as React from "react"
import Link from "next/link"
import { LifekeeperShell } from "@/components/layout/lifekeeper-shell"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { SubscriptionsPanel } from "@/components/records/subscriptions-panel"
import { ConvertDocumentDialog } from "@/components/records/convert-document-dialog"
import type { RecordsSummaryData } from "@/components/records/types"
import { formatRecordCurrency } from "@/lib/records/schemas"
import { ArrowRight, Sparkles, CreditCard, Wallet, FileCheck2 } from "lucide-react"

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

export default function SubscriptionsPage() {
  const [summary, setSummary] = React.useState<RecordsSummaryData>(EMPTY_SUMMARY)
  const [summaryUnavailable, setSummaryUnavailable] = React.useState(false)
  const [convertOpen, setConvertOpen] = React.useState(false)
  const [refreshTick, setRefreshTick] = React.useState(0)

  React.useEffect(() => {
    let cancelled = false
    const run = async () => {
      try {
        const res = await fetch("/api/v1/records/summary")
        if (!res.ok) throw new Error('Subscriptions summary unavailable')
        const data = await res.json()
        if (!data?.success) throw new Error('Subscriptions summary unavailable')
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
  }, [refreshTick])

  const handleChanged = () => {
    setRefreshTick((t) => t + 1)
  }

  return (
    <LifekeeperShell breadcrumbs={["Lifekeeper", "Subscriptions"]}>
      <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
        <div className="archive-page-heading">
          <div>
            <h1 className="font-serif text-3xl font-normal text-foreground">
              Subscriptions &amp; Recurring Services
            </h1>
            <p className="text-xs text-muted-foreground mt-1">
              Manage recurring memberships, software, utilities, and renewal dates connected directly to your supporting invoices.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            {summary.approvedDocuments.length > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setConvertOpen(true)}
                className="gap-1.5 h-9 text-xs bg-card border-border hover:bg-sage/40"
              >
                <Sparkles className="size-3.5 text-forest" />
                Convert Approved Invoice ({summary.approvedDocuments.length})
              </Button>
            )}
            <Link href="/records?tab=bills">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5 h-9 text-xs bg-card border-border hover:bg-muted"
              >
                <span>View All Personal Records</span>
                <ArrowRight className="size-3.5" />
              </Button>
            </Link>
          </div>
        </div>

        {summaryUnavailable ? (
          <div role="alert" className="flex items-center gap-3 text-sm">
            Subscription totals are unavailable.
            <Button variant="outline" size="sm" onClick={handleChanged}>Retry</Button>
          </div>
        ) : <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="border-border bg-card shadow-subtle">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
                  Active Services
                </span>
                <div className="size-7 rounded-md bg-sage/60 text-forest flex items-center justify-center">
                  <CreditCard className="size-3.5" />
                </div>
              </div>
              <div className="font-serif text-3xl font-normal text-foreground mt-2 leading-none tabular-nums">
                {summary.counts.activeSubscriptions}
              </div>
              <p className="text-[11px] text-muted-foreground mt-1.5">
                {summary.counts.subscriptions} total subscription{summary.counts.subscriptions === 1 ? "" : "s"} tracked
              </p>
            </CardContent>
          </Card>

          <Card className="border-border bg-card shadow-subtle">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
                  Estimated Monthly Spend
                </span>
                <div className="size-7 rounded-md bg-sage/60 text-forest flex items-center justify-center">
                  <Wallet className="size-3.5" />
                </div>
              </div>
              <div className="font-serif text-3xl font-normal text-foreground mt-2 leading-none tabular-nums">
                {formatRecordCurrency(summary.metrics.monthlySubscriptionSpend, "USD")}
              </div>
              <p className="text-[11px] text-muted-foreground mt-1.5">
                Normalized monthly recurring commitment
              </p>
            </CardContent>
          </Card>

          <Card className="border-border bg-card shadow-subtle">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
                  Approved Docs Ready
                </span>
                <div className="size-7 rounded-md bg-sage/60 text-forest flex items-center justify-center">
                  <FileCheck2 className="size-3.5" />
                </div>
              </div>
              <div className="font-serif text-3xl font-normal text-foreground mt-2 leading-none tabular-nums">
                {summary.approvedDocuments.length}
              </div>
              <p className="text-[11px] text-muted-foreground mt-1.5">
                Verified invoices &amp; contracts ready to link or convert
              </p>
            </CardContent>
          </Card>
        </div>

        }

        <SubscriptionsPanel
          key={`subs-${refreshTick}`}
          vaultDocuments={summary.vaultDocuments}
          onChanged={handleChanged}
          onOpenConvert={() => setConvertOpen(true)}
        />

        <ConvertDocumentDialog
          open={convertOpen}
          onOpenChange={setConvertOpen}
          document={null}
          approvedDocuments={summary.approvedDocuments}
          defaultRecordType="SUBSCRIPTION"
          onConverted={handleChanged}
        />
      </div>
    </LifekeeperShell>
  )
}
