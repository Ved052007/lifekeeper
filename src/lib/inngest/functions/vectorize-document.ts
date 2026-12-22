import { NonRetriableError } from 'inngest';
import { inngest } from '../client';
import { prisma } from '@/lib/prisma';
import { defaultEmbeddingProcessor } from '@/lib/ai/services/document-embedding-processor';
import { processingTransition, updateProcessingState, type ProcessingSnapshot } from '@/lib/documents/processing-state';

// A replay must not rewrite the document's updatedAt or publish a second outcome.
class InactiveVectorRun extends Error {}

async function transitionVectorRun(
  documentId: string, organizationId: string, runId: string,
  target: 'VECTORIZING' | 'COMPLETED' | 'FAILED',
) {
  try {
    return await updateProcessingState(documentId, (current: ProcessingSnapshot) => {
      if (target !== 'FAILED') {
        if (current.currentStatus === 'CANCELLED') throw new NonRetriableError('Processing run was cancelled');
        if (current.runId !== runId) throw new NonRetriableError('Processing run was superseded');
      }
      const canTransition = current.currentStatus === 'VECTORIZING' ||
        (current.currentStatus === 'QUEUED' && target !== 'COMPLETED');
      if (current.runId !== runId || !canTransition) throw new InactiveVectorRun();
      return processingTransition(current, target, target === 'FAILED' ? 'Vectorization failed' : null,
        target === 'VECTORIZING' ? { progress: 20 } : undefined);
    }, organizationId);
  } catch (error) {
    if (error instanceof InactiveVectorRun) return null;
    throw error;
  }
}

export const vectorizeDocument = inngest.createFunction(
  {
    id: 'vectorize-document',
    name: 'Vectorize Document',
    retries: 3,
    concurrency: 3,
    idempotency: 'event.data.runId',
    cancelOn: [{ event: 'document/process.cancelled', if: 'async.data.documentId == event.data.documentId && async.data.organizationId == event.data.organizationId && (!async.data.runId || async.data.runId == event.data.runId)' }],
    onFailure: async ({ event, step }) => {
      const { documentId, organizationId, runId, jobId } = event.data.event.data;
      if (!runId || !documentId || !organizationId) return;
      const failed = await step.run('mark-vectorization-failed', async () =>
        Boolean(await transitionVectorRun(documentId, organizationId, runId, 'FAILED')));
      if (!failed) return;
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
      const started = await transitionVectorRun(documentId, organizationId, runId, 'VECTORIZING');
      if (!started) return null;
      const processed = await defaultEmbeddingProcessor.processDocument({ ...document, processing: started.processing }, options);
      if (!processed.success) throw new Error('Vectorization failed');
      return { stats: processed.stats, processingTimeMs: processed.processingTimeMs };
    });

    if (!result) return { skipped: true, documentId };
    const finished = await step.run('finish-vectorization', async () =>
      Boolean(await transitionVectorRun(documentId, organizationId, runId, 'COMPLETED')));
    if (!finished) return { skipped: true, documentId };
    await step.sendEvent('vectorization-completed', {
      name: 'document/vectorize.completed', data: { documentId, organizationId, jobId, ...result },
    });
    return { success: true, documentId, ...result };
  },
);
