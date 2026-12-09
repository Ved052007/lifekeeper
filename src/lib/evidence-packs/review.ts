import type { Prisma, WorkflowStatus } from '@prisma/client';
import { z } from 'zod';
import { makeEvidenceSpan, textDigest, type EvidenceSource } from '@/lib/ai/vault-evidence';
import { loadCurrentEvidence } from '@/lib/documents/vault-evidence-source';
import { policyTerms } from '@/lib/documents/policy-terms';
import { jsonObject, processingSnapshot } from '@/lib/documents/processing-state';
import { readRecordedText } from '@/lib/documents/recorded-text';
import { textHash } from './redaction';

export const sourceReviewFields = {
  extractedText: true, content: true, processing: true, deletedAt: true, workflowStatus: true,
} as const;

type Document = {
  id: string; name: string; filePath: string; extractedText: string | null; content: unknown; processing: unknown;
  deletedAt: Date | null; workflowStatus: WorkflowStatus;
};
type Selection = {
  document: Document; mode: 'ORIGINAL' | 'TEXT_COPY'; purpose: string; sourceHash: string | null;
  reviewedSource: unknown; staleReason: string | null;
};

const spanSchema = z.object({ id: z.string(), start: z.number(), end: z.number(), page: z.number().nullable() });
const termSchema = z.object({ start: z.string(), end: z.string(), startSpan: spanSchema.nullable(), endSpan: spanSchema.nullable() });
const reviewSchema = z.object({
  version: z.literal(1), generation: z.string().nullable(), textHash: z.string().nullable(),
  originalPathHash: z.string().nullable(), incident: z.string().nullable(), manuallyConfirmed: z.boolean(), term: termSchema.nullable(),
});
type Review = z.infer<typeof reviewSchema>;

export const reviewMessages = {
  unavailable: 'The selected source is archived, rejected or unavailable.',
  'review-original': 'Review and reselect the original to verify its bytes before exporting.',
  'source-changed': 'The selected source changed. Review this selection again.',
  'source-pending': 'A new source capture is pending. Review this selection when it is ready.',
  'original-changed': 'The original bytes changed. Review the source again before exporting.',
  'original-unavailable': 'The original is missing or could not be verified in storage.',
  'incident-review': 'Review this policy for the saved incident date.',
  'outside-term': 'The incident is outside the recorded policy term. Select a policy for that date.',
} as const;
export type ReviewReason = keyof typeof reviewMessages;

export const dayOf = (date: Date | null | undefined) => date?.toISOString().slice(0, 10) ?? null;
const available = (document: Document) => !document.deletedAt && !['ARCHIVED', 'REJECTED'].includes(document.workflowStatus);
const generationOf = (document: Document) => {
  const generation = jsonObject(jsonObject(document.content).capture).generation;
  return typeof generation === 'string' ? generation : null;
};

export function sourceCapturePending(document: Document) {
  const processing = processingSnapshot(document.processing);
  return processing.capture === true && ['QUEUED', 'PROCESSING'].includes(processing.currentStatus) &&
    processing.runId !== generationOf(document);
}

function exactSpan(source: EvidenceSource, quote: string) {
  const start = source.text.indexOf(quote);
  if (start < 0 || source.text.indexOf(quote, start + 1) !== -1) return null;
  const { id, end, page } = makeEvidenceSpan(source, start, start + quote.length);
  return { id, start, end, page };
}

export function termFromSource(source: EvidenceSource | undefined) {
  if (!source) return null;
  const { effective, expiry } = policyTerms(source.text);
  if (!effective || !expiry || effective.value >= expiry.value) return null;
  return { start: effective.value, end: expiry.value, startSpan: exactSpan(source, effective.excerpt), endSpan: exactSpan(source, expiry.excerpt) };
}

export function incidentReason(term: Review['term'], incident: string | null, confirmed: boolean): ReviewReason | null {
  if (!incident) return null;
  if (!term) return confirmed ? null : 'incident-review';
  return incident >= term.start && incident < term.end ? null : 'outside-term';
}

