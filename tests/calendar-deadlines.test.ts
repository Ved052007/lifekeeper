import { ListRemindersQuerySchema } from '@/lib/reminders/types';
import { formatShortDate } from '@/components/records/types';
import { daysToDeadline, deadlineLabel, deadlineFilter, deadlinePassed } from '@/lib/reminders/calendar';
import { getReminder } from '@/lib/reminders/service';
import { prisma } from '@/lib/db';

jest.mock('@/lib/db', () => ({ prisma: { lifeReminder: { findFirst: jest.fn() } } }));
jest.mock('@/lib/records/service', () => ({}));

const day = new Date('2032-02-29');
const late = new Date('2032-02-29T23:59:59.999Z');

afterEach(() => { jest.useRealTimers(); });

test('calendar labels and reminder reads retain leap day through the final millisecond', async () => {
  jest.useFakeTimers().setSystemTime(late);
  expect(formatShortDate(day.toISOString())).toBe('Feb 29, 2032');
  jest.mocked(prisma.lifeReminder.findFirst).mockResolvedValue({
    id: 'id', title: 'Test', organizationId: 'workspace', userId: 'user',
    dueDate: day, status: 'OVERDUE', category: 'PERSONAL', priority: 'MEDIUM',
    createdAt: day, updatedAt: day, completedAt: null, description: null,
    reminderDate: day, reminderLeadDays: 0, reminderChannels: null,
    extractedMetadata: null, isRecurring: false, recurrenceRule: null,
    documentId: null, assetId: null, subscriptionId: null, billId: null, warrantyId: null,
  });
  expect(await getReminder('workspace', 'id')).toMatchObject({
    status: 'DUE_SOON', isOverdue: false, daysUntilDue: 0,
  });
  jest.setSystemTime(new Date('2032-03-01'));
  expect(await getReminder('workspace', 'id')).toMatchObject({
    status: 'OVERDUE', daysOverdue: 1, daysUntilDue: -1,
  });
});

test('calendar queries include the whole last day and reject reversed or invalid ranges', () => {
  const parse = (to: string) => ListRemindersQuerySchema.safeParse({ from: '2032-02-29', to });
  expect(parse('2032-02-29').data?.to).toEqual(late);
  expect(parse('2032-02-29T00:00:00Z').data?.to).toEqual(day);
  expect(parse('2032-02-28').success).toBe(false);
  expect(parse('2032-02-30').success).toBe(false);
});

test('local day filters agree with reminder status across UTC midnight and DST', () => {
  const west = new Date('2032-03-01T04:00:00Z');
  expect(deadlineLabel(west, 'America/Los_Angeles')).toEqual(day);
  expect(deadlineLabel(day, 'America/Los_Angeles')).toEqual(day);
  expect(daysToDeadline(day, west, 'America/Los_Angeles')).toBe(0);
  expect(deadlinePassed(day, west, 'America/Los_Angeles')).toBe(false);
  expect(deadlineFilter(west, true, 'America/Los_Angeles')).toEqual({
    dueDate: { lt: west, notIn: [day, new Date('2032-03-01')] },
  });
  expect(deadlinePassed(day, late, 'Asia/Kolkata')).toBe(true);
  expect(deadlineFilter(late, false, 'Asia/Kolkata')).toEqual({ dueDate: { gte: late } });
  expect(deadlinePassed(day, late, 'invalid')).toBe(false);
  const before = new Date('2026-03-08T06:30:00Z');
  const after = new Date('2026-03-08T07:30:00Z');
  expect(daysToDeadline(after, before, 'America/New_York')).toBe(0);
  expect(deadlinePassed(before, after, 'America/New_York')).toBe(true);
});

test('filters exempt exactly the current date marker while preserving timed deadlines', () => {
  expect(deadlineFilter(late, true)).toEqual({ dueDate: { lt: late, not: day } });
  expect(deadlineFilter(late, false)).toEqual({ OR: [{ dueDate: day }, { dueDate: { gte: late } }] });
  expect(deadlinePassed(day, late)).toBe(false);
  expect(deadlinePassed(new Date('2032-02-29T09:00Z'), late)).toBe(true);
  expect(deadlinePassed(late, late)).toBe(false);
  expect(daysToDeadline(new Date('2032-03-01T22:00Z'), late)).toBe(1);
});
