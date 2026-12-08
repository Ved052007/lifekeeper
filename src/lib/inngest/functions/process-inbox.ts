import { captureEvent } from '@/lib/documents/capture-jobs';
import { processCapturedDocument } from '@/lib/documents/process-capture';
import { inngest } from '../client';

// Keep the worker and producer names registered for events from older releases.
export const processInbox = inngest.createFunction({
  id: 'process-smart-inbox',
  retries: 2,
  concurrency: { limit: 1, key: 'event.data.documentId' },
}, { event: captureEvent }, async ({ event, step }) => {
  const { documentId, organizationId, runId } = event.data;
  if (typeof documentId !== 'string' || typeof organizationId !== 'string' || typeof runId !== 'string') return;
  // Durable step output contains only the resulting state. Evidence stays in the workspace database.
  return step.run('extract-and-store', () => processCapturedDocument(runId, organizationId, documentId));
});
