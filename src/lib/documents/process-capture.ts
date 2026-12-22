import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { downloadFileWithFallback } from '@/lib/storage/path-utils';
import { extractDocumentIntelligence } from '@/lib/ai/intelligence/extractor';
import { mapClassificationToDocumentType } from '@/lib/ai/intelligence/approval-service';
import { fileProcessor, isLegacyOcrPlaceholder, isLikelyBinaryGarbage } from '@/lib/file-processing';
import { captureHash } from './capture';
import { captureEvidence } from './capture-evidence';
import { claimCapture, deferCapture, failCapture } from './capture-jobs';
import { jsonObject, processingSnapshot, processingTransaction, processingTransition } from './processing-state';
import { markCaptureChange } from '@/lib/evidence-packs/review';

export async function processCapturedDocument(runId: string, organizationId: string, documentId: string) {
  const claimed = await claimCapture(runId, organizationId, documentId);
  if (!claimed) return { status: 'skipped' };
  const { run, document } = claimed;
  const scope = { id: documentId, organizationId, deletedAt: null, organization: { deletedAt: null } };
  try {
    const file = await downloadFileWithFallback(document.filePath, organizationId);
    if (!file.data) throw new Error('Original unavailable');
    const bytes = Buffer.from(await file.data.arrayBuffer());
    const sourceHash = captureHash(bytes);
    if (run.sourceHash && run.sourceHash !== sourceHash) {
      return await processingTransaction(prisma, async (tx: Prisma.TransactionClient) => {
        const current = await tx.documentCapture.findFirst({ where: { id: runId, organizationId, state: 'RUNNING', leaseToken: run.leaseToken } });
        if (!current) return { status: 'skipped' };
        await failCapture(tx, current, 'The stored original changed. Upload a fresh copy.');
        return { status: 'original-changed' };
      });
    }
    const parsed = await fileProcessor.processFileWithFallback(bytes, document.mimeType, { recordPages: true });
    const text = parsed.success && !isLegacyOcrPlaceholder(parsed.text) && !isLikelyBinaryGarbage(parsed.text)
      ? parsed.text : '';
    const needsVision = text.trim().length < 10;
    const intelligence = await extractDocumentIntelligence(text, document.name, document.mimeType, {
      imageBuffer: needsVision && document.mimeType.startsWith('image/') ? bytes : undefined,
      pdfBuffer: needsVision && document.mimeType === 'application/pdf' ? bytes : undefined,
    });
    const evidence = captureEvidence(text, parsed, intelligence);
    const readable = evidence.textStatus !== 'unreadable';
    const reviewable = intelligence.extractionStatus !== 'FAILED';
    const success = readable && (run.mode === 'vault' || reviewable);
    const message = evidence.provider === 'unavailable'
      ? 'The original needs OCR and the vision provider is unavailable. Retry or upload a readable copy.'
      : 'No supported fields could be read. Retry with a readable source.';
    if (!reviewable) intelligence.extractionError = message;
    const sections = evidence.pages.length ? evidence.pages.map(({ page, start, end }) => ({
      id: `page-${page}`, title: `Page ${page}`, content: text.slice(start, end),
    })) : text ? [{ id: 'document-text', title: 'Document text', content: text }] : [];

    return await processingTransaction(prisma, async (tx: Prisma.TransactionClient) => {
      const current = await tx.documentCapture.findFirst({ where: { id: runId, organizationId, state: 'RUNNING', leaseToken: run.leaseToken } });
      if (!current) return { status: 'skipped' };
      const latest = await tx.document.findFirst({ where: scope });
      const processing = processingSnapshot(latest?.processing);
      if (!latest || !['DRAFT', 'REVIEW'].includes(latest.workflowStatus) ||
          latest.filePath !== document.filePath || processing.runId !== runId || processing.currentStatus !== 'PROCESSING') {
        await tx.documentCapture.update({ where: { id: runId }, data: { state: 'FAILED', leaseToken: null } });
        return { status: 'skipped' };
      }
      await tx.documentCapture.update({ where: { id: runId }, data: {
        state: success ? 'DONE' : 'FAILED', leaseToken: null, sourceHash,
        text, textHash: captureHash(text), evidence: evidence as Prisma.InputJsonValue,
      } });
      await tx.document.update({ where: scope, data: {
        extractedText: text, summary: reviewable ? intelligence.summary : latest.summary,
        content: { ...jsonObject(latest.content), sections, tables: parsed.metadata?.tables ?? [],
          capture: { generation: runId, textStatus: evidence.textStatus, parserVersion: evidence.parserVersion } } as Prisma.InputJsonValue,
        analysis: { ...jsonObject(latest.analysis), intelligence } as Prisma.InputJsonValue,
        ...(run.mode === 'inbox' && reviewable ? { workflowStatus: 'REVIEW' as const } : {}),
        ...(run.mode === 'vault' && reviewable && latest.documentType === 'OTHER'
          ? { documentType: mapClassificationToDocumentType(intelligence.classification.value) } : {}),
        processing: processingTransition(processing, success ? 'COMPLETED' : 'FAILED', success ? null : message,
          { currentStep: success ? 'Ready to review' : 'Extraction failed' }) as Prisma.InputJsonValue,
      } });
      await markCaptureChange(tx, organizationId, documentId);
      return { status: success ? 'ready' : 'unreadable' };
    });
  } catch {
    return { status: await deferCapture(run) ? 'retry-scheduled' : 'skipped' };
  }
}
