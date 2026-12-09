import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { processingTransaction } from '@/lib/documents/processing-state';
import { readRecordedText } from '@/lib/documents/recorded-text';
import { assetSuggestions, nodeItem, nodeSelect } from '@/lib/life-graph/entities';
import { claimLabels, evidenceChecklist, maxSelections, starterDraft, timelineSchema, type EvidenceChange, type Purpose } from './contracts';
import { applyRedactions, EvidenceError, redactionPreview, textHash } from './redaction';
import { originalDigest, originalPath, readOriginalBytes } from './original';
import { dayOf, incidentReason, inspectSelections, makeSourceReview, reviewDateChange, reviewMessages, sourceCapturePending, sourceReviewFields } from './review';

type Db = Prisma.TransactionClient;
type Edit = Exclude<EvidenceChange, { operation?: 'export' | 'preview' }>;
export const active = { deletedAt: null, workflowStatus: { notIn: ['ARCHIVED', 'REJECTED'] } } satisfies Prisma.DocumentWhereInput;
export const collectionKey = (organizationId: string, collectionId: string) => ({ organizationId, collectionId });
const selectionFields = { id: true, name: true, documentType: true, mimeType: true, filePath: true, size: true, updatedAt: true } as const;
export const selectedDocument = { select: { ...selectionFields, ...sourceReviewFields } } as const;
const contextNode = { ...nodeSelect,
  asset: { select: { ...nodeSelect.asset.select, purchaseDate: true } },
  bill: { select: { ...nodeSelect.bill.select, paidAt: true } },
} as const satisfies Prisma.LifeGraphNodeSelect;

export async function requirePack(db: Db, organizationId: string, collectionId: string) {
  const pack = await db.lifeEvidencePack.findUnique({ where: { organizationId_collectionId: collectionKey(organizationId, collectionId) },
    include: { collection: { select: { label: true } } } });
  if (!pack) throw new EvidenceError('Evidence pack not found in this workspace.', 404);
  return pack;
}

export async function requireSourceText(db: Db, organizationId: string, documentId: string) {
  const { documents, limited } = await readRecordedText(organizationId, [documentId], 1, db);
  if (limited || !documents[0]?.text.trim()) {
    throw new EvidenceError('A complete recorded text snapshot is unavailable for this copy.', 422);
  }
  return documents[0].text;
}

export async function listEvidence(organizationId: string) {
  return prisma.lifeEvidencePack.findMany({ where: { organizationId },
    select: { collectionId: true, kind: true, updatedAt: true, reviewed: true, collection: { select: { label: true } } },
    orderBy: [{ updatedAt: 'desc' }, { collectionId: 'asc' }], take: 50 });
}

function classifySource(row: { mimeType: string; documentType: string; name: string }, preferred?: Purpose): Purpose {
  if (preferred) return preferred;
  if (row.mimeType.startsWith('image/')) return 'PHOTO';
  if (row.documentType === 'INSURANCE') return 'POLICY';
  if (/\bwarrant(?:y|ies)\b/i.test(row.name)) return 'WARRANTY';
  if (row.documentType === 'RECEIPTS_WARRANTIES' || /\b(?:invoice|receipt)\b/i.test(row.name)) return 'PURCHASE';
  if (/\b(?:payment|statement)\b/i.test(row.name)) return 'PAYMENT';
  if (/\b(?:email|letter|correspondence)\b/i.test(row.name)) return 'CORRESPONDENCE';
  if (/\b(?:rental|lease|agreement|contract)\b/i.test(row.name)) return 'AGREEMENT';
  return 'OTHER';
}

async function neighbors(organizationId: string, nodes: string[], limit: number) {
  if (!nodes.length) return [];
  return prisma.lifeGraphEdge.findMany({ where: { organizationId, removedAt: null, OR: [{ fromId: { in: nodes } }, { toId: { in: nodes } }] },
    select: { from: { select: contextNode }, to: { select: contextNode }, type: true }, orderBy: { id: 'asc' }, take: limit });
}

