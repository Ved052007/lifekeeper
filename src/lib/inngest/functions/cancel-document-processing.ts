import { inngest } from '../client';
import { processingTransition, updateProcessingState } from '@/lib/documents/processing-state';

export const cancelDocumentProcessing = inngest.createFunction(
  { id: 'cancel-document-processing' },
  { event: 'document/process.cancelled' },
  async ({ event, step }) => {
    const { documentId, organizationId, runId } = event.data;
    if (!documentId || !organizationId || !runId) throw new Error('Cancellation requires a scoped run');
    const updated = await step.run('record-cancellation', () => updateProcessingState(documentId, current => {
      // A delayed cancellation for a previous run must never cancel its replacement.
      if (current.runId !== runId || !['PROCESSING', 'QUEUED', 'VECTORIZING'].includes(current.currentStatus)) return current;
      return processingTransition(current, 'CANCELLED');
    }, organizationId));
    return { success: updated.processing.runId === runId && updated.processing.currentStatus === 'CANCELLED', documentId, status: updated.processing.currentStatus };
  }
);
