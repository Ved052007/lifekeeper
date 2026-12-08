import { createHash } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { jsonObject, processingSnapshot } from '@/lib/documents/processing-state';
import { readInsightStates } from '@/lib/insights/service';
import type { Evidence, Insight } from '@/lib/insights/contracts';
import { inboxScope } from '@/lib/inbox/service';
import { graphHref, recordHref } from '@/lib/life-graph/contracts';
import { dayKey, dayOffset, type ActionItem } from './contracts';

const limit = 120;
const reminderPrefix = 'action_';
export const actionReminderId = (id: string) => reminderPrefix + id;

type ReminderLink = { documentId?: string; warrantyId?: string; subscriptionId?: string; billId?: string };
type Source =
  | { kind: 'reminder'; id: string; recurring: boolean }
  | { kind: 'insight'; id: string; revision: number }
  | { kind: 'review' }
  | { kind: 'tracked' };

export type Candidate = { item: ActionItem; source: Source; reminderLink?: ReminderLink };

function identify(organizationId: string, source: string, ...ids: string[]) {
  return createHash('sha256').update(JSON.stringify([organizationId, source, ...ids])).digest('hex');
}

function evidenceHref({ kind, id }: Evidence) {
  if (kind === 'WARRANTY') return '/records?tab=warranties&record=' + encodeURIComponent(id);
  if (kind === 'EVENT') return graphHref({ kind, id });
  return recordHref({ kind, id }) ?? '/records';
}

function insightLink(insight: Insight): ReminderLink | undefined {
  const backing = insight.evidence[0];
  if (!backing) return undefined;
  switch (backing.kind) {
    case 'WARRANTY': return { warrantyId: backing.id };
    case 'SUBSCRIPTION': return { subscriptionId: backing.id };
    case 'DOCUMENT': return { documentId: backing.id };
    case 'EXPENSE': return { billId: backing.id };
    default: return undefined;
  }
}

const openState = { status: 'OPEN', version: '0', snoozedUntil: null, canResolve: true, canReopen: true } as const;
const upcomingInsight = new Set(['warranty', 'cancellation', 'event', 'obligation']);
const opportunities = new Set(['overlap', 'increase', 'duplicate', 'warranty', 'cancellation']);
const reviewKinds = new Set(['conflict', 'duplicate', 'increase', 'attachment', 'overlap', 'event', 'cluster']);