async function relatedEvidence(organizationId: string, collectionId: string, excluded: string[]) {
  const edges = await neighbors(organizationId, [collectionId], 12);
  const anchors = edges.map(edge => edge.from.id === collectionId ? edge.to : edge.from);
  const key = (node: typeof anchors[number]) => nodeItem(node);
  const assets = anchors.flatMap(node => node.asset ? [node.asset.id] : []).slice(0, 4);
  const bills = anchors.flatMap(node => node.bill ? [node.bill.id] : []);
  const [attached, adjacent, proposals, purchased] = await Promise.all([
    prisma.personalBill.findMany({ where: { organizationId, id: { in: bills } },
      select: { documents: { where: { ...active, organizationId }, select: { id: true }, orderBy: { id: 'asc' }, take: 8 } } }),
    neighbors(organizationId, anchors.map(anchor => anchor.id), 32),
    Promise.all(assets.map(assetId => assetSuggestions(prisma, organizationId, assetId))),
    prisma.personalWarranty.findMany({ where: { organizationId, assets: { some: { id: { in: assets }, organizationId } } },
      select: { receiptDocumentId: true }, orderBy: { id: 'asc' }, take: 12 }),
  ]);
  const candidates = new Map<string, { purpose?: Purpose; reason: string }>();
  function suggest(id: string, reason: string, purpose?: Purpose) {
    if (!candidates.has(id) && !excluded.includes(id)) candidates.set(id, { reason, purpose });
  }
  for (const anchor of anchors) if (anchor.document) suggest(anchor.document.id, 'Directly connected to this case.');
  for (const row of purchased) if (row.receiptDocumentId) suggest(row.receiptDocumentId, 'Saved receipt on a connected asset’s warranty.', 'PURCHASE');
  for (const bill of attached) for (const doc of bill.documents) suggest(doc.id, 'Attached to a connected expense or bill.');
  const connectedIds = new Set(anchors.map(node => node.id));
  for (const edge of adjacent) {
    const doc = connectedIds.has(edge.from.id) ? edge.to.document : edge.from.document;
    if (doc) suggest(doc.id, 'Connected to a record in this case.', edge.type === 'PURCHASE_DOCUMENT' ? 'PURCHASE' : undefined);
  }
  for (const proposal of proposals.flat()) if (proposal.item.kind === 'DOCUMENT') {
    suggest(proposal.item.id, proposal.reason, proposal.type === 'PURCHASE_DOCUMENT' ? 'PURCHASE' : undefined);
  }
  const ids = [...candidates.keys()].slice(0, 24);
  const rows = await prisma.document.findMany({ where: { ...active, organizationId, id: { in: ids } }, select: selectionFields });
  const { documents } = await readRecordedText(organizationId, rows.map(row => row.id), ids.length);
  const snippets = new Map(documents.map(row => [row.id, row.text.trim().slice(0, 240)]));
  const byId = new Map(rows.map(row => [row.id, row]));
  const suggestions = ids.flatMap(id => {
    const row = byId.get(id);
    const proposal = candidates.get(id);
    return row && proposal ? [{ id, name: row.name, purpose: classifySource(row, proposal.purpose), reason: proposal.reason,
      excerpt: snippets.get(id) ?? '', hasOriginal: originalPath(row) }] : [];
  });
  const visibleAnchorDocuments = await prisma.document.findMany({ where: { ...active, organizationId,
    id: { in: anchors.flatMap(node => node.document ? [node.document.id] : []) } }, select: { id: true } });
  const visibleIds = new Set(visibleAnchorDocuments.map(row => row.id));
  const recorded = anchors.flatMap(node => {
    const date = node.asset ? node.asset.purchaseDate : node.bill?.paidAt;
    if (!date) return [];
    return [{ date: date.toISOString().slice(0, 10), description: node.asset ? 'Recorded asset purchase' : 'Recorded payment', item: key(node) }];
  }).sort((a, b) => a.date.localeCompare(b.date));
  return { anchors: anchors.filter(node => !node.document || visibleIds.has(node.document.id)).map(key), suggestions, recorded };
}

