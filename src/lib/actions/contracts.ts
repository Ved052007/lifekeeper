import { z } from 'zod';
import type { ReviewStatus } from '@/lib/insights/contracts';

export const views = ['today', 'upcoming', 'opportunities', 'review', 'resolved', 'snoozed'] as const;
export type ActionView = typeof views[number];
export const day = 86_400_000;
export const dayKey = (date: Date) => date.toISOString().slice(0, 10);
export const dayOffset = (date: Date, days: number) => new Date(date.getTime() + days * day);

export const actionMutation = z.object({
  id: z.string().regex(/^[a-f0-9]{64}$/),
  version: z.string().min(1).max(100),
  operation: z.enum(['resolve', 'dismiss', 'snooze', 'reopen', 'remind']),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => {
    const parsed = new Date(value);
    return Number.isFinite(parsed.getTime()) && dayKey(parsed) === value;
  }).optional(),
}).refine(input => (input.operation === 'remind') === Boolean(input.date));
export type ActionMutation = z.infer<typeof actionMutation>;

export type ActionEvidence = { label: string; detail: string; href: string };
export type ActionItem = {
  id: string;
  source: 'Reminder' | 'Record insight' | 'Smart Inbox' | 'Version comparison' | 'Subscription';
  title: string;
  happened: string;
  matters: string;
  next: string;
  href: string;
  evidence: ActionEvidence[];
  date: string | null;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  certainty?: 'Possible match' | 'Recorded information';
  opportunity?: boolean;
  review?: boolean;
  status: ReviewStatus;
  snoozedUntil: string | null;
  version: string;
  canResolve: boolean;
  canReopen: boolean;
  reminderId?: string;
};

export function active(item: ActionItem) {
  return item.status === 'OPEN' || item.status === 'ACKNOWLEDGED';
}

export function urgency(item: ActionItem, today: string) {
  if (item.date && item.date < today) return 'Overdue';
  if (item.date === today) return 'Due today';
  if (item.priority === 'CRITICAL' || item.priority === 'HIGH') return 'High priority';
  return null;
}

export function isInView(item: ActionItem, view: ActionView, today: string) {
  if (view === 'resolved') return item.status === 'RESOLVED' || item.status === 'DISMISSED';
  if (view === 'snoozed') return item.status === 'SNOOZED';
  if (!active(item)) return false;
  switch (view) {
    case 'today': return Boolean(urgency(item, today));
    case 'upcoming': return Boolean(item.date && item.date > today);
    case 'opportunities': return Boolean(item.opportunity);
    case 'review': return Boolean(item.review);
  }
}

const priorityOrder = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 } as const;
const dueOrder = (item: ActionItem, today: string) => item.date && item.date < today ? 0 : item.date === today ? 1 : urgency(item, today) ? 2 : 3;

export function orderActions(a: ActionItem, b: ActionItem, today: string) {
  return dueOrder(a, today) - dueOrder(b, today) ||
    (a.date ?? '9999').localeCompare(b.date ?? '9999') ||
    priorityOrder[a.priority] - priorityOrder[b.priority] || a.id.localeCompare(b.id);
}
