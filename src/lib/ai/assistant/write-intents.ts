import { deadlineLabel } from '@/lib/reminders/calendar';
import { isDeepStrictEqual } from 'node:util';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { deadlineId, inactivePaymentLinks, inactivePaymentDays } from '@/lib/reminders/deadlines';
import { processingTransaction } from '@/lib/documents/processing-state';
import { CreateImportantDateSchema, UpdateAssetSchema, AssistantBillUpdateSchema, UpdateImportantDateSchema,
  UpdateSubscriptionSchema, UpdateWarrantySchema } from '@/lib/records/schemas';
import { createImportantDate, updateAsset, updateBill, updateImportantDate,
  updateSubscription, updateWarranty } from '@/lib/records/service';
import { canWriteRecords } from '@/lib/security/access-policy';
import type { PendingConfirmation, RecordCitation } from './types';

type Actor = { organizationId: string; userId: string; timeZone?: string | null };
type Db = Prisma.TransactionClient;
type ToolName = PendingConfirmation['toolName'];

export class AssistantIntentError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

const operation = z.enum(['create_reminder', 'create_reminders_batch', 'update_record']);
const recordId = z.string().trim().min(1).max(128);
const confirmationId = z.string().uuid();
const reminderArguments = CreateImportantDateSchema.pick({ title: true, category: true, priority: true,
  documentId: true, subscriptionId: true, billId: true, warrantyId: true, assetId: true }).extend({
  deadlineKind: z.enum(['due_date', 'renewal_date', 'expiration_date']).optional(),
  dueDate: z.string().datetime({ offset: true }), notes: z.string().trim().min(1).max(2000).optional(),
}).strict();
const remindersBatchArguments = z.object({
  reminders: z.array(reminderArguments).min(1).max(25),
}).strict();
const reminderUpdates = UpdateImportantDateSchema.omit({ reminderChannels: true, documentId: true, assetId: true,
  subscriptionId: true, billId: true, warrantyId: true }).strict();
const recordArguments = z.discriminatedUnion('recordType', [
  z.object({ id: recordId, recordType: z.literal('subscription'), updates: UpdateSubscriptionSchema.omit({ documentIds: true }).strict() }).strict(),
  z.object({ id: recordId, recordType: z.literal('bill'), updates: AssistantBillUpdateSchema }).strict(),
  z.object({ id: recordId, recordType: z.literal('warranty'), updates: UpdateWarrantySchema.omit({ receiptDocumentId: true }).strict() }).strict(),
  z.object({ id: recordId, recordType: z.literal('asset'), updates: UpdateAssetSchema.omit({ warrantyId: true, receiptDocumentId: true }).strict() }).strict(),
  z.object({ id: recordId, recordType: z.literal('reminder'), updates: reminderUpdates }).strict(),
  z.object({ id: recordId, recordType: z.literal('important_date'), updates: reminderUpdates }).strict(),
]);

const targetKind = z.enum(['document', 'subscription', 'bill', 'warranty', 'asset', 'reminder', 'important_date']);
const revisionsSchema = z.array(z.object({ kind: targetKind, id: recordId, updatedAt: z.string().datetime() }));
type Target = { kind: z.infer<typeof targetKind>; id: string };
type WriteResult = { status: 'COMPLETED'; citation: RecordCitation; citations?: RecordCitation[]; message: string };

export const assistantIntentRequest = z.discriminatedUnion('action', [
  z.object({ action: z.literal('prepare_tool'), toolName: operation, payload: z.record(z.string(), z.unknown()) }).strict(),
  z.object({ action: z.literal('confirm_tool'), confirmationId, toolName: operation, payload: z.record(z.string(), z.unknown()),
    conversationId: z.string().max(128).nullable().optional() }).strict(),
  z.object({ action: z.literal('cancel_tool'), confirmationId }).strict(),
]);

const unavailable = () => new AssistantIntentError(404, 'This approval or its target is unavailable.');
const stale = () => new AssistantIntentError(409, 'This approval is out of date. Review the current record and try again.');

async function requireActor(db: Db, actor: Actor) {
  const current = await db.user.findFirst({ where: { id: actor.userId, organizationId: actor.organizationId,
    deletedAt: null, organization: { deletedAt: null } }, select: { role: true } });
  if (!canWriteRecords(current?.role)) throw new AssistantIntentError(403, 'Write permission required');
}

async function readTarget(db: Db, organizationId: string, target: Target) {
  const where = { organizationId, id: target.id };
  const select = { updatedAt: true } as const;
  switch (target.kind) {
    case 'document': return db.document.findFirst({ where: { ...where, deletedAt: null, workflowStatus: { notIn: ['ARCHIVED', 'REJECTED'] } }, select: { ...select, name: true } });
    case 'subscription': return db.personalSubscription.findFirst({ where, select: { ...select, name: true } });
    case 'bill': return db.personalBill.findFirst({ where, select: { ...select, provider: true } });
    case 'warranty': return db.personalWarranty.findFirst({ where, select: { ...select, product: true } });
    case 'asset': return db.lifeAsset.findFirst({ where, select: { ...select, name: true } });
    case 'reminder':
    case 'important_date': return db.lifeReminder.findFirst({ where, select: { ...select, title: true } });
  }
}

