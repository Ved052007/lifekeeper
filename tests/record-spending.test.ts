import { currencyTotals, formatTotals, recurringSpend } from '@/lib/records/spending';
import { executeCalculateSubscriptionSpending } from '@/lib/ai/assistant/tools';
import { prisma } from '@/lib/db';

jest.mock('@/lib/db', () => ({ prisma: { personalSubscription: { findMany: jest.fn() } } }));

const now = new Date('2026-01-01T00:00:00Z');
const plan = { status: 'ACTIVE', price: 1, currency: 'USD', billingFrequency: 'ANNUAL' as const };

test('annualizes before rounding and does not infer cancellation from an old payment date', () => {
  const plans = Array.from({ length: 12 }, () => ({ ...plan, nextPaymentDate: new Date('2025-01-01') }));
  const result = recurringSpend(plans, now);
  expect(result.monthly).toEqual([{ currency: 'USD', amount: 1 }]);
  expect(result.annual).toEqual([{ currency: 'USD', amount: 12 }]);
});

test('current recurring commitments exclude future starts and non-paying statuses', () => {
  const result = recurringSpend([
    ...['TRIAL', 'CANCELLED', 'EXPIRED', 'PAUSED'].map(status => ({ ...plan, status })),
    { ...plan, startDate: '2026-01-02' }, { ...plan, billingFrequency: 'ONE_TIME' },
    { ...plan, billingFrequency: 'WEEKLY', startDate: now },
    { ...plan, billingFrequency: 'BIWEEKLY' },
  ], now);
  expect(result.active).toHaveLength(2);
  expect(result.annual).toEqual([{ currency: 'USD', amount: 78 }]);
  expect(result.monthly).toEqual([{ currency: 'USD', amount: 6.5 }]);
});

test('uses currency precision and rejects non-finite amounts', () => {
  const totals = currencyTotals([
    { currency: 'usd', amount: 1.005 }, { currency: 'USD', amount: 0.02 },
    { currency: 'JPY', amount: 1.5 }, { currency: 'KWD', amount: 0.001 },
  ]);
  expect(formatTotals(totals)).toMatch(/JPY\s2 · KWD\s0\.001 · USD\s1\.03/);
  expect(() => currencyTotals([{ amount: NaN, currency: 'USD' }])).toThrow();
});

test('ambiguous legacy symbols leave valid totals visible with an explicit warning', () => {
  const { monthly } = recurringSpend([plan, { ...plan, currency: '$' }], now);
  expect(monthly).toEqual([{ currency: 'USD', amount: 0.08 }, { currency: null, amount: null }]);
  expect(formatTotals(monthly)).toMatch(/USD\s0\.08 · Total unavailable for unrecognized currency/);
});

test('assistant does not combine currencies or relabel plans when checking duplicates', async () => {
  const context = { organizationId: 'org-a', userId: 'user-a' };
  const music = { ...plan, id: 'a', name: 'Music', provider: 'Music', price: 19.99 };
  (prisma.personalSubscription.findMany as jest.Mock).mockResolvedValue([
    music, { ...music, id: 'b', currency: 'INR', price: 120 }, { ...music, id: 'c', status: 'TRIAL' },
  ]);
  const result = await executeCalculateSubscriptionSpending({}, context);
  expect(result.totalMonthlySpend).toBeNull();
  expect(result.monthly).toEqual([{ currency: 'INR', amount: 10 }, { currency: 'USD', amount: 1.67 }]);
  expect(result.annual).toEqual([{ currency: 'INR', amount: 120 }, { currency: 'USD', amount: 19.99 }]);
  expect(result.duplicateWarnings[0].monthly).toEqual(result.monthly);
  expect(result.citations[1].subtitle).toContain('INR');
  const filtered = await executeCalculateSubscriptionSpending({ currency: 'inr' }, context);
  expect(filtered).toMatchObject({ currency: 'INR', activeCount: 1, totalMonthlySpend: 10 });
});

test('limits assistant detail without truncating the financial totals', async () => {
  (prisma.personalSubscription.findMany as jest.Mock).mockResolvedValue(
    Array.from({ length: 130 }, (_, index) => ({
      ...plan, name: 'Plan', provider: 'Provider ' + index, price: 12, id: String(index),
    }))
  );
  const result = await executeCalculateSubscriptionSpending({}, { organizationId: 'org', userId: 'user' });
  expect(result.activeCount).toBe(130);
  expect(result.monthly).toEqual([{ currency: 'USD', amount: 130 }]);
  expect(result.limited).toBe(true);
  expect(result.breakdown).toHaveLength(100);
  expect(result.citations).toHaveLength(100);
  expect(result.duplicateWarnings).toHaveLength(25);
});
