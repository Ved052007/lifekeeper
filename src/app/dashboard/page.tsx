"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { LifekeeperShell } from "@/components/layout/lifekeeper-shell"
import { DashboardWelcome } from "@/components/dashboard/dashboard-welcome"
import { DashboardStats } from "@/components/dashboard/dashboard-stats"
import { UpcomingActivity } from "@/components/dashboard/upcoming-activity"
import { RecentDocuments } from "@/components/dashboard/recent-documents"
import { AiInsights } from "@/components/dashboard/ai-insights"
import { Button } from "@/components/ui/button"
import { AlertCircle, RefreshCw } from "lucide-react"
import { useDashboardOverview } from "@/lib/queries/dashboard-overview"

export default function DashboardPage() {
  const router = useRouter()
  const { data, dataUpdatedAt, isLoading, error, refetch } = useDashboardOverview()
  const [uploadOpen, setUploadOpen] = React.useState(() => {
    if (typeof window !== "undefined") {
      return new URLSearchParams(window.location.search).get("upload") === "true"
    }
    return false
  })

  const errorMessage = error instanceof Error ? error.message : null

  return (
    <LifekeeperShell
      breadcrumbs={["Lifekeeper", "Overview"]}
      overview={{ data, updatedAt: dataUpdatedAt }}
      uploadOpen={uploadOpen}
      onUploadOpenChange={setUploadOpen}
    >
      <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
        {errorMessage && (
          <div role="alert" className="p-4 rounded-xl border border-terracotta/40 bg-terracotta/10 text-foreground flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="size-4 text-terracotta shrink-0" />
              <span>{errorMessage}</span>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void refetch()}
              className="h-8 text-xs gap-1 border-terracotta/30 hover:bg-terracotta/20 cursor-pointer"
            >
              <RefreshCw className="size-3" />
              <span>Retry</span>
            </Button>
          </div>
        )}

        {(!errorMessage || data) && <>
        <DashboardWelcome
          greeting={data?.greeting}
          pendingCount={data?.overviewStats?.pendingReminders}
          totalDocuments={data?.overviewStats?.totalDocuments}
          onUploadClick={() => setUploadOpen(true)}
        />

        <section aria-label="Vault Overview Statistics">
          <DashboardStats
            stats={data?.overviewStats}
            loading={isLoading && !data}
          />
        </section>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-7 space-y-6">
            <RecentDocuments
              documents={data?.recentDocuments}
              loading={isLoading && !data}
              onUploadClick={() => setUploadOpen(true)}
            />
          </div>

          <div className="xl:col-span-5 space-y-6">
            <UpcomingActivity
              items={data?.upcomingActivity}
              loading={isLoading && !data}
              onAddReminderClick={() => {
                router.push("/reminders" as any)
              }}
            />

            <AiInsights
              insights={data?.aiInsights}
              loading={isLoading && !data}
              onUploadClick={() => setUploadOpen(true)}
            />
          </div>
        </div>
        </>}
      </div>
    </LifekeeperShell>
  )
}