function jsonObject(value: object): Prisma.InputJsonObject {
  return JSON.parse(JSON.stringify(value));
}

function collectReminderTargets(data: z.infer<typeof reminderArguments>): Target[] {
  const { documentId, subscriptionId, billId, warrantyId, assetId } = data;
  const links = { document: documentId, subscription: subscriptionId, bill: billId, warranty: warrantyId, asset: assetId };
  return targetKind.options.flatMap(kind => {
    const id = links[kind as keyof typeof links];
    return id ? [{ kind, id }] : [];
  });
}

function prepareArguments(toolName: ToolName, input: unknown, timeZone?: string | null) {
  if (toolName === 'create_reminder') {
    const reminder = reminderArguments.safeParse(input);
    if (!reminder.success) throw new AssistantIntentError(400, 'Invalid reminder details.');
    return { payload: jsonObject(reminder.data), targets: collectReminderTargets(reminder.data),
      title: `Create Reminder: "${reminder.data.title}"`,
      description: `Due ${deadlineLabel(new Date(reminder.data.dueDate), timeZone).toISOString().slice(0, 10)} · ${reminder.data.category} · ${reminder.data.priority}` };
  }
  if (toolName === 'create_reminders_batch') {
    const batch = remindersBatchArguments.safeParse(input);
    if (!batch.success) throw new AssistantIntentError(400, 'Invalid batch reminder details.');
    const uniqueTargets = new Map<string, Target>();
    for (const item of batch.data.reminders) {
      for (const target of collectReminderTargets(item)) {
        uniqueTargets.set(`${target.kind}:${target.id}`, target);
      }
    }
    const preview = batch.data.reminders
      .slice(0, 3)
      .map(r => `${r.title} (${deadlineLabel(new Date(r.dueDate), timeZone).toISOString().slice(0, 10)})`)
      .join(', ');
    const remaining = batch.data.reminders.length - 3;
    return {
      payload: jsonObject(batch.data),
      targets: Array.from(uniqueTargets.values()),
      title: `Create ${batch.data.reminders.length} Reminders`,
      description: remaining > 0 ? `${preview}, and ${remaining} more` : preview,
    };
  }
  const record = recordArguments.safeParse(input);
  if (!record.success || !Object.keys(record.data.updates).length ||
      ('dueDate' in record.data.updates && record.data.updates.dueDate === null)) {
    throw new AssistantIntentError(400, 'Invalid record update.');
  }
  const payload = jsonObject(record.data);
  const description = Object.entries(payload.updates as Prisma.InputJsonObject)
    .map(([field, value]) => `${field} → ${JSON.stringify(value)}`).join(', ');
  return { payload, targets: [{ kind: record.data.recordType, id: record.data.id }],
    title: `Update ${record.data.recordType.replace('_', ' ')}`, description };
}

export async function prepareAssistantWrite(actor: Actor, toolName: ToolName, input: unknown): Promise<PendingConfirmation> {
  const args = prepareArguments(toolName, input, actor.timeZone);
  return processingTransaction(prisma, async (db: Db) => {
    await requireActor(db, actor);
    const revisions = [];
    for (const target of args.targets) {
      const row = await readTarget(db, actor.organizationId, target);
      if (!row) throw unavailable();
      revisions.push({ ...target, updatedAt: row.updatedAt.toISOString() });
    }
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 15 * 60_000);
    await db.assistantWriteIntent.deleteMany({ where: { organizationId: actor.organizationId, actorId: actor.userId,
      expiresAt: { lt: now }, consumedAt: null } });
    const intent = await db.assistantWriteIntent.create({ data: { organizationId: actor.organizationId,
      actorId: actor.userId, operation: toolName, payload: args.payload, revisions, createdAt: now, expiresAt }, select: { id: true } });
    return { id: intent.id, toolName, title: args.title, description: args.description, payload: args.payload,
      status: 'pending', createdAt: now.toISOString(), expiresAt: expiresAt.toISOString() };
  });
}

async function createApprovedReminder(db: Db, actor: Actor, item: z.infer<typeof reminderArguments>) {
  const { notes, deadlineKind, ...args } = item;
  if (args.documentId && (deadlineKind === 'due_date' || deadlineKind === 'renewal_date')) {
    const links = await db.document.findFirst({
      where: { id: args.documentId, organizationId: actor.organizationId, deletedAt: null },
      select: inactivePaymentLinks(actor.organizationId),
    });
    if (!links || inactivePaymentDays(links)[deadlineKind].includes(args.dueDate.slice(0, 10))) throw stale();
  }
  const id = deadlineKind && args.documentId
    ? deadlineId(actor.organizationId, args.documentId, deadlineKind, args.dueDate.slice(0, 10))
    : undefined;
  return createImportantDate(actor.organizationId, actor.userId, CreateImportantDateSchema.parse({
    ...args, description: notes, reminderChannels: { inApp: true, email: false },
  }), db, id, { deadlineKind });
}

