import { z } from 'zod';

export const claimKinds = ['WARRANTY', 'INSURANCE', 'DISPUTE', 'RENTAL', 'CUSTOM'] as const;
export const claimLabels = {
  WARRANTY: 'Warranty claim', INSURANCE: 'Insurance claim', DISPUTE: 'Purchase or refund dispute',
  RENTAL: 'Rental documentation', CUSTOM: 'Custom evidence collection',
} as const;

export const purposes = ['PURCHASE', 'WARRANTY', 'POLICY', 'PHOTO', 'CORRESPONDENCE', 'PAYMENT', 'AGREEMENT', 'OTHER'] as const;
export const purposeLabels = {
  PURCHASE: 'Receipt or invoice', WARRANTY: 'Warranty terms', POLICY: 'Policy', PHOTO: 'Photograph',
  CORRESPONDENCE: 'Correspondence', PAYMENT: 'Payment record', AGREEMENT: 'Agreement', OTHER: 'Other evidence',
} as const;
export type Purpose = typeof purposes[number];
export type ClaimKind = typeof claimKinds[number];

const expected: Record<ClaimKind, Purpose[]> = {
  WARRANTY: ['PURCHASE', 'WARRANTY', 'PHOTO'], INSURANCE: ['POLICY', 'PHOTO', 'CORRESPONDENCE'],
  DISPUTE: ['PURCHASE', 'PAYMENT', 'CORRESPONDENCE'], RENTAL: ['AGREEMENT', 'PHOTO', 'PAYMENT'], CUSTOM: ['OTHER'],
};

export function evidenceChecklist(kind: ClaimKind, selected: string[]) {
  return expected[kind].map(purpose => ({ purpose, ready: selected.includes(purpose) }));
}

export function starterDraft(kind: ClaimKind) {
  const requests = {
    WARRANTY: 'Please let me know how to request a warranty review.',
    INSURANCE: 'Please let me know how to start a claim review.',
    DISPUTE: 'Please review the transaction described below and tell me what resolution is available.',
    RENTAL: 'Please review the rental records described below.',
    CUSTOM: 'Please review the evidence described below.',
  };
  return `Hello,\n\n${requests[kind]}\n\n[Add the relevant dates, facts, and requested next step.]\n\nThank you`;
}

export const claimId = z.string().uuid();
export const evidenceId = z.string().min(1).max(200);
export const maxSelections = 16;
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => {
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
});
export const timelineSchema = z.array(z.object({ date, description: z.string().trim().min(1).max(300) }).strict()).max(20);
export type Timeline = z.infer<typeof timelineSchema>;
const revision = z.number().int().min(0).max(2147483646);
const version = z.object({ collectionId: claimId, revision });
const selection = version.extend({ documentId: evidenceId, purpose: z.enum(purposes), incidentConfirmed: z.boolean().optional() });
const terms = z.array(z.string().trim().min(1).max(240)).max(20);
export const previewToken = z.string().regex(/^[a-f0-9]{64}$/);

export const evidenceChange = z.discriminatedUnion('operation', [
  z.object({ operation: z.literal('create'), collectionId: claimId, kind: z.enum(claimKinds), title: z.string().trim().min(1).max(160) }).strict(),
  version.extend({ operation: z.literal('details'), overview: z.string().trim().max(4000), notes: z.string().trim().max(6000),
    draft: z.string().trim().max(6000), timeline: timelineSchema, reviewed: z.boolean() }).strict(),
  version.extend({ operation: z.literal('incident-date'), date: date.nullable() }).strict(),
  selection.extend({ operation: z.literal('original') }).strict(),
  selection.extend({ operation: z.literal('text-copy'), terms, token: previewToken }).strict(),
  version.extend({ operation: z.literal('remove'), documentId: evidenceId }).strict(),
  z.object({ operation: z.literal('preview'), collectionId: claimId, documentId: evidenceId, terms }).strict(),
  version.extend({ operation: z.literal('export'), documentIds: z.array(evidenceId).min(1).max(maxSelections)
    .refine(ids => new Set(ids).size === ids.length), includeNarrative: z.boolean(), originalsReviewed: z.boolean() }).strict(),
]);
export type EvidenceChange = z.infer<typeof evidenceChange>;
