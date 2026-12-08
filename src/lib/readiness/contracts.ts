import { z } from 'zod';
import { isCalendarDate } from '@/lib/documents/recorded-terms';
import type { GraphItem } from '@/lib/life-graph/contracts';

export const readinessKinds = ['TRAVEL', 'MOVE', 'PURCHASE', 'VEHICLE', 'CLAIM', 'CUSTOM'] as const;
export type ReadinessKind = typeof readinessKinds[number];
export const kindLabels: Record<ReadinessKind, string> = {
  TRAVEL: 'International travel', MOVE: 'Moving residence', PURCHASE: 'Major purchase',
  VEHICLE: 'Vehicle and renewals', CLAIM: 'Insurance or warranty claim', CUSTOM: 'Custom event',
};

export const planDate = z.string().refine(isCalendarDate, 'Enter a valid calendar date.');
export const eventId = z.string().min(1).max(200).regex(/^[\w-]+$/);
export const taskKeys = ['review', 'arrangements'] as const;
export type TaskKey = typeof taskKeys[number];
const revision = z.number().int().nonnegative();
const setup = {
  eventId, label: z.string().trim().min(1).max(160), kind: z.enum(readinessKinds),
  details: z.string().trim().max(1200).default(''),
};

export const planChange = z.discriminatedUnion('operation', [
  z.object({ operation: z.literal('create'), ...setup, targetDate: planDate }),
  z.object({ operation: z.literal('details'), ...setup, revision }),
  z.object({ operation: z.literal('date'), eventId, revision, targetDate: planDate }),
  z.object({
    operation: z.literal('check'), eventId, revision, task: z.enum(taskKeys), checked: z.boolean(),
    fingerprint: z.string().regex(/^[0-9a-f]{64}$/).optional(),
  }),
]);
export type PlanChange = z.infer<typeof planChange>;

export type PreparationTask = {
  id: string;
  title: string;
  detail: string;
  basis: 'Suggested preparation' | 'Recorded information';
  state: 'done' | 'open' | 'review' | 'blocked';
  date: string | null;
  dateLabel?: string;
  evidence?: { record: GraphItem; excerpt: string };
  dependsOn?: string;
  toggle?: TaskKey;
};

export type ReadinessPlan = { kind: ReadinessKind; targetDate: string; details: string; completed: string[]; revision: number };