function reviewedIncident(review: Review | null, incident: string | null) {
  return incidentReason(review?.term ?? null, incident, Boolean(review && review.incident === incident && review.manuallyConfirmed));
}

function sourceMatches(review: Review, document: Document, mode: Selection['mode']) {
  return review.generation === generationOf(document) &&
    review.textHash === (document.extractedText ? textHash(document.extractedText) : null) &&
    (mode !== 'ORIGINAL' || review.originalPathHash === textDigest(document.filePath));
}

export async function makeSourceReview(
  db: Prisma.TransactionClient, organizationId: string, document: Document, mode: Selection['mode'],
  purpose: string, incident: string | null, confirmed: boolean,
) {
  const [source] = purpose === 'POLICY' ? await loadCurrentEvidence(organizationId, [document], db) : [];
  return {
    version: 1 as const, generation: generationOf(document),
    textHash: document.extractedText ? textHash(document.extractedText) : null,
    originalPathHash: mode === 'ORIGINAL' ? textDigest(document.filePath) : null,
    incident: purpose === 'POLICY' ? incident : null,
    manuallyConfirmed: purpose === 'POLICY' && Boolean(incident && confirmed),
    applicability: purpose !== 'POLICY' || !incident ? 'not-requested' : 'applicable',
    term: termFromSource(source),
  };
}

export async function inspectSelections(
  db: Prisma.TransactionClient, organizationId: string, selected: Selection[], incident: string | null,
) {
  const textIds = selected.filter(row => row.mode === 'TEXT_COPY' && available(row.document)).map(row => row.document.id);
  const { documents } = await readRecordedText(organizationId, textIds, textIds.length, db);
  const copies = new Map(documents.map(row => [row.id, textHash(row.text)]));
  return selected.map(row => {
    const document = row.document;
    const parsed = reviewSchema.safeParse(row.reviewedSource);
    const review = parsed.success ? parsed.data : null;
    const reason: ReviewReason | null = !available(document) ? 'unavailable'
      : row.mode === 'ORIGINAL' && !row.sourceHash ? 'review-original'
      : row.staleReason === 'original-changed' || row.staleReason === 'original-unavailable' ? row.staleReason
      : sourceCapturePending(document) ? 'source-pending'
      : row.staleReason === 'source-changed' || (review && !sourceMatches(review, document, row.mode)) ||
        (row.mode === 'TEXT_COPY' && copies.get(document.id) !== row.sourceHash) ? 'source-changed'
      : row.purpose === 'POLICY' ? reviewedIncident(review, incident) : null;
    return { id: document.id, reason, message: reason ? reviewMessages[reason] : null, term: review?.term ?? null };
  });
}

export async function reviewDateChange(db: Prisma.TransactionClient, scope: { organizationId: string; collectionId: string }, incident: string | null) {
  const where = { ...scope, purpose: 'POLICY', OR: [{ staleReason: null }, { staleReason: { in: ['outside-term', 'incident-review'] } }] };
  const policies = await db.lifeEvidenceDocument.findMany({
    where, select: { documentId: true, reviewedSource: true, staleReason: true },
  });
  for (const item of policies) {
    const parsed = reviewSchema.safeParse(item.reviewedSource);
    const staleReason = reviewedIncident(parsed.success ? parsed.data : null, incident);
    if (staleReason !== item.staleReason) {
      await db.lifeEvidenceDocument.updateMany({ where: { ...where, documentId: item.documentId }, data: { staleReason } });
    }
  }
}

export async function markCaptureChange(db: Prisma.TransactionClient, organizationId: string, documentId: string) {
  await db.lifeEvidenceDocument.updateMany({ where: { organizationId, documentId,
    OR: [{ staleReason: null }, { staleReason: { in: ['outside-term', 'incident-review'] } }] },
    data: { staleReason: 'source-changed' } });
}
