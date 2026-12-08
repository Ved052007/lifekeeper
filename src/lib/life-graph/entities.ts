import type { Prisma } from '@prisma/client';
import type { GraphItem, GraphKey, GraphKind, GraphSuggestion } from './contracts';

type Db = Prisma.TransactionClient;
const documentSelect = { id: true, name: true, documentType: true } as const;
type DocumentRow = Prisma.DocumentGetPayload<{ select: typeof documentSelect }>;

function documentItem(row: DocumentRow): GraphItem {
  return { kind: 'DOCUMENT', id: row.id, label: row.name, policy: row.documentType === 'INSURANCE' };
}

function billItem(row: { id: string; provider: string; dueDate: Date }): GraphItem {
  return { kind: 'EXPENSE', id: row.id, label: `${row.provider} · ${row.dueDate.toISOString().slice(0, 10)}` };
}

export const nodeSelect = {
  id: true, kind: true, label: true,
  document: { select: documentSelect },
  asset: { select: { id: true, name: true } },
  bill: { select: { id: true, provider: true, dueDate: true } },
  subscription: { select: { id: true, name: true } },
  reminder: { select: { id: true, title: true } },
} as const satisfies Prisma.LifeGraphNodeSelect;
type NodeRow = Prisma.LifeGraphNodeGetPayload<{ select: typeof nodeSelect }>;

export function nodeItem(node: NodeRow): GraphItem {
  if (node.document) return documentItem(node.document);
  if (node.asset) return { kind: 'ASSET', id: node.asset.id, label: node.asset.name };
  if (node.bill) return billItem(node.bill);
  if (node.subscription) return { kind: 'SUBSCRIPTION', id: node.subscription.id, label: node.subscription.name };
  if (node.reminder) return { kind: 'REMINDER', id: node.reminder.id, label: node.reminder.title };
  return { kind: node.kind, id: node.id, label: node.label! };
}

export const visibleNode: Prisma.LifeGraphNodeWhereInput = {
  OR: [{ kind: { not: 'DOCUMENT' } }, { document: { is: { deletedAt: null } } }],
};

const nativeKeys = {
  DOCUMENT: 'documentId', ASSET: 'assetId', EXPENSE: 'billId', SUBSCRIPTION: 'subscriptionId', REMINDER: 'reminderId',
} as const;

function nativeField(kind: GraphKind) {
  switch (kind) {
    case 'PERSON':
    case 'EVENT':
    case 'EVIDENCE_COLLECTION': return null;
    default: return nativeKeys[kind];
  }
}

export function nodeFor(organizationId: string, key: GraphKey): Prisma.LifeGraphNodeWhereInput {
  const field = nativeField(key.kind);
  return { organizationId, kind: key.kind, [field ?? 'id']: key.id };
}

export async function ensureNode(db: Db, organizationId: string, item: GraphItem) {
  const field = nativeField(item.kind);
  if (!field) return item.id;
  await db.lifeGraphNode.createMany({ data: { organizationId, kind: item.kind, [field]: item.id }, skipDuplicates: true });
  const node = await db.lifeGraphNode.findFirstOrThrow({ where: nodeFor(organizationId, item), select: { id: true } });
  return node.id;
}

