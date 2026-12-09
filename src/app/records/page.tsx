import * as React from "react"
import { LifekeeperShell } from "@/components/layout/lifekeeper-shell"
import { PersonalRecordsHub } from "@/components/records/personal-records-hub"
import { VersionTimeline } from "@/components/records/version-timeline"

function RecordsLoadingFallback() {
  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      <div className="h-20 rounded-xl bg-card border border-border animate-pulse" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((idx) => (
          <div
            key={idx}
            className="h-28 rounded-xl bg-card border border-border animate-pulse"
          />
        ))}
      </div>
      <div className="h-96 rounded-xl bg-card border border-border animate-pulse" />
    </div>
  )
}

export default function RecordsPage() {
  return (
    <LifekeeperShell breadcrumbs={["Lifekeeper", "Personal Records"]}>
      <React.Suspense fallback={<RecordsLoadingFallback />}>
        <PersonalRecordsHub timeline={<React.Suspense fallback={null}><VersionTimeline /></React.Suspense>} />
      </React.Suspense>
    </LifekeeperShell>
  )
}
