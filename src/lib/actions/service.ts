import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { jsonObject, processingTransaction } from '@/lib/documents/processing-state';
import { setInsightStatus } from '@/lib/insights/service';
import type { ReviewStatus } from '@/lib/insights/contracts';
import { computeReminderDate, CreateImportantDateSchema } from '@/lib/records/schemas';
import { createImportantDate } from '@/lib/records/service';
import { active, dayKey, dayOffset, isInView, orderActions, type ActionMutation, type ActionView } from './contracts';
import { actionReminderId, readActionSources, type Candidate } from './sources';

const statuses = { resolve: 'RESOLVED', dismiss: 'DISMISSED', snooze: 'SNOOZED', reopen: 'OPEN' } as const;
const pageSize = 20;

export class ActionError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

export async function listActions(organizationId: string, view: ActionView, page: number) {
  const now = new Date();
  const today = dayKey(now);
  const through = dayKey(dayOffset(now, 6));
  const { candidates, limited } = await readActionSources(organizationId, now);
  const sorted = candidates.map(candidate => candidate.item).sort((a, b) => orderActions(a, b, today));
  const shown = sorted.filter(item => isInView(item, view, today));
  const deadlines = sorted.filter(item => active(item) && item.date && item.date >= today && item.date <= through);
  return {
    today, limited, total: shown.length,
    items: shown.slice(page * pageSize, (page + 1) * pageSize),
    briefing: {
      through, due: deadlines.length,
      overdue: sorted.filter(item => active(item) && item.date && item.date < today).length,
      review: sorted.filter(item => active(item) && item.review).length,
      upcoming: deadlines.slice(0, 3).map(({ id, title, date, href }) => ({ id, title, date, href })),
    },
  };
}

async function updateReminder(organizationId: string, id: string, version: string, desired: ReviewStatus, now: Date) {
  const where = { organizationId, id, updatedAt: new Date(version) };
  const current = await prisma.lifeReminder.findFirst({
    where, select: { extractedMetadata: true, dueDate: true, reminderLeadDays: true, reminderDate: true },
  });
  if (!current) throw new ActionError('This reminder changed. Refresh and try again.', 409);
  const metadata = jsonObject(current.extractedMetadata);
  let data: Prisma.LifeReminderUpdateManyMutationInput;
  switch (desired) {
    case 'RESOLVED':
      data = { status: 'COMPLETED', completedAt: now };
      break;
    case 'DISMISSED':
      data = { status: 'DISMISSED' };
      break;
    case 'SNOOZED': {
      const until = dayOffset(now, 7);
      data = { status: 'UPCOMING',
        extractedMetadata: { ...metadata, snoozedUntil: until.toISOString(), snoozedAt: now.toISOString() } as Prisma.InputJsonObject };
      break;
    }
    default:
      data = { status: 'UPCOMING', completedAt: null,
        ...(typeof metadata.snoozedUntil === 'string' && current.reminderDate?.toISOString() === metadata.snoozedUntil
          ? { reminderDate: computeReminderDate(current.dueDate, current.reminderLeadDays) } : {}),
        extractedMetadata: { ...metadata, snoozedUntil: null } as Prisma.InputJsonObject };
  }
  const updatedAt = new Date(Math.max(now.getTime(), where.updatedAt.getTime() + 1));
  const updated = await prisma.lifeReminder.update({ where, data: { ...data, updatedAt }, select: { updatedAt: true } });
  return updated.updatedAt.toISOString();
}

async function updateAction(organizationId: string, id: string, revision: number, status: ReviewStatus, now: Date) {
  const key = { organizationId, id };
  await prisma.lifeAction.createMany({ data: [key], skipDuplicates: true });
  const updated = await prisma.lifeAction.updateMany({
    where: { ...key, revision },
    data: { revision: { increment: 1 }, status, snoozedUntil: status === 'SNOOZED' ? dayOffset(now, 7) : null },
  });
  if (!updated.count) throw new ActionError('This action changed. Refresh and try again.', 409);
}

async function createFollowUp(organizationId: string, userId: string, candidate: Candidate, date: string, now: Date) {
  if (date < dayKey(now)) throw new ActionError('Choose a reminder date of today or later.', 400);
  const id = actionReminderId(candidate.item.id);
  const where = { id, organizationId };
  const existing = (db: Prisma.TransactionClient) => db.lifeReminder.findFirst({ where, select: { id: true, dueDate: true } });
  const existingResult = (reminder: NonNullable<Awaited<ReturnType<typeof existing>>>) => {
    if (dayKey(reminder.dueDate) !== date) throw new ActionError('A reminder already exists. Open it to change the date.', 409);
    return { reminderId: reminder.id };
  };
  try {
    return await processingTransaction(prisma, async (tx: Prisma.TransactionClient) => {
      const reminder = await existing(tx);
      if (reminder) return existingResult(reminder);
      const created = await createImportantDate(organizationId, userId, CreateImportantDateSchema.parse({
        ...candidate.reminderLink, title: candidate.item.title.slice(0, 200), description: candidate.item.next,
        dueDate: date, priority: candidate.item.priority, reminderLeadDays: 0, reminderChannels: { inApp: true, email: false },
      }), tx, id);
      return { reminderId: created.id };
    });
  } catch (error) {
    if ((error as { code?: string } | null)?.code !== 'P2002') throw error;
    const reminder = await existing(prisma);
    if (!reminder) throw error;
    return existingResult(reminder);
  }
}

export async function changeAction(organizationId: string, userId: string, input: ActionMutation) {
  const now = new Date();
  const { candidates } = await readActionSources(organizationId, now);
  const candidate = candidates.find(candidate => candidate.item.id === input.id);
  if (!candidate) throw new ActionError('This action is no longer current.', 404);
  const { item, source } = candidate;
  if (item.version !== input.version) throw new ActionError('This action changed. Refresh and try again.', 409);
  if (input.operation === 'remind') {
    if (!active(item) || source.kind === 'reminder' || !input.date) throw new ActionError('This action cannot create a reminder.', 409);
    return createFollowUp(organizationId, userId, candidate, input.date, now);
  }
  if (input.operation === 'reopen' ? active(item) || !item.canReopen :
    !active(item) || (input.operation === 'resolve' && !item.canResolve)) {
    throw new ActionError('This action cannot change to the requested status.', 409);
  }

  const status = statuses[input.operation];
  if (source.kind === 'reminder') {
    const version = await updateReminder(organizationId, source.id, item.version, status, now);
    return { status, version };
  }
  const revision = Number(item.version);
  if (source.kind === 'insight') await setInsightStatus(organizationId, { id: source.id, revision: source.revision, status });
  else await updateAction(organizationId, item.id, revision, status, now);
  return { status, version: String(revision + 1) };
}
