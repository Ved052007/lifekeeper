import { processingJson, processingSnapshot, processingTransaction, processingTransition } from '@/lib/documents/processing-state';
import { inngest } from '../client';
import { documentProcessor } from '@/lib/ai/document-processor';
import { prisma } from '@/lib/db';

type Job = { documentId: string; organizationId: string; runId: string; userId?: string };

// A delayed delivery can only act on its original workspace and run. Do not
// write back an unchanged snapshot, since that would still bump updatedAt.
async function transition(job: Job, target: 'PROCESSING' | 'FAILED' | 'COMPLETED', sectionsCount?: number) {
  const { documentId, organizationId, userId, runId } = job;
  return processingTransaction(prisma, async tx => {
    const where = { id: documentId, organizationId, deletedAt: null };
    const doc = await tx.document.findFirst({
      where: { ...where, workflowStatus: { notIn: ['ARCHIVED', 'REJECTED'] } },
      select: { processing: true, name: true },
    });
    if (!doc) return false;
    const current = processingSnapshot(doc.processing);
    if (current.runId !== runId) return false;
    const failed = target === 'FAILED';
    if (target === 'COMPLETED') {
      // The processor committed the result and COMPLETED in one transaction.
      if (current.currentStatus !== 'COMPLETED') return false;
    } else {
      if (!['QUEUED', 'PROCESSING'].includes(current.currentStatus)) return false;
      if (target === 'PROCESSING' && current.currentStatus === 'PROCESSING') return true;
      const next = processingTransition(current, target, failed ? 'Basic processing failed' : null);
      await tx.document.update({ where, data: { processing: processingJson(next) } });
    }

    if (userId && target !== 'PROCESSING') {
      const user = await tx.user.findFirst({ where: { id: userId, organizationId, deletedAt: null }, select: { id: true } });
      if (user) await tx.notification.create({
        data: {
          organizationId, userId,
          type: failed ? 'WARNING' : 'SUCCESS',
          title: failed ? 'Document Processing Failed' : 'Document Upload Complete',
          message: failed ? 'A document could not be processed. Check its status in the vault.'
            : '"' + doc.name + '" has been processed and is ready for review',
          metadata: { documentId, processingType: 'basic', runId, ...(failed ? {} : { sectionsCount }) },
          priority: failed ? 'HIGH' : 'LOW', category: 'GENERAL',
        },
      });
    }
    return true;
  });
}

export const processDocumentBasic = inngest.createFunction(
  {
    id: 'process-document-basic',
    name: 'Process Document Basic',
    retries: 3,
    idempotency: 'event.data.runId',
    cancelOn: [{ event: 'document/process.cancelled', if: 'async.data.documentId == event.data.documentId && async.data.organizationId == event.data.organizationId && (!async.data.runId || async.data.runId == event.data.runId)' }],
    concurrency: { limit: 5 },
    onFailure: async ({ event, step }) => {
      const job = event.data.event.data;
      const { documentId, organizationId, runId } = job;
      if (!documentId || !organizationId || !runId) return;
      const failed = await step.run('update-document-failed', () => transition(job, 'FAILED'));
      if (failed) await step.sendEvent('send-failure-event', {
        name: 'document/process-basic.failed',
        data: { documentId, organizationId, runId, error: 'Basic processing failed' },
      });
    },
  },
  { event: 'document/process-basic.requested' },
  async ({ event, step }) => {
    const { documentId, organizationId, runId } = event.data;
    if (!documentId || !organizationId || !runId) throw new Error('Basic processing requires a scoped run');
    const startTime = Date.now();
    const claimed = await step.run('fetch-and-update-document', () => transition(event.data, 'PROCESSING'));
    if (!claimed) return { skipped: true };
    const result = await step.run('process-basic-content', async () => {
      const processed = await documentProcessor.processDocumentBasic(documentId, organizationId, runId);
      if (processed.skipped) return null;
      if (!processed.success) throw new Error('Basic processing failed');
      return { sectionsCount: processed.aiData?.structure.sections.length || 0 };
    });
    if (!result) return { skipped: true };
    const current = await step.run('create-notification', () => transition(event.data, 'COMPLETED', result.sectionsCount));
    if (!current) return { skipped: true };
    const processingTime = Date.now() - startTime;
    await step.sendEvent('send-completion-event', {
      name: 'document/process-basic.completed',
      data: { documentId, organizationId, runId, processingTime, sectionsCount: result.sectionsCount },
    });
    return { success: true, documentId, processingType: 'basic', sectionsExtracted: result.sectionsCount, processingTime };
  }
);
