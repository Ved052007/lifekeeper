import { inngest } from '../client';
import { prisma } from '@/lib/prisma';
import { defaultEmbeddingProcessor } from '@/lib/ai/services/document-embedding-processor';
import { assertProcessingRun, processingTransition, updateProcessingState } from '@/lib/documents/processing-state';

export const vectorizeDocument = inngest.createFunction(
  {
    id: 'vectorize-document',
    name: 'Vectorize Document',
    retries: 3,
    concurrency: 3,
    cancelOn: [{ event: 'document/process.cancelled', if: 'async.data.documentId == event.data.documentId && async.data.organizationId == event.data.organizationId && (!async.data.runId || async.data.runId == event.data.runId)' }],
    onFailure: async ({ event, step }) => {
      const { documentId, organizationId, runId, jobId } = event.data.event.data;
      if (!runId || !documentId || !organizationId) return;
      await step.run('mark-vectorization-failed', () => updateProcessingState(documentId, current => {
        if (current.runId !== runId || !['QUEUED', 'VECTORIZING'].includes(current.currentStatus)) return current;
        return processingTransition(current, 'FAILED', 'Vectorization failed');
      }, organizationId));
      await step.sendEvent('vectorization-failed', {
        name: 'document/vectorize.failed', data: { documentId, organizationId, jobId },
      });
    },
  },
  { event: 'document/vectorize.requested' },
  async ({ event, step }) => {
    const { documentId, organizationId, runId, jobId, options = {} } = event.data;
    if (!runId || !documentId || !organizationId) throw new Error('Vectorization requires a scoped processing run');

    const result = await step.run('generate-embeddings', async () => {
      const document = await prisma.document.findFirst({ where: { id: documentId, organizationId, deletedAt: null } });
      if (!document?.extractedText?.trim()) throw new Error('Document text unavailable');
      const started = await updateProcessingState(documentId, current => {
        assertProcessingRun(current, runId);
        return processingTransition(current, 'VECTORIZING', null, { progress: 20 });
      }, organizationId);
      const processed = await defaultEmbeddingProcessor.processDocument({ ...document, processing: started.processing }, options);
      if (!processed.success) throw new Error('Vectorization failed');
      return { stats: processed.stats, processingTimeMs: processed.processingTimeMs };
    });

    await step.run('finish-vectorization', () => updateProcessingState(documentId, current => {
      assertProcessingRun(current, runId);
      return processingTransition(current, 'COMPLETED');
    }, organizationId));
    await step.sendEvent('vectorization-completed', {
      name: 'document/vectorize.completed', data: { documentId, organizationId, jobId, ...result },
    });
    return { success: true, documentId, ...result };
  },
);
