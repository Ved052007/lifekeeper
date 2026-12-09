import JSZip from 'jszip';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { processingTransaction } from '@/lib/documents/processing-state';
import { claimLabels, evidenceChecklist, purposeLabels, timelineSchema, type EvidenceChange, type Purpose } from './contracts';
import { active, collectionKey, requirePack, savedCopy, selectedDocument } from './service';
import { EvidenceError, literalPattern } from './redaction';
import { archiveLimit, originalDigest, readOriginalBytes } from './original';
import { dayOf, inspectSelections, reviewMessages } from './review';

const extensions = new Map(Object.entries({
  'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif',
  'text/plain': 'txt', 'text/csv': 'csv', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
}));

export async function exportEvidence(organizationId: string, input: Extract<EvidenceChange, { operation?: 'export' }>) {
  const snapshot = await processingTransaction(prisma, async (db: Prisma.TransactionClient) => {
    const pack = await requirePack(db, organizationId, input.collectionId);
    if (pack.revision !== input.revision) throw new EvidenceError('The evidence pack changed. Review the latest selections.', 409);
    const selected = await db.lifeEvidenceDocument.findMany({ where: { ...collectionKey(organizationId, input.collectionId),
      documentId: { in: input.documentIds }, document: active }, include: { document: selectedDocument }, orderBy: { documentId: 'asc' } });
    if (selected.length !== input.documentIds.length) throw new EvidenceError('A selected file has been removed or is unavailable.', 409);
    const originals = selected.filter(row => row.mode === 'ORIGINAL');
    if (originals.length && !input.originalsReviewed) throw new EvidenceError('Review the selected original files before export.', 422);
    const blocked = (await inspectSelections(db, organizationId, selected, dayOf(pack.incidentDate))).find(row => row.reason);
    if (blocked?.reason) throw new EvidenceError(reviewMessages[blocked.reason], 409);
    if (input.includeNarrative && !pack.reviewed) throw new EvidenceError('Review the case narrative before including it.', 422);
    if (originals.reduce((sum, row) => sum + row.document.size, 0) > archiveLimit) throw new EvidenceError('Select fewer files to keep the package below 32 MiB.', 413);
    const copies = new Map<string, Awaited<ReturnType<typeof savedCopy>>>();
    for (const row of selected) if (row.mode === 'TEXT_COPY') {
      copies.set(row.documentId, await savedCopy(db, organizationId, row));
    }
    return { pack, selected, copies };
  });

  const { pack, selected, copies } = snapshot;
  const phrases = [...new Set([...copies.values()].flatMap(copy => copy.removed.map(phrase => phrase.trim().replace(/\s+/g, ' ').toLowerCase())))].sort((a, b) => b.length - a.length);
  const patterns = phrases.map(literalPattern).filter(Boolean);
  const matchers: RegExp[] = [];
  for (let i = 0; i < patterns.length; i += 64) matchers.push(new RegExp(patterns.slice(i, i + 64).join('|'), 'giu'));
  const maskSharedText = (text: string) => matchers.reduce((value, matcher) => value.replace(matcher, '[REDACTED]'), text);
  const zip = new JSZip();
  const files: { file: string; label: string; purpose: string }[] = [];
  const options = { date: new Date('2000-01-01T00:00:00.000Z'), createFolders: false };
  let size = 0;
  for (const [index, row] of selected.entries()) {
    const copy = copies.get(row.documentId);
    const number = String(index + 1).padStart(2, '0');
    let archivePath: string;
    let label: string;
    if (copy) {
      const safe = maskSharedText(copy.text);
      archivePath = `evidence/${number}-text-copy.txt`;
      label = copy.removed.length ? 'Redacted text copy' : 'Recorded text copy';
      zip.file(archivePath, safe, options);
      size += Buffer.byteLength(safe);
    } else {
      const bytes = await readOriginalBytes(row.document, organizationId).catch(async error => {
        if (error instanceof EvidenceError && error.status === 422) {
          await markOriginal(row.documentId, row.sourceHash, 'original-unavailable');
        }
        throw error;
      });
      if (originalDigest(bytes) !== row.sourceHash) {
        await markOriginal(row.documentId, row.sourceHash, 'original-changed');
        throw new EvidenceError('A selected original changed in storage. Review the source again before exporting.', 409);
      }
      archivePath = `evidence/${number}-original.${extensions.get(row.document.mimeType.toLowerCase()) ?? 'bin'}`;
      label = 'Original file';
      zip.file(archivePath, bytes, options);
      size += bytes.byteLength;
    }
    files.push({ file: archivePath, label, purpose: purposeLabels[row.purpose as Purpose] });
  }
  const checklist = evidenceChecklist(pack.kind, selected.map(row => row.purpose));
  const narrative = input.includeNarrative ? [
    '', 'USER-REVIEWED CASE NARRATIVE', pack.collection.label ?? '', '', 'Overview', pack.overview,
    '', 'Timeline', ...timelineSchema.parse(pack.timeline).sort((a, b) => a.date.localeCompare(b.date)).map(row => `${row.date}  ${row.description}`),
    '', 'Notes', pack.notes, '', 'Communication draft', pack.draft,
  ] : [];
  const summary = maskSharedText([
    'Lifekeeper evidence pack', claimLabels[pack.kind], '', 'GENERATED EVIDENCE CHECKLIST',
    ...checklist.map(row => `${row.ready ? 'Included' : 'Missing'}: ${purposeLabels[row.purpose]}`),
    '', 'EVIDENCE FILES', ...files.map(({ file, label, purpose }) => `${file} | ${label} | ${purpose}`),
    ...narrative,
  ].join('\n'));
  if (size + Buffer.byteLength(summary) > archiveLimit) throw new EvidenceError('Select fewer files to keep the package below 32 MiB.', 413);
  zip.file('case-overview.txt', summary, options);
  const archive = await zip.generateAsync({ type: 'arraybuffer', compression: 'STORE' });
  await processingTransaction(prisma, async (db: Prisma.TransactionClient) => {
    const latest = await requirePack(db, organizationId, input.collectionId);
    if (latest.revision !== input.revision) throw new EvidenceError('The evidence pack changed. Review the latest selections.', 409);
    const count = await db.document.count({
      where: { organizationId, ...active, OR: selected.map(({ document, staleReason }) => ({
        id: document.id, updatedAt: document.updatedAt,
        evidenceSelections: { some: { ...collectionKey(organizationId, input.collectionId), staleReason } },
      })) },
    });
    if (count !== selected.length) throw new EvidenceError('A selected source changed while preparing export. Review the latest selections.', 409);
  });
  return archive;

  async function markOriginal(documentId: string, sourceHash: string | null, staleReason: string) {
    await prisma.lifeEvidenceDocument.updateMany({
      where: { ...collectionKey(organizationId, input.collectionId), documentId, mode: 'ORIGINAL', sourceHash,
        pack: { revision: input.revision } },
      data: { staleReason },
    });
  }
}
