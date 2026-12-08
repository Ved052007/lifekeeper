import { createHash } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { processingTransaction } from '@/lib/documents/processing-state';
import { readRecordedText } from '@/lib/documents/recorded-text';
import { nodeItem, nodeSelect } from '@/lib/life-graph/entities';
import type { PlanChange, ReadinessPlan } from './contracts';
import { calculateReadiness, type ReadinessSource } from './calculate';

const sourceLimit = 100;
const eventLimit = 60;
const day = (date: Date) => date.toISOString().slice(0, 10);
const activeDocument = { deletedAt: null, workflowStatus: { notIn: ['ARCHIVED', 'REJECTED'] } } satisfies Prisma.DocumentWhereInput;
const visibleNode = { OR: [{ kind: { not: 'DOCUMENT' } }, { document: { is: activeDocument } }] } satisfies Prisma.LifeGraphNodeWhereInput;
const nodeSources = {
  ...nodeSelect,
  document: { select: { ...nodeSelect.document.select, updatedAt: true } },
  bill: { select: { ...nodeSelect.bill.select, paymentStatus: true, amount: true, currency: true } },
  reminder: { select: { ...nodeSelect.reminder.select, dueDate: true, status: true } },
  subscription: { select: { ...nodeSelect.subscription.select, nextPaymentDate: true, status: true } },
} as const satisfies Prisma.LifeGraphNodeSelect;

export class ReadinessError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

const eventWhere = (organizationId: string, id: string) => ({ organizationId, id, kind: 'EVENT' as const });
const parentEdges = (organizationId: string, eventId: string) =>
  ({ organizationId, removedAt: null, OR: [{ fromId: eventId }, { toId: eventId }] });

async function readEdges(db: Prisma.TransactionClient, organizationId: string, eventId: string) {
  const rows = await db.lifeGraphEdge.findMany({
    where: { ...parentEdges(organizationId, eventId), from: visibleNode, to: visibleNode },
    select: { id: true, fromId: true, from: { select: nodeSources }, to: { select: nodeSources } },
    orderBy: { id: 'asc' }, take: sourceLimit + 1,
  });
  const linked = rows.slice(0, sourceLimit).map(edge => ({ edgeId: edge.id, node: edge.fromId === eventId ? edge.to : edge.from }));
  const documents = linked.flatMap(({ node }) => node.document ? [node.document] : []);
  const fingerprint = documents.length ? createHash('sha256').update(JSON.stringify(
    documents.map(document => [document.id, document.updatedAt.toISOString()].join(':')).sort(),
  )).digest('hex') : null;
  return { linked, documents, fingerprint, limited: rows.length > sourceLimit };
}

export async function listReadinessEvents(organizationId: string) {
  const events = await prisma.lifeGraphNode.findMany({
    where: { organizationId, kind: 'EVENT' },
    select: { id: true, label: true, readiness: { select: { kind: true, targetDate: true } } },
    orderBy: [{ label: 'asc' }, { id: 'asc' }],
    take: eventLimit + 1,
  });
  return {
    events: events.slice(0, eventLimit).map(({ id, label, readiness }) => ({
      id, label: label ?? 'Event', kind: readiness?.kind ?? null, targetDate: readiness ? day(readiness.targetDate) : null,
    })),
    limited: events.length > eventLimit,
  };
}

export async function readReadiness(organizationId: string, eventId: string, draftDate?: string) {
  const item = await prisma.lifeGraphNode.findFirst({
    where: eventWhere(organizationId, eventId), select: { id: true, label: true, readiness: true },
  });
  if (!item) throw new ReadinessError('Event not found in this workspace.', 404);
  const event = { id: item.id, label: item.label ?? 'Event' };
  if (!item.readiness) return { event, plan: null, report: null };
  const { kind, targetDate, details, completed, revision, reviewFingerprint } = item.readiness;
  const plan: ReadinessPlan = { kind, details, completed, revision, targetDate: day(targetDate) };
  const selectedDate = draftDate ?? plan.targetDate;

  const edges = await readEdges(prisma, organizationId, eventId);
  const text = await readRecordedText(organizationId, edges.documents.map(document => document.id), sourceLimit);
  const documentText = new Map(text.documents.map(row => [row.id, row.text]));
  const sources = edges.linked.map(({ edgeId, node }): ReadinessSource & { edgeId: string } => ({
    edgeId, record: nodeItem(node), documentText: node.document ? documentText.get(node.document.id) ?? '' : undefined,
    reminder: node.reminder ? { dueDate: day(node.reminder.dueDate), status: node.reminder.status } : undefined,
    subscription: node.subscription?.nextPaymentDate ? { paymentDate: day(node.subscription.nextPaymentDate), status: node.subscription.status } : undefined,
    expense: node.bill ? { dueDate: day(node.bill.dueDate), status: node.bill.paymentStatus, amount: node.bill.amount, currency: node.bill.currency } : undefined,
  }));
  const reviewChanged = completed.includes('review') && reviewFingerprint !== edges.fingerprint;
  const checked = reviewChanged ? [] : selectedDate === plan.targetDate ? completed : completed.filter(key => key !== 'arrangements');
  return {
    event, plan,
    report: {
      ...calculateReadiness({ ...plan, completed: checked }, selectedDate, sources),
      targetDate: selectedDate,
      limited: edges.limited || text.limited,
      reviewChanged,
      fingerprint: edges.fingerprint,
      links: sources.map(({ record, edgeId }) => ({ record, edgeId })),
    },
  };
}

