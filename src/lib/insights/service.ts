import { prisma } from '@/lib/db';
import { readRecordedText } from '@/lib/documents/recorded-text';
import type { ReviewInput, ReviewStatus } from './contracts';
import { detectInsights, type ScanInput } from './detect';

const day = 86_400_000;
const limit = 400;
const scanDays = 90;
const activeReminder = ['UPCOMING', 'DUE_SOON', 'OVERDUE'] as const;
const dateAt = (now: Date, offset: number) => new Date(now.getTime() + offset * day);

export class InsightError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

async function scan(organizationId: string, now: Date) {
  const docScope = { organizationId, deletedAt: null };
  const [bills, warranties, subscriptions, reminders, links] = await Promise.all([
    prisma.personalBill.findMany({
      where: { organizationId, paymentStatus: { not: 'CANCELLED' }, OR: [
        { dueDate: { gte: dateAt(now, -730), lte: dateAt(now, scanDays) } },
        { paymentStatus: 'PAID', paidAt: { gte: dateAt(now, -61), lte: now } },
      ] },
      select: { id: true, userId: true, provider: true, amount: true, currency: true, dueDate: true, billingFrequency: true, paidAt: true, paymentStatus: true },
      take: limit + 1, orderBy: [{ dueDate: 'desc' }, { id: 'asc' }],
    }),
    prisma.personalWarranty.findMany({
      where: { organizationId, OR: [{ expirationDate: null }, { expirationDate: { gte: dateAt(now, -1) } }] },
      select: { id: true, product: true, expirationDate: true, receiptDocument: { select: { organizationId: true, deletedAt: true } } },
      take: limit + 1, orderBy: [{ expirationDate: { sort: 'asc', nulls: 'last' } }, { id: 'asc' }],
    }),
    prisma.personalSubscription.findMany({
      where: { organizationId, status: { in: ['ACTIVE', 'TRIAL'] }, documents: { some: docScope } },
      select: { id: true, name: true, documents: { where: docScope, select: { id: true }, take: 16, orderBy: [{ uploadDate: 'desc' }, { id: 'asc' }] } },
      take: limit + 1, orderBy: [{ nextPaymentDate: { sort: 'asc', nulls: 'last' } }, { id: 'asc' }],
    }),
    prisma.lifeReminder.findMany({
      where: { organizationId, status: { in: [...activeReminder] }, dueDate: { gte: dateAt(now, -scanDays), lte: dateAt(now, scanDays + 1) } },
      select: { id: true, title: true, dueDate: true, documentId: true, assetId: true, subscriptionId: true, billId: true,
        warrantyId: true, extractedMetadata: true },
      take: limit + 1, orderBy: [{ dueDate: 'asc' }, { id: 'asc' }],
    }),
    prisma.lifeGraphEdge.findMany({
      where: { organizationId, removedAt: null, type: { in: ['EVENT_RECORD', 'INSURANCE_POLICY'] } },
      select: {
        type: true,
        from: { select: { id: true, kind: true, label: true, documentId: true, reminderId: true, assetId: true } },
        to: { select: { id: true, kind: true, label: true, documentId: true, reminderId: true, assetId: true } },
      },
      take: limit + 1, orderBy: { id: 'asc' },
    }),
  ]);
  const events = new Map<string, ScanInput['events'][number]>();
  const policyAssets = new Map<string, Set<string>>();
  for (const { from, to, type } of links.slice(0, limit)) {
    const [event, other] = from.kind === 'EVENT' ? [from, to] : [to, from];
    if (type === 'EVENT_RECORD' && event.kind === 'EVENT' && event.label) {
      const record = events.get(event.id) ?? { id: event.id, label: event.label, reminderIds: [], documentIds: [] };
      if (other.documentId) record.documentIds.push(other.documentId);
      if (other.reminderId) record.reminderIds.push(other.reminderId);
      events.set(event.id, record);
    }
    const [document, asset] = from.kind === 'DOCUMENT' ? [from, to] : [to, from];
    if (type === 'INSURANCE_POLICY' && document.documentId && asset.assetId) {
      const linked = policyAssets.get(document.documentId) ?? new Set<string>();
      linked.add(asset.assetId);
      policyAssets.set(document.documentId, linked);
    }
  }
  const relevantReminders = reminders.slice(0, limit).filter(reminder => {
    const detail = reminder.extractedMetadata;
    const until = detail && typeof detail === 'object' && !Array.isArray(detail) ? detail.snoozedUntil : null;
    return typeof until !== 'string' || !(Date.parse(until) > now.getTime());
  });
  const activeEvents = [...events.values()].filter(event => event.documentIds.length && event.reminderIds.length);
  const docIds = new Set([
    ...subscriptions.slice(0, limit).flatMap(subscription => subscription.documents.map(doc => doc.id)),
    ...activeEvents.flatMap(event => event.documentIds),
    ...relevantReminders.flatMap(reminder => reminder.documentId ? [reminder.documentId] : []),
    ...policyAssets.keys(),
  ]);
  const evidence = await readRecordedText(organizationId, [...docIds], limit);
  const input: ScanInput = {
    bills: bills.slice(0, limit),
    warranties: warranties.slice(0, limit).map(({ receiptDocument, ...warranty }) => ({
      ...warranty, hasReceipt: receiptDocument?.organizationId === organizationId && !receiptDocument.deletedAt,
    })),
    subscriptions: subscriptions.slice(0, limit).map(({ documents, ...subscription }) => ({
      ...subscription, documentIds: documents.map(doc => doc.id),
    })),
    reminders: relevantReminders.map(reminder => ({
      ...reminder,
      subjectId: reminder.billId ?? reminder.warrantyId ?? reminder.subscriptionId ?? reminder.documentId ?? reminder.assetId,
    })),
    documents: evidence.documents.map(doc => ({
      ...doc, assetIds: [...new Set([...(doc.assetId ? [doc.assetId] : []), ...(policyAssets.get(doc.id) ?? [])])],
    })),
    events: activeEvents,
  };
  const limited = evidence.limited || [bills, warranties, subscriptions, reminders, links].some(rows => rows.length > limit) ||
    subscriptions.some(subscription => subscription.documents.length === 16);
  return { findings: detectInsights(input, now), limited };
}