async function executeApproved(db: Db, actor: Actor, toolName: ToolName, payload: Prisma.JsonValue,
  revisions: z.infer<typeof revisionsSchema>): Promise<WriteResult> {
  const org = actor.organizationId;
  if (toolName === 'create_reminder') {
    const row = await createApprovedReminder(db, actor, reminderArguments.parse(payload));
    const summary = `Scheduled for ${deadlineLabel(row.dueDate, actor.timeZone).toISOString().slice(0, 10)}`;
    const citation: RecordCitation = { type: 'record', recordType: 'reminder', recordId: row.id,
      title: row.title, subtitle: summary, url: `/reminders?id=${encodeURIComponent(row.id)}` };
    return { status: 'COMPLETED', citation, citations: [citation],
      message: `Reminder "${row.title}" created. ${summary}.` };
  }
  if (toolName === 'create_reminders_batch') {
    const batch = remindersBatchArguments.parse(payload);
    const citations: RecordCitation[] = [];
    for (const item of batch.reminders) {
      const row = await createApprovedReminder(db, actor, item);
      const summary = `Scheduled for ${deadlineLabel(row.dueDate, actor.timeZone).toISOString().slice(0, 10)}`;
      citations.push({
        type: 'record',
        recordType: 'reminder',
        recordId: row.id,
        title: row.title,
        subtitle: summary,
        url: `/reminders?id=${encodeURIComponent(row.id)}`,
      });
    }
    return {
      status: 'COMPLETED',
      citation: citations[0],
      citations,
      message: `Created ${citations.length} reminder(s): ${citations.map(c => `"${c.title}" (${c.subtitle})`).join('; ')}.`,
    };
  }

  const record = recordArguments.parse(payload);
  const { id, recordType, updates } = record;
  const revision = revisions.find(target => target.id === id && target.kind === recordType);
  if (!revision) throw stale();
  const options = { db, expectedUpdatedAt: new Date(revision.updatedAt) };
  let title: string | undefined;
  switch (recordType) {
    case 'subscription': title = (await updateSubscription(org, id, updates, options))?.name; break;
    case 'bill': title = (await updateBill(org, id, updates, options))?.provider; break;
    case 'warranty': title = (await updateWarranty(org, id, updates, options))?.product; break;
    case 'asset': title = (await updateAsset(org, id, updates, options))?.name; break;
    case 'reminder':
    case 'important_date': title = (await updateImportantDate(org, id, updates, options))?.title; break;
  }
  if (!title) throw stale();
  const tab = { subscription: 'subscriptions', bill: 'bills', warranty: 'warranties', asset: 'assets' };
  const url = recordType === 'reminder' || recordType === 'important_date'
    ? `/reminders?id=${encodeURIComponent(id)}` : `/records?tab=${tab[recordType]}&record=${encodeURIComponent(id)}`;
  return { status: 'COMPLETED', citation: { type: 'record', recordType, recordId: id, title, url },
    message: `Updated "${title}".` };
}

export async function confirmAssistantWrite(actor: Actor, id: string, toolName: ToolName, payload: unknown): Promise<WriteResult> {
  return processingTransaction(prisma, async (db: Db) => {
    await requireActor(db, actor);
    const scope = { id, organizationId: actor.organizationId, actorId: actor.userId };
    const intent = await db.assistantWriteIntent.findFirst({ where: scope });
    if (!intent) throw unavailable();
    if (intent.operation !== toolName || !isDeepStrictEqual(intent.payload, payload)) {
      throw new AssistantIntentError(409, 'The operation differs from the reviewed approval.');
    }
    if (intent.revokedAt || intent.expiresAt <= new Date()) throw stale();
    if (intent.consumedAt && intent.result) return intent.result as unknown as WriteResult;
    const now = new Date();
    const claim = await db.assistantWriteIntent.updateMany({ where: { ...scope, consumedAt: null, revokedAt: null,
      expiresAt: { gt: now } }, data: { consumedAt: now } });
    if (claim.count !== 1) throw stale();
    const revisions = revisionsSchema.parse(intent.revisions);
    for (const revision of revisions) {
      const row = await readTarget(db, actor.organizationId, { kind: revision.kind, id: revision.id });
      if (row?.updatedAt.toISOString() !== revision.updatedAt) throw stale();
    }
    const result = await executeApproved(db, actor, toolName, intent.payload, revisions);
    await db.assistantWriteIntent.update({ where: scope, data: { result: jsonObject(result) } });
    return result;
  });
}

export async function cancelAssistantWrite(actor: Actor, id: string) {
  return processingTransaction(prisma, async (db: Db) => {
    await requireActor(db, actor);
    const scope = { id, organizationId: actor.organizationId, actorId: actor.userId };
    const intent = await db.assistantWriteIntent.findFirst({ where: scope, select: { consumedAt: true, revokedAt: true } });
    if (!intent) throw unavailable();
    if (intent.revokedAt) return;
    const change = await db.assistantWriteIntent.updateMany({ where: { ...scope, consumedAt: null, revokedAt: null },
      data: { revokedAt: new Date() } });
    if (change.count !== 1) throw stale();
  });
}