export async function readEvidence(organizationId: string, collectionId: string, sourceId?: string) {
  const pack = await requirePack(prisma, organizationId, collectionId);
  const selected = await prisma.lifeEvidenceDocument.findMany({ where: collectionKey(organizationId, collectionId),
    include: { document: selectedDocument },
    orderBy: { documentId: 'asc' }, take: maxSelections });
  const incidentDate = dayOf(pack.incidentDate);
  const [{ anchors, suggestions, recorded }, reviews, requested] = await Promise.all([
    relatedEvidence(organizationId, collectionId, selected.map(row => row.document.id)),
    inspectSelections(prisma, organizationId, selected, incidentDate),
    sourceId ? prisma.document.findFirst({ where: { organizationId, id: sourceId, ...active }, select: selectionFields }) : null,
  ]);
  const documents = selected.map(({ document, purpose, mode, ranges, sourceHash }, index) => ({ id: document.id,
    name: document.deletedAt ? 'Removed document' : document.name, purpose: purpose as Purpose, mode,
    masked: Array.isArray(ranges) ? ranges.length : 0,
    available: !document.deletedAt && document.workflowStatus !== 'ARCHIVED' && document.workflowStatus !== 'REJECTED',
    hasOriginal: originalPath(document),
    originalReviewRequired: mode === 'ORIGINAL' && !sourceHash,
    review: reviews[index],
  }));
  const available = documents.filter(row => row.available);
  const timeline = timelineSchema.parse(pack.timeline).sort((a, b) => a.date.localeCompare(b.date));
  const generatedOverview = `${claimLabels[pack.kind]} with ${available.length} selected evidence ${available.length === 1 ? 'file' : 'files'} and ${anchors.length} linked ${anchors.length === 1 ? 'record' : 'records'}.`;
  return { collectionId, title: pack.collection.label ?? 'Evidence pack', revision: pack.revision, kind: pack.kind, incidentDate,
    overview: pack.overview, generatedOverview, notes: pack.notes, draft: pack.draft, timeline, reviewed: pack.reviewed, documents,
    checklist: evidenceChecklist(pack.kind, available.filter(row => !row.review.reason).map(row => row.purpose)), anchors, suggestions, recorded,
    reviewSource: requested ? { id: requested.id, name: requested.name, purpose: classifySource(requested), hasOriginal: originalPath(requested) } : null };
}

export async function previewEvidence(organizationId: string, collectionId: string, documentId: string, terms: string[]) {
  await requirePack(prisma, organizationId, collectionId);
  if (!await prisma.document.findFirst({ where: { id: documentId, organizationId, ...active }, select: { id: true } })) {
    throw new EvidenceError('Document not found in this workspace.', 404);
  }
  const text = await requireSourceText(prisma, organizationId, documentId);
  const preview = redactionPreview(text, terms);
  return { text: preview.text, masked: preview.ranges.length, token: preview.token };
}

export async function savedCopy(db: Db, organizationId: string, selection: { documentId: string; sourceHash: string | null; ranges: unknown }) {
  const recorded = await requireSourceText(db, organizationId, selection.documentId);
  if (textHash(recorded) !== selection.sourceHash) throw new EvidenceError('Recorded text changed. Review the affected text copy again.', 409);
  return applyRedactions(recorded, selection.ranges);
}

export async function readSelectedCopy(organizationId: string, collectionId: string, documentId: string) {
  return processingTransaction(prisma, async (db: Db) => {
    const pack = await requirePack(db, organizationId, collectionId);
    const selection = await db.lifeEvidenceDocument.findFirst({
      where: { ...collectionKey(organizationId, collectionId), documentId, mode: 'TEXT_COPY', document: active },
      include: { document: selectedDocument },
    });
    if (!selection) throw new EvidenceError('The selected text copy is unavailable.', 404);
    const [state] = await inspectSelections(db, organizationId, [selection], dayOf(pack.incidentDate));
    if (state.reason) throw new EvidenceError(reviewMessages[state.reason], 409);
    const copy = await savedCopy(db, organizationId, selection);
    return { text: copy.text, masked: copy.removed.length };
  });
}

async function verifyOriginal(organizationId: string, input: Extract<Edit, { operation?: 'original' }>) {
  const pack = await requirePack(prisma, organizationId, input.collectionId);
  if (pack.revision !== input.revision) throw new EvidenceError('The evidence pack changed. Refresh and try again.', 409);
  const document = await prisma.document.findFirst({ where: { ...active, organizationId, id: input.documentId }, select: selectionFields });
  if (!document) throw new EvidenceError('Document not found in this workspace.', 404);
  // Fetch storage before the transaction. Compare this document revision again when saving the selection.
  const [bytes, capture] = await Promise.all([
    readOriginalBytes(document, organizationId),
    prisma.documentCapture.findFirst({
      where: { organizationId, documentId: document.id, objectKey: document.filePath },
      select: { sourceHash: true },
    }),
  ]);
  const hash = originalDigest(bytes);
  if (capture && capture.sourceHash !== hash) {
    throw new EvidenceError('The original no longer matches its recorded capture. Restore the verified original before selecting it.', 409);
  }
  return { hash, document };
}

