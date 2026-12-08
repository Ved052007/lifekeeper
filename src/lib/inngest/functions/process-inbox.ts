import type { Prisma } from '@prisma/client';
import { inngest } from '../client';
import { prisma } from '@/lib/db';
import { inboxEvent, inboxScope, setInboxFailure } from '@/lib/inbox/service';
import { jsonObject, processingSnapshot, processingTransaction, processingTransition } from '@/lib/documents/processing-state';
import { downloadFileWithFallback } from '@/lib/storage/path-utils';
import { fileProcessor, isLegacyOcrPlaceholder, isLikelyBinaryGarbage } from '@/lib/file-processing';
import { extractDocumentIntelligence } from '@/lib/ai/intelligence/extractor';

export const processInbox = inngest.createFunction({
  id: 'process-smart-inbox',
  retries: 2,
  concurrency: { limit: 1, key: 'event.data.documentId' },
  onFailure: async ({ event, step }) => {
    const { documentId, organizationId, runId } = event.data.event.data;
    if (!documentId || !organizationId || !runId) return;
    await step.run('fail-inbox-extraction', () => setInboxFailure(
      documentId, organizationId, runId, 'Extraction could not finish. Retry from the inbox.',
    ));
  },
}, { event: inboxEvent }, async ({ event, step }) => {
  const { documentId, organizationId, runId } = event.data;
  if (!documentId || !organizationId || !runId) return;
  // Keep file bytes, document text and model output out of the queue's durable step output.
  return step.run('extract-and-store', async () => {
    const where = { id: documentId, organizationId, deletedAt: null };
    const doc = await processingTransaction(prisma, async (tx: Prisma.TransactionClient) => {
      const found = await tx.document.findFirst({ where: inboxScope(organizationId, documentId) });
      if (!found || found.workflowStatus !== 'DRAFT') return null;
      const current = processingSnapshot(found.processing);
      if (current.runId !== runId || !['QUEUED', 'PROCESSING'].includes(current.currentStatus)) return null;
      await tx.document.update({ where, data: {
        processing: processingTransition(current, 'PROCESSING', null, { progress: 15, currentStep: 'Reading private file' }) as unknown as Prisma.InputJsonObject,
      } });
      return found;
    });
    if (!doc) return { status: 'skipped' };
    const file = await downloadFileWithFallback(doc.filePath, organizationId);
    if (!file.data) throw new Error('Private file unavailable for inbox extraction');
    const buffer = Buffer.from(await file.data.arrayBuffer());
    const extracted = await fileProcessor.processFileWithFallback(buffer, doc.mimeType);
    const text = extracted.success && !isLegacyOcrPlaceholder(extracted.text) && !isLikelyBinaryGarbage(extracted.text)
      ? extracted.text : '';
    const intelligence = await extractDocumentIntelligence(text, doc.name, doc.mimeType, {
      imageBuffer: doc.mimeType.startsWith('image/') ? buffer : undefined,
      pdfBuffer: doc.mimeType === 'application/pdf' ? buffer : undefined,
    });
    if (intelligence.extractionStatus === 'FAILED') {
      await setInboxFailure(documentId, organizationId, runId, 'No supported fields could be read. Retry with a readable source.');
      return { status: 'unreadable' };
    }

    return processingTransaction(prisma, async (tx: Prisma.TransactionClient) => {
      const latest = await tx.document.findFirst({ where });
      if (!latest || latest.workflowStatus !== 'DRAFT') return { status: 'skipped' };
      const current = processingSnapshot(latest.processing);
      if (current.runId !== runId || current.currentStatus !== 'PROCESSING') return { status: 'skipped' };
      await tx.document.update({ where, data: {
        extractedText: text, summary: intelligence.summary,
        analysis: { ...jsonObject(latest.analysis), intelligence } as Prisma.InputJsonObject,
        workflowStatus: 'REVIEW',
        processing: processingTransition(current, 'COMPLETED', null, { currentStep: 'Ready to review' }) as unknown as Prisma.InputJsonObject,
      } });
      return { status: 'ready' };
    });
  });
});
