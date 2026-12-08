import { backfillCaptureState } from '@/lib/documents/capture-backfill';
import { reconcileCaptures } from '@/lib/documents/capture';
import { inngest } from '../client';

export const reconcileDocumentCaptures = inngest.createFunction({
  id: 'reconcile-document-captures', retries: 2, concurrency: { limit: 1 },
}, [{ cron: '* * * * *' }, { event: 'document/capture.reconcile' }], async ({ step }) => {
  const recovered = await step.run('recover-capture-jobs', reconcileCaptures);
  const backfilled = await step.run('checkpoint-legacy-capture-state', backfillCaptureState);
  return { ...recovered, ...backfilled };
});
