import { z } from 'zod';

export const graphKinds = ['DOCUMENT', 'ASSET', 'EXPENSE', 'SUBSCRIPTION', 'REMINDER', 'PERSON', 'EVENT', 'EVIDENCE_COLLECTION'] as const;
export const referenceKinds = ['PERSON', 'EVENT', 'EVIDENCE_COLLECTION'] as const;
export const graphLabels = {
  DOCUMENT: 'Document', ASSET: 'Asset', EXPENSE: 'Expense or bill', SUBSCRIPTION: 'Subscription',
  REMINDER: 'Reminder', PERSON: 'Person', EVENT: 'Event', EVIDENCE_COLLECTION: 'Evidence collection',
} as const;

export const relationTypes = ['PURCHASE_DOCUMENT', 'INSURANCE_POLICY', 'SERVICE_HISTORY', 'EXPENSE_FOR',
  'RENEWAL_REMINDER', 'ASSOCIATED_PERSON', 'EVENT_RECORD', 'SUPPORTING_EVIDENCE', 'RELATED'] as const;
export const relationLabels = {
  PURCHASE_DOCUMENT: 'Purchase document', INSURANCE_POLICY: 'Insurance policy', SERVICE_HISTORY: 'Service history',
  EXPENSE_FOR: 'Expense for', RENEWAL_REMINDER: 'Renewal reminder', ASSOCIATED_PERSON: 'Associated person',
  EVENT_RECORD: 'Event record', SUPPORTING_EVIDENCE: 'Supporting evidence', RELATED: 'Related record',
} as const;

const id = z.string().min(1).max(200);
export const graphKind = z.enum(graphKinds);
export const graphKey = z.object({ kind: graphKind, id });
export const graphLookup = z.object({ kind: graphKind, search: z.string().trim().max(100).default('') });
export const graphList = graphKey.extend({ after: id.optional() });
export const graphChange = z.discriminatedUnion('action', [
  z.object({ action: z.literal('connect'), source: graphKey, target: graphKey, type: z.enum(relationTypes) }),
  z.object({ action: z.literal('create-reference'), source: graphKey, referenceId: z.string().uuid(), kind: z.enum(referenceKinds), label: z.string().trim().min(1).max(160), type: z.enum(relationTypes) }),
  z.object({ action: z.literal('change-type'), source: graphKey, edgeId: id, type: z.enum(relationTypes) }),
  z.object({ action: z.literal('remove'), source: graphKey, edgeId: id }),
]);

export type GraphKey = z.infer<typeof graphKey>;
export type GraphKind = GraphKey['kind'];
export type GraphChange = z.infer<typeof graphChange>;
export type RelationType = typeof relationTypes[number];
export type GraphItem = GraphKey & { label: string; policy?: boolean };
export type GraphSuggestion = { item: GraphItem; type: RelationType; reason: string };

function isPair(a: GraphKind, b: GraphKind, first: GraphKind, second: GraphKind[]) {
  return (a === first && second.includes(b)) || (b === first && second.includes(a));
}

export function relationAllowed(type: RelationType, a: GraphKind, b: GraphKind) {
  switch (type) {
    case 'PURCHASE_DOCUMENT':
    case 'INSURANCE_POLICY':
    case 'SERVICE_HISTORY': return isPair(a, b, 'ASSET', ['DOCUMENT']);
    case 'EXPENSE_FOR': return isPair(a, b, 'EXPENSE', ['ASSET', 'DOCUMENT', 'EVENT', 'SUBSCRIPTION']);
    case 'RENEWAL_REMINDER': return isPair(a, b, 'REMINDER', ['ASSET', 'DOCUMENT', 'SUBSCRIPTION', 'EVENT']);
    case 'ASSOCIATED_PERSON': return a === 'PERSON' || b === 'PERSON';
    case 'EVENT_RECORD': return a === 'EVENT' || b === 'EVENT';
    case 'SUPPORTING_EVIDENCE': return a === 'EVIDENCE_COLLECTION' || b === 'EVIDENCE_COLLECTION';
    case 'RELATED': return true;
  }
}

export function graphHref({ kind, id }: GraphKey) {
  return `/records/connections?${new URLSearchParams({ kind, id })}` as const;
}

export function recordHref({ kind, id }: GraphKey) {
  const encoded = encodeURIComponent(id);
  switch (kind) {
    case 'DOCUMENT': return `/documents/${encoded}` as const;
    case 'ASSET': return `/records?tab=assets&record=${encoded}` as const;
    case 'EXPENSE': return `/records?tab=bills&record=${encoded}` as const;
    case 'SUBSCRIPTION': return `/records?tab=subscriptions&record=${encoded}` as const;
    case 'REMINDER': return `/reminders?record=${encoded}` as const;
    default: return null;
  }
}
