"use client"

import * as React from "react"
import { LifekeeperShell } from "@/components/layout/lifekeeper-shell"
import { DashboardWelcome } from "@/components/dashboard/dashboard-welcome"
import { DashboardStats, OverviewStatsData } from "@/components/dashboard/dashboard-stats"
import { UpcomingActivity, UpcomingActivityItem } from "@/components/dashboard/upcoming-activity"
import { RecentDocuments, RecentDocumentItem } from "@/components/dashboard/recent-documents"
import { AiInsights, InsightItem } from "@/components/dashboard/ai-insights"
import { QuickUploadDialog } from "@/components/dashboard/quick-upload-dialog"
import { Button } from "@/components/ui/button"
import { AlertCircle, RefreshCw } from "lucide-react"

interface DashboardData {
  greeting: string
  userName: string
  overviewStats: OverviewStatsData & {
    vaultStorageFormatted?: string
    vaultStoragePercent?: number
  }
  upcomingActivity: UpcomingActivityItem[]
  recentDocuments: RecentDocumentItem[]
  aiInsights: InsightItem[]
}

export default function DashboardPage() {
  const [data, setData] = React.useState<DashboardData | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [uploadOpen, setUploadOpen] = React.useState(false)

  const fetchDashboardData = React.useCallback(async () => {
    try {
      setLoading(true)
      setError(null)

      const response = await fetch("/api/v1/dashboard/overview")
      if (!response.ok) {
        throw new Error(`Failed to load dashboard data (Status ${response.status})`)
      }

      const resData = await response.json()
      if (resData.success) {
        setData(resData)
      } else {
        throw new Error(resData.error || "Failed to fetch dashboard data")
      }
    } catch (err: any) {
      console.error("Dashboard fetch error:", err)
      setError(err.message || "An unexpected error occurred while loading your vault.")
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    fetchDashboardData()
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search)
      if (params.get("upload") === "true") {
        setUploadOpen(true)
      }
    }
  }, [fetchDashboardData])

  return (
    <LifekeeperShell
      breadcrumbs={["Lifekeeper", "Overview"]}
      storageFormatted={data?.overviewStats?.vaultStorageFormatted || "0.0 MB of 10.0 GB encrypted"}
      storagePercent={data?.overviewStats?.vaultStoragePercent || 0}
      onDocumentUploaded={fetchDashboardData}
    >
      <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
        {/* Error Alert Banner */}
        {error && (
          <div className="p-4 rounded-xl border border-terracotta/40 bg-terracotta/10 text-foreground flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="size-4 text-terracotta shrink-0" />
              <span>{error}</span>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={fetchDashboardData}
              className="h-8 text-xs gap-1 border-terracotta/30 hover:bg-terracotta/20 cursor-pointer"
            >
              <RefreshCw className="size-3" />
              <span>Retry</span>
            </Button>
          </div>
        )}

        {/* 1. Welcome Section */}
        <DashboardWelcome
          greeting={data?.greeting || "Good day"}
          userName={data?.userName || "there"}
          pendingCount={data?.overviewStats?.pendingReminders || 0}
          totalDocuments={data?.overviewStats?.totalDocuments || 0}
          onUploadClick={() => setUploadOpen(true)}
        />

        {/* 2. Overview Statistics (5 KPI Metrics) */}
        <section aria-label="Vault Overview Statistics">
          <DashboardStats
            stats={data?.overviewStats}
            loading={loading}
          />
        </section>

        {/* 3. Main Dashboard Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Recent Documents (7 cols) */}
          <div className="lg:col-span-7 space-y-6">
            <RecentDocuments
              documents={data?.recentDocuments}
              loading={loading}
              onUploadClick={() => setUploadOpen(true)}
            />
          </div>

          {/* Right Column: Upcoming Activity & AI Insights (5 cols) */}
          <div className="lg:col-span-5 space-y-6">
            {/* Upcoming Activity */}
            <UpcomingActivity
              items={data?.upcomingActivity}
              loading={loading}
              onAddReminderClick={() => {
                window.location.href = "/reminders"
              }}
            />

            {/* AI Insights derived strictly from actual user data */}
            <AiInsights
              insights={data?.aiInsights}
              loading={loading}
              onUploadClick={() => setUploadOpen(true)}
            />
          </div>
        </div>
      </div>

      {/* Quick Upload Modal Dialog */}
      <QuickUploadDialog
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        onSuccess={fetchDashboardData}
      />
    </LifekeeperShell>
  )
}
