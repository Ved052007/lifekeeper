'use client';

import * as React from 'react';
import { useAuth } from '@clerk/nextjs';
import { LifekeeperShell } from '@/components/layout/lifekeeper-shell';
import { RemindersDashboard } from '@/components/reminders/reminders-dashboard';
import {
  EMPTY_RECORDS_SUMMARY,
  useInvalidateRecordsSummary,
  useRecordsSummary,
} from '@/lib/queries/records-summary';
import { Button } from '@/components/ui/button';

export default function RemindersPage() {
  const { isLoaded, userId } = useAuth();
  const summaryQuery = useRecordsSummary();
  const invalidateSummary = useInvalidateRecordsSummary();
  const summary = summaryQuery.data ?? EMPTY_RECORDS_SUMMARY;
  const summaryUnavailable = Boolean(isLoaded && userId && summaryQuery.isError);

  const handleRefresh = () => {
    invalidateSummary();
  };

  return (
    <LifekeeperShell breadcrumbs={['Lifekeeper', 'Reminders & Timeline']}>
      <div className="p-4 sm:p-6 lg:p-8">
        {summaryUnavailable && (
          <div role="alert" className="mb-3 flex items-center gap-3 text-sm">
            Linked records are unavailable.
            <Button variant="outline" size="sm" onClick={() => void summaryQuery.refetch()}>Retry</Button>
          </div>
        )}
        <React.Suspense fallback={<p role="status">Loading reminders…</p>}>
          <RemindersDashboard
            summary={summary}
            onRefreshSummary={handleRefresh}
          />
        </React.Suspense>
      </div>
    </LifekeeperShell>
  );
}
