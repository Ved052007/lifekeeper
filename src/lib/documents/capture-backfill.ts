import { prisma } from '@/lib/db';
import { isLegacyOcrPlaceholder, isLikelyBinaryGarbage } from '@/lib/file-processing';
import { captureHash } from './capture';
import { enqueueCapture } from './capture-jobs';
import { processingSnapshot } from './processing-state';

export async function backfillCaptureState() {
  const active = { deletedAt: null, organization: { deletedAt: null }, captures: { none: {} } };
  const interrupted = await prisma.document.findMany({
    where: {
      ...active, id: { startsWith: 'inbox_' }, workflowStatus: 'DRAFT', OR: [
        { processing: { path: ['currentStatus'], equals: 'QUEUED' } },
        { processing: { path: ['currentStatus'], equals: 'PROCESSING' } },
      ],
    },
    orderBy: { id: 'asc' }, take: 25, select: { id: true, organizationId: true, processing: true },
  });
  for (const document of interrupted) {
    const { runId } = processingSnapshot(document.processing);
    if (!runId) continue;
    await prisma.$transaction(tx => enqueueCapture(tx, {
      id: runId, organizationId: document.organizationId, targetId: document.id, mode: 'inbox',
    }));
  }

  const legacy = await prisma.document.findMany({
    where: {
      ...active, workflowStatus: { notIn: ['ARCHIVED', 'REJECTED'] },
      extractedText: { not: null },
    },
    orderBy: { id: 'asc' }, take: 25, select: { id: true, organizationId: true, extractedText: true },
  });
  // Each inserted row is the checkpoint. Legacy text is retained without asserting byte or page provenance.
  const result = await prisma.documentCapture.createMany({
    skipDuplicates: true,
    data: legacy.map(({ id, organizationId, extractedText }) => {
      const text = extractedText && !isLegacyOcrPlaceholder(extractedText) && !isLikelyBinaryGarbage(extractedText) ? extractedText : null;
      return {
        id: `legacy_${captureHash(`${organizationId}\0${id}`)}`, organizationId, targetId: id, documentId: id,
        mode: id.startsWith('inbox_') ? 'inbox' : 'vault', state: 'DONE', dueAt: new Date(),
        text, textHash: text ? captureHash(text) : null,
        evidence: { textStatus: text ? 'legacy-unverified' : 'unreadable', fields: {}, pages: [] },
      };
    }),
  });
  return { legacySnapshots: result.count, interruptedCandidates: interrupted.length };
}
