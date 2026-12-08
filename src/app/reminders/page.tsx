'use client';

import * as React from 'react';
import { useAuth } from '@clerk/nextjs';
import { LifekeeperShell } from '@/components/layout/lifekeeper-shell';
import { RemindersDashboard } from '@/components/reminders/reminders-dashboard';
import type { RecordsSummaryData } from '@/components/records/types';
import { Button } from '@/components/ui/button';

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
};

export default function RemindersPage() {
  const { isLoaded, userId } = useAuth();
  const [summary, setSummary] = React.useState<RecordsSummaryData>(EMPTY_SUMMARY);
  const [summaryUnavailable, setSummaryUnavailable] = React.useState(false);
  const [refreshTick, setRefreshTick] = React.useState(0);

  React.useEffect(() => {
    if (!isLoaded || !userId) return;
    let cancelled = false;
    const run = async () => {
      try {
        const res = await fetch('/api/v1/records/summary');
        if (!res.ok) throw new Error('Linked records unavailable');
        const data = await res.json();
        if (!data?.success) throw new Error('Linked records unavailable');
        if (!cancelled) {
          setSummary(data);
          setSummaryUnavailable(false);
        }
      } catch {
        if (!cancelled) setSummaryUnavailable(true);
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [refreshTick, isLoaded, userId]);

  const handleRefresh = () => {
    setRefreshTick((t) => t + 1);
  };

  return (
    <LifekeeperShell breadcrumbs={['Lifekeeper', 'Reminders & Timeline']}>
      <div className="p-4 sm:p-6 lg:p-8">
        {summaryUnavailable && (
          <div role="alert" className="mb-3 flex items-center gap-3 text-sm">
            Linked records are unavailable.
            <Button variant="outline" size="sm" onClick={handleRefresh}>Retry</Button>
          </div>
        )}
        <React.Suspense fallback={<p role="status">Loading reminders…</p>}>
          <RemindersDashboard
            key={`reminders-${refreshTick}`}
            summary={summary}
            onRefreshSummary={handleRefresh}
          />
        </React.Suspense>
      </div>
    </LifekeeperShell>
  );
}
