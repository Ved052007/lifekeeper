import { serve } from 'inngest/next';
import { GET } from '@/app/api/inngest/route';
import { analyzeDocument } from '@/lib/inngest/functions/analyze-document';
import { cancelDocumentProcessing } from '@/lib/inngest/functions/cancel-document-processing';
import { processDocumentBasic } from '@/lib/inngest/functions/process-document-basic';
import { processDocumentFull } from '@/lib/inngest/functions/process-document-full';
import { processScheduledReminders } from '@/lib/inngest/functions/process-reminders';
import { scoreDocument } from '@/lib/inngest/functions/score-document';
import { vectorizeDocument } from '@/lib/inngest/functions/vectorize-document';
import { processInbox } from '@/lib/inngest/functions/process-inbox';
import { scanWorkspaceInsights } from '@/lib/inngest/functions/scan-insights';
import { reconcileDocumentCaptures } from '@/lib/inngest/functions/reconcile-captures';

jest.mock('inngest/next', () => ({ serve: jest.fn(() => ({ GET: jest.fn(), POST: jest.fn(), PUT: jest.fn() })) }));

test('the serving endpoint registers each real worker and its current producer event', () => {
  expect(GET).toBeDefined();
  const workers = [
    [processDocumentBasic, 'document/process-basic.requested'],
    [processDocumentFull, 'document/process-full.requested'],
    [analyzeDocument, 'document/process.analyze'],
    [cancelDocumentProcessing, 'document/process.cancelled'],
    [scoreDocument, 'document/score.requested'],
    [vectorizeDocument, 'document/vectorize.requested'],
    [processScheduledReminders, 'reminders/process.due'],
    [processInbox, 'document/inbox.requested'],
    [scanWorkspaceInsights, 'records/insights.scan.requested'],
    [reconcileDocumentCaptures, 'document/capture.reconcile'],
  ] as const;

  expect(serve).toHaveBeenCalledWith(expect.objectContaining({ functions: workers.map(([worker]) => worker) }));
  for (const [worker, event] of workers) {
    expect(worker.opts).toMatchObject({ triggers: expect.arrayContaining([expect.objectContaining({ event })]) });
  }
  expect(scanWorkspaceInsights.opts).toMatchObject({ triggers: expect.arrayContaining([{ cron: '0 6 * * *' }]) });
});