export async function saveReadiness(organizationId: string, input: PlanChange) {
  const key = { organizationId, eventId: input.eventId };
  const where = { organizationId_eventId: key };
  return processingTransaction(prisma, async (tx: Prisma.TransactionClient) => {
    if (input.operation === 'create') {
      await tx.lifeGraphNode.createMany({
        data: [{ organizationId, id: input.eventId, kind: 'EVENT', label: input.label }],
        skipDuplicates: true,
      });
      const event = await tx.lifeGraphNode.findFirst({ where: eventWhere(organizationId, input.eventId), select: { label: true } });
      if (!event) throw new ReadinessError('Event not found in this workspace.', 404);
      if (event.label !== input.label) throw new ReadinessError('The event name changed. Refresh and try again.', 409);
      const targetDate = new Date(input.targetDate);
      await tx.lifeReadinessPlan.createMany({ data: [{ ...key, kind: input.kind, details: input.details, targetDate }], skipDuplicates: true });
      const plan = await tx.lifeReadinessPlan.findUniqueOrThrow({ where });
      if (plan.kind !== input.kind || day(plan.targetDate) !== input.targetDate || plan.details !== input.details) {
        throw new ReadinessError('This event already has a plan. Open it to make changes.', 409);
      }
      return { eventId: input.eventId, revision: plan.revision };
    }

    const plan = await tx.lifeReadinessPlan.findUnique({ where });
    if (!plan) throw new ReadinessError('Set up this event before editing its plan.', 404);
    if (plan.revision !== input.revision) throw new ReadinessError('The plan changed. Refresh and try again.', 409);

    let data: Prisma.LifeReadinessPlanUpdateManyMutationInput;
    if (input.operation === 'date') {
      if (day(plan.targetDate) === input.targetDate) return { eventId: input.eventId, revision: plan.revision };
      data = { targetDate: new Date(input.targetDate), completed: plan.completed.filter(key => key !== 'arrangements') };
    } else if (input.operation === 'details') {
      await tx.lifeGraphNode.update({ where: { id: input.eventId, organizationId, kind: 'EVENT' }, data: { label: input.label } });
      data = { kind: input.kind, details: input.details,
        ...(plan.kind === input.kind ? {} : { completed: [], reviewFingerprint: null }) };
    } else {
      if (input.checked) {
        const { fingerprint } = await readEdges(tx, organizationId, input.eventId);
        if (!fingerprint || (input.task === 'arrangements' &&
          (!plan.completed.includes('review') || plan.reviewFingerprint !== fingerprint))) {
          throw new ReadinessError('Complete the preceding preparation step first.', 409);
        }
        if (input.fingerprint !== fingerprint) throw new ReadinessError('Linked documents changed. Refresh and review them again.', 409);
        const next = fingerprint === plan.reviewFingerprint ? plan.completed : [];
        data = { completed: [...new Set([...next, input.task])], reviewFingerprint: fingerprint };
      } else {
        data = { completed: plan.completed.filter(task => task !== input.task && !(input.task === 'review' && task === 'arrangements')),
          ...(input.task === 'review' ? { reviewFingerprint: null } : {}) };
      }
    }
    const updated = await tx.lifeReadinessPlan.updateMany({ where: { ...key, revision: input.revision },
      data: { ...data, revision: { increment: 1 } } });
    if (!updated.count) throw new ReadinessError('The plan changed. Refresh and try again.', 409);
    return { eventId: input.eventId, revision: input.revision + 1 };
  });
}
