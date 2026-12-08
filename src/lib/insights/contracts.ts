import { z } from 'zod';

export const reviewStatuses = ['OPEN', 'ACKNOWLEDGED', 'SNOOZED', 'DISMISSED', 'RESOLVED'] as const;
export type ReviewStatus = typeof reviewStatuses[number];

export const reviewInsight = z.object({
  id: z.string().regex(/^[a-f0-9]{64}$/),
  revision: z.number().int().nonnegative(),
  status: z.enum(reviewStatuses),
});
export type ReviewInput = z.infer<typeof reviewInsight>;

export type Evidence = {
  kind: 'DOCUMENT' | 'EXPENSE' | 'WARRANTY' | 'SUBSCRIPTION' | 'REMINDER' | 'EVENT';
  id: string;
  label: string;
  detail: string;
};

export type Finding = {
  kind: 'warranty' | 'cancellation' | 'increase' | 'duplicate' | 'overlap' | 'attachment' | 'conflict' | 'cluster' | 'event' | 'obligation';
  title: string;
  explanation: string;
  action: string;
  certainty: 'Recorded information' | 'Possible match';
  date?: string;
  evidence: Evidence[];
};

export type Insight = Finding & {
  id: string;
  status: ReviewStatus;
  revision: number;
  snoozedUntil: string | null;
};