// The same queries serve exact reads and the bounded picker, so both apply the same workspace filters.
export async function findGraphItems(db: Db, organizationId: string, kind: GraphKind, filter: { id: string } | { search: string }) {
  const where = 'id' in filter ? { organizationId, id: filter.id } : { organizationId };
  const search = 'search' in filter && filter.search ? { contains: filter.search.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' as const } : undefined;
  const take = 'id' in filter ? 1 : 20;
  switch (kind) {
    case 'DOCUMENT': {
      const rows = await db.document.findMany({ where: { ...where, deletedAt: null, name: search }, select: documentSelect, orderBy: [{ name: 'asc' }, { id: 'asc' }], take });
      return rows.map(documentItem);
    }
    case 'ASSET': {
      const rows = await db.lifeAsset.findMany({ where: { ...where, name: search }, select: { id: true, name: true }, orderBy: [{ name: 'asc' }, { id: 'asc' }], take });
      return rows.map(row => ({ kind, id: row.id, label: row.name }));
    }
    case 'EXPENSE': {
      const rows = await db.personalBill.findMany({ where: { ...where, provider: search }, select: { id: true, provider: true, dueDate: true }, orderBy: [{ dueDate: 'desc' }, { id: 'asc' }], take });
      return rows.map(billItem);
    }
    case 'SUBSCRIPTION': {
      const rows = await db.personalSubscription.findMany({ where: { ...where, name: search }, select: { id: true, name: true }, orderBy: [{ name: 'asc' }, { id: 'asc' }], take });
      return rows.map(row => ({ kind, id: row.id, label: row.name }));
    }
    case 'REMINDER': {
      const rows = await db.lifeReminder.findMany({ where: { ...where, title: search }, select: { id: true, title: true }, orderBy: [{ dueDate: 'asc' }, { id: 'asc' }], take });
      return rows.map(row => ({ kind, id: row.id, label: row.title }));
    }
    default: {
      const rows = await db.lifeGraphNode.findMany({ where: { ...where, kind, label: search }, select: { id: true, label: true }, orderBy: [{ label: 'asc' }, { id: 'asc' }], take });
      return rows.map(row => ({ kind, id: row.id, label: row.label! }));
    }
  }
}

export async function assetSuggestions(db: Db, organizationId: string, assetId: string): Promise<GraphSuggestion[]> {
  const asset = await db.lifeAsset.findFirst({ where: { id: assetId, organizationId }, select: { receiptDocumentId: true, identifier: true } });
  if (!asset) return [];
  const identifier = asset.identifier?.trim();
  const canMatch = identifier && /^[a-z\d-]{6,48}$/i.test(identifier) && /[a-z]/i.test(identifier) && /\d/.test(identifier);
  const receiptId = asset.receiptDocumentId;
  const [documents, mentions, reminders] = await Promise.all([
    db.document.findMany({
      where: { organizationId, deletedAt: null, workflowStatus: { notIn: ['ARCHIVED', 'REJECTED'] }, OR: [{ assetId }, ...(receiptId ? [{ id: receiptId }] : [])] },
      select: documentSelect, orderBy: [{ createdAt: 'desc' }, { id: 'asc' }], take: 12,
    }),
    canMatch ? db.$queryRaw<DocumentRow[]>`
      SELECT id, name, "documentType" FROM (
        SELECT id, name, "documentType", "createdAt", "extractedText" FROM documents
        WHERE "organizationId" = ${organizationId} AND "deletedAt" IS NULL AND "extractedText" IS NOT NULL
          AND "workflowStatus" NOT IN ('ARCHIVED', 'REJECTED')
        ORDER BY "createdAt" DESC, id LIMIT 150
      ) AS recent
      WHERE "extractedText" ~* ${`(^|[^[:alnum:]-])${identifier}([^[:alnum:]-]|$)`}
      ORDER BY "createdAt" DESC, id LIMIT 8` : [],
    db.lifeReminder.findMany({ where: { organizationId, assetId }, select: { id: true, title: true }, orderBy: { dueDate: 'asc' }, take: 8 }),
  ]);
  const attachedIds = new Set(documents.map(doc => doc.id));
  return [
    ...documents.map((doc): GraphSuggestion => ({
      item: documentItem(doc),
      type: doc.id === receiptId ? 'PURCHASE_DOCUMENT' : doc.documentType === 'INSURANCE' ? 'INSURANCE_POLICY' : 'RELATED',
      reason: doc.id === receiptId ? 'This file is the asset’s saved receipt.' : 'This file is attached to the asset in the vault.',
    })),
    ...mentions.filter(doc => !attachedIds.has(doc.id)).map((doc): GraphSuggestion => ({
      item: documentItem(doc), type: doc.documentType === 'INSURANCE' ? 'INSURANCE_POLICY' : 'RELATED',
      reason: 'The asset identifier appears in the extracted document text.',
    })),
    ...reminders.map((row): GraphSuggestion => ({
      item: { kind: 'REMINDER', id: row.id, label: row.title }, type: 'RELATED',
      reason: 'This reminder already references the asset.',
    })),
  ];
}