export async function readActionSources(organizationId: string, now: Date) {
  const since = dayOffset(now, -60);
  const documentScope: Prisma.DocumentWhereInput = {
    organizationId, deletedAt: null, workflowStatus: { notIn: ['ARCHIVED', 'REJECTED'] },
  };
  // Reserve separate capacity for open reminders and recent completed or dismissed occurrences.
  const reminderCard = {
    id: true, title: true, description: true, status: true, priority: true, dueDate: true,
    updatedAt: true, extractedMetadata: true, isRecurring: true, warrantyId: true, subscriptionId: true,
  } as const;
  const [open, closed, insights, inbox, comparisons, subscriptions] = await Promise.all([
    prisma.lifeReminder.findMany({
      where: { organizationId, status: { in: ['UPCOMING', 'DUE_SOON', 'OVERDUE'] }, dueDate: { lte: dayOffset(now, 90) } },
      select: reminderCard, orderBy: [{ dueDate: 'asc' }, { id: 'asc' }], take: limit + 1,
    }),
    prisma.lifeReminder.findMany({
      where: { organizationId, status: { in: ['COMPLETED', 'DISMISSED'] }, updatedAt: { gte: since } },
      select: reminderCard, orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }], take: limit + 1,
    }),
    readInsightStates(organizationId, now),
    prisma.document.findMany({
      where: { ...inboxScope(organizationId), OR: [
        { workflowStatus: 'REVIEW' },
        { workflowStatus: { in: ['APPROVED', 'REJECTED'] }, updatedAt: { gte: since } },
      ] },
      select: { id: true, name: true, workflowStatus: true, processing: true },
      orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }], take: limit + 1,
    }),
    prisma.documentComparison.findMany({
      where: { organizationId, createdAt: { gte: since }, first: documentScope, second: documentScope },
      select: { first: { select: { id: true, name: true } }, second: { select: { id: true, name: true } }, firstIsEarlier: true, createdAt: true },
      orderBy: [{ createdAt: 'desc' }, { firstId: 'asc' }, { secondId: 'asc' }], take: limit + 1,
    }),
    prisma.personalSubscription.findMany({
      where: { organizationId, status: { in: ['ACTIVE', 'TRIAL'] }, nextPaymentDate: { gte: new Date(dayKey(now)), lte: dayOffset(now, 30) } },
      select: { id: true, name: true, provider: true, price: true, currency: true, nextPaymentDate: true },
      orderBy: [{ nextPaymentDate: 'asc' }, { id: 'asc' }], take: limit + 1,
    }),
  ]);

  const currentReminders = new Map([...open.slice(0, limit), ...closed.slice(0, limit)]
    .sort((a, b) => a.updatedAt.getTime() - b.updatedAt.getTime()).map(reminder => [reminder.id, reminder]));
  const reminders = [...currentReminders.values()];
  const manual = reminders.filter(reminder => !reminder.id.startsWith(reminderPrefix));
  const nativeReminderIds = new Set(reminders.map(reminder => reminder.id));
  const warrantyDates = new Set(manual.map(reminder => JSON.stringify([reminder.warrantyId, dayKey(reminder.dueDate)])));
  const subscriptionDates = new Set(manual.map(reminder => JSON.stringify([reminder.subscriptionId, dayKey(reminder.dueDate)])));
  const cancellationDates = new Set(manual.filter(reminder => /\bcancel(?:lation)?\b|\bnon[- ]?renewal\b/i.test(reminder.title))
    .map(reminder => JSON.stringify([reminder.subscriptionId, dayKey(reminder.dueDate)])));
  const candidates: Candidate[] = [];

  for (const insight of insights.all) {
    const first = insight.evidence[0];
    if (insight.kind === 'obligation' && first && nativeReminderIds.has(first.id)) continue;
    if (insight.kind === 'warranty' && first && warrantyDates.has(JSON.stringify([first.id, insight.date]))) continue;
    if (insight.kind === 'cancellation' && first && cancellationDates.has(JSON.stringify([first.id, insight.date]))) continue;
    const evidence = insight.evidence.map(item => ({ label: item.label, detail: item.detail, href: evidenceHref(item) }));
    candidates.push({
      source: { kind: 'insight', id: insight.id, revision: insight.revision },
      reminderLink: insightLink(insight),
      item: {
        ...openState,
        id: identify(organizationId, 'insight', insight.id), source: 'Record insight',
        title: insight.title, happened: insight.explanation,
        matters: insight.certainty === 'Possible match' ? 'This may affect an upcoming task or expense. Compare the evidence before acting.' :
          'The date or missing record may need attention before you can finish the task.',
        next: insight.action, href: evidence[0]?.href ?? '/records/insights', evidence,
        date: upcomingInsight.has(insight.kind) ? insight.date ?? null : null,
        priority: insight.kind === 'event' || insight.kind === 'conflict' ? 'HIGH' : 'MEDIUM',
        certainty: insight.certainty, opportunity: opportunities.has(insight.kind), review: reviewKinds.has(insight.kind),
        status: insight.status, version: String(insight.revision), snoozedUntil: insight.snoozedUntil,
      },
    });
  }

  for (const document of inbox.slice(0, limit)) {
    const pending = document.workflowStatus === 'REVIEW';
    if (pending && processingSnapshot(document.processing).currentStatus !== 'COMPLETED') continue;
    const href = '/documents/inbox?id=' + encodeURIComponent(document.id);
    candidates.push({
      source: { kind: 'review' }, reminderLink: { documentId: document.id },
      item: {
        ...openState, id: identify(organizationId, 'review', document.id), source: 'Smart Inbox',
        title: 'Review ' + document.name, happened: pending ? 'The Smart Inbox finished extracting suggestions.' :
          document.workflowStatus === 'APPROVED' ? 'The document review was approved.' : 'The document review was rejected.',
        matters: 'Confirm the document details before creating related records.',
        next: 'Open the review to accept, edit or reject the suggestions.', href,
        evidence: [{ label: document.name, detail: 'Original file and extracted fields', href }],
        date: null, priority: 'MEDIUM', review: true, status: pending ? 'OPEN' : 'RESOLVED',
        canResolve: false, canReopen: pending,
      },
    });
  }

  for (const entry of comparisons.slice(0, limit)) {
    const [earlier, current] = entry.firstIsEarlier ? [entry.first, entry.second] : [entry.second, entry.first];
    const href = '/documents/compare?' + new URLSearchParams({ documentId: current.id, earlierId: earlier.id });
    candidates.push({
      source: { kind: 'tracked' }, reminderLink: { documentId: current.id },
      item: {
        ...openState, id: identify(organizationId, 'comparison', entry.first.id, entry.second.id), source: 'Version comparison',
        title: 'Review changes in ' + current.name, happened: 'These versions were saved to comparison history on ' + dayKey(entry.createdAt) + '.',
        matters: 'Terms and dates may need review before you rely on the newer document.',
        next: 'Open the side-by-side evidence, then mark this review complete.',
        href, evidence: [{ label: earlier.name, detail: 'Earlier version', href: '/documents/' + encodeURIComponent(earlier.id) },
          { label: current.name, detail: 'Current version', href: '/documents/' + encodeURIComponent(current.id) }],
        date: null, priority: 'MEDIUM', review: true,
      },
    });
  }

  for (const item of subscriptions.slice(0, limit)) {
    if (!item.nextPaymentDate) continue;
    const date = dayKey(item.nextPaymentDate);
    if (subscriptionDates.has(JSON.stringify([item.id, date]))) continue;
    const href = recordHref({ kind: 'SUBSCRIPTION', id: item.id });
    if (!href) continue;
    candidates.push({
      source: { kind: 'tracked' }, reminderLink: { subscriptionId: item.id },
      item: {
        ...openState, id: identify(organizationId, 'renewal', item.id, date), source: 'Subscription',
        title: 'Check renewal for ' + item.name, happened: 'The subscription has a recorded payment date within 30 days.',
        matters: 'Review the cost before the next payment.',
        next: 'Check whether you want to keep, change or cancel the subscription.',
        href, evidence: [{ label: item.name, detail: `${item.provider} · ${item.price} ${item.currency} · ${date}`, href }],
        date, priority: 'MEDIUM',
      },
    });
  }

  const trackedIds = candidates.filter(candidate => candidate.source.kind === 'tracked' || candidate.source.kind === 'review')
    .map(candidate => candidate.item.id);
  const saved = trackedIds.length ? await prisma.lifeAction.findMany({ where: { organizationId, id: { in: trackedIds } } }) : [];
  const states = new Map(saved.map(state => [state.id, state]));
  const byId = new Map(candidates.map(candidate => [candidate.item.id, candidate.item]));
  for (const candidate of candidates) {
    const item = candidate.item;
    const state = states.get(item.id);
    if (!state || item.status === 'RESOLVED') continue;
    item.version = String(state.revision);
    item.status = state.status === 'SNOOZED' && state.snoozedUntil && state.snoozedUntil <= now ? 'OPEN' : state.status;
    item.snoozedUntil = item.status === 'SNOOZED' ? state.snoozedUntil?.toISOString() ?? null : null;
  }

  for (const reminder of reminders) {
    const parent = reminder.id.startsWith(reminderPrefix) ? byId.get(reminder.id.slice(reminderPrefix.length)) : undefined;
    // Keep one card while the source still exists. Orphaned follow-ups remain visible.
    if (parent) {
      parent.reminderId = reminder.id;
      continue;
    }
    const date = dayKey(reminder.dueDate);
    const paused = jsonObject(reminder.extractedMetadata).snoozedUntil;
    const snoozedUntil = typeof paused === 'string' && Date.parse(paused) > now.getTime() ? paused : null;
    const status = reminder.status === 'COMPLETED' ? 'RESOLVED' : reminder.status === 'DISMISSED' ? 'DISMISSED' : snoozedUntil ? 'SNOOZED' : 'OPEN';
    const href = '/reminders?record=' + encodeURIComponent(reminder.id);
    candidates.push({
      source: { kind: 'reminder', id: reminder.id, recurring: reminder.isRecurring },
      item: {
        id: identify(organizationId, 'reminder', reminder.id), source: 'Reminder', title: reminder.title,
        happened: 'A reminder records a deadline on ' + date + '.',
        matters: reminder.description || 'Keep this commitment on track and review anything needed before the deadline.',
        next: reminder.isRecurring ? 'Open the reminder to complete this occurrence and schedule the next one.' :
          'Check the reminder and mark it complete once the task is done.',
        href, evidence: [{ label: reminder.title, detail: 'Due ' + date + ' · ' + reminder.priority.toLowerCase() + ' priority', href }],
        date, priority: reminder.priority, status, version: reminder.updatedAt.toISOString(), snoozedUntil: status === 'SNOOZED' ? snoozedUntil : null,
        canResolve: !reminder.isRecurring, canReopen: !reminder.isRecurring || status !== 'RESOLVED',
      },
    });
  }

  return { candidates, limited: insights.limited || [open, closed, inbox, comparisons, subscriptions].some(rows => rows.length > limit) };
}