export async function saveEvidence(organizationId: string, input: Edit) {
  const scope = collectionKey(organizationId, input.collectionId);
  const where = { organizationId_collectionId: scope };
  const original = input.operation === 'original' ? await verifyOriginal(organizationId, input) : null;
  return processingTransaction(prisma, async (db: Db) => {
    if (input.operation === 'create') {
      const graph = { id: input.collectionId, organizationId, kind: 'EVIDENCE_COLLECTION' as const };
      await db.lifeGraphNode.createMany({ data: { ...graph, label: input.title }, skipDuplicates: true });
      if (!await db.lifeGraphNode.findFirst({ where: { ...graph, label: input.title }, select: { id: true } })) {
        throw new EvidenceError('Evidence pack identity is unavailable.', 409);
      }
      await db.lifeEvidencePack.createMany({ data: { ...scope, kind: input.kind, draft: starterDraft(input.kind) }, skipDuplicates: true });
      const current = await requirePack(db, organizationId, input.collectionId);
      if (current.kind !== input.kind) throw new EvidenceError('This evidence pack already exists.', 409);
      return { collectionId: input.collectionId, revision: current.revision };
    }
    const pack = await requirePack(db, organizationId, input.collectionId);
    if (pack.revision !== input.revision) throw new EvidenceError('The evidence pack changed. Refresh and try again.', 409);
    if (input.operation === 'details') {
      const { overview, notes, draft, timeline, reviewed } = input;
      await db.lifeEvidencePack.update({ where, data: { overview, notes, draft, timeline, reviewed, revision: { increment: 1 } } });
    } else if (input.operation === 'incident-date') {
      if (dayOf(pack.incidentDate) === input.date) return { collectionId: input.collectionId, revision: pack.revision };
      await db.lifeEvidencePack.update({ where, data: { incidentDate: input.date ? new Date(input.date) : null, revision: { increment: 1 } } });
      await reviewDateChange(db, scope, input.date);
    } else {
      const documentKey = { ...scope, documentId: input.documentId };
      const selectionWhere = { organizationId_collectionId_documentId: documentKey };
      if (input.operation === 'remove') {
        await db.lifeEvidenceDocument.deleteMany({ where: documentKey });
      } else {
        const document = await db.document.findFirst({ where: { ...active, organizationId, id: input.documentId }, ...selectedDocument });
        if (!document) throw new EvidenceError('Document not found in this workspace.', 404);
        if (!await db.lifeEvidenceDocument.findUnique({ where: selectionWhere, select: { documentId: true } }) &&
          await db.lifeEvidenceDocument.count({ where: scope }) >= maxSelections) {
          throw new EvidenceError(`Select up to ${maxSelections} evidence files.`, 422);
        }
        const mode = input.operation === 'original' ? 'ORIGINAL' as const : 'TEXT_COPY' as const;
        if (sourceCapturePending(document)) throw new EvidenceError(reviewMessages['source-pending'], 409);
        const reviewedSource = await makeSourceReview(db, organizationId, document, mode, input.purpose, dayOf(pack.incidentDate),
          input.incidentConfirmed === true);
        const reason = input.purpose === 'POLICY' ? incidentReason(reviewedSource.term, reviewedSource.incident, reviewedSource.manuallyConfirmed) : null;
        if (reason) throw new EvidenceError(reviewMessages[reason], 422);
        const review = { purpose: input.purpose, mode, reviewedSource, staleReason: null };
        if (input.operation === 'text-copy') {
          const text = await requireSourceText(db, organizationId, input.documentId);
          const copy = redactionPreview(text, input.terms);
          if (copy.token !== input.token) throw new EvidenceError('The text or redactions changed. Preview the copy again.', 409);
          const value = { ...review, sourceHash: copy.sourceHash, ranges: copy.ranges };
          await db.lifeEvidenceDocument.upsert({ where: selectionWhere, create: { ...documentKey, ...value }, update: value });
        } else {
          if (!original || document.filePath !== original.document.filePath || document.size !== original.document.size ||
            document.updatedAt.getTime() !== original.document.updatedAt.getTime()) {
            throw new EvidenceError('The original changed during review. Review the current file and select it again.', 409);
          }
          const value = { ...review, sourceHash: original.hash, ranges: [] };
          await db.lifeEvidenceDocument.upsert({ where: selectionWhere, create: { ...documentKey, ...value }, update: value });
        }
      }
      await db.lifeEvidencePack.update({ where, data: { revision: { increment: 1 } } });
    }
    return { collectionId: input.collectionId, revision: pack.revision + 1 };
  });
}