export async function registerInsights(organizationId: string, now = new Date()) {
  const { findings } = await scan(organizationId, now);
  if (!findings.length) return 0;
  const result = await prisma.lifeInsight.createMany({
    data: findings.map(({ id }) => ({ id, organizationId })), skipDuplicates: true,
  });
  return result.count;
}

function statusAt(state: { status: ReviewStatus; snoozedUntil: Date | null }, now: Date): ReviewStatus {
  return state.status === 'SNOOZED' && state.snoozedUntil && state.snoozedUntil <= now ? 'OPEN' : state.status;
}

export async function readInsightStates(organizationId: string, now: Date) {
  const { findings, limited } = await scan(organizationId, now);
  const saved = findings.length ? await prisma.lifeInsight.findMany({
    where: { organizationId, id: { in: findings.map(finding => finding.id) } },
    select: { id: true, status: true, revision: true, snoozedUntil: true },
  }) : [];
  const states = new Map(saved.map(state => [state.id, state]));
  const all = findings.map(finding => {
    const state = states.get(finding.id);
    const status = state ? statusAt(state, now) : 'OPEN';
    return { ...finding, status, revision: state?.revision ?? 0, snoozedUntil: status === 'SNOOZED' ? state?.snoozedUntil?.toISOString() ?? null : null };
  });
  return { all, limited };
}

export async function readInsights(organizationId: string, reviewed: boolean, page: number) {
  const { all, limited } = await readInsightStates(organizationId, new Date());
  const shown = all.filter(finding => reviewed === !['OPEN', 'ACKNOWLEDGED'].includes(finding.status));
  return { items: shown.slice(page * 24, (page + 1) * 24), total: shown.length, limited };
}

export async function setInsightStatus(organizationId: string, input: ReviewInput) {
  const now = new Date();
  const { findings } = await scan(organizationId, now);
  if (!findings.some(finding => finding.id === input.id)) throw new InsightError('This insight is no longer current.', 404);
  const key = { organizationId, id: input.id };
  await prisma.lifeInsight.createMany({ data: [key], skipDuplicates: true });
  const state = await prisma.lifeInsight.findUniqueOrThrow({ where: { organizationId_id: key } });
  if (input.revision + 1 === state.revision && input.status === statusAt(state, now)) return;
  if (input.revision !== state.revision) throw new InsightError('This insight changed. Refresh and try again.', 409);
  if (input.status === statusAt(state, now)) return;
  const updated = await prisma.lifeInsight.updateMany({
    where: { ...key, revision: input.revision },
    data: {
      status: input.status, revision: { increment: 1 },
      snoozedUntil: input.status === 'SNOOZED' ? dateAt(now, 7) : null,
    },
  });
  if (!updated.count) throw new InsightError('This insight changed. Refresh and try again.', 409);
}
