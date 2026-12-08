import { calculateReadiness } from '@/lib/readiness/calculate';
import { planDate, readinessKinds, type ReadinessPlan } from '@/lib/readiness/contracts';

const plan: ReadinessPlan = { kind: 'TRAVEL', targetDate: '2027-01-14', details: '', completed: [], revision: 0 };
const passport = {
  record: { kind: 'DOCUMENT' as const, id: 'passport', label: 'Fixture passport' },
  documentText: 'Travel document\nPassport expires: 2027-01-10',
};

test('reclassifies literal expiry evidence before, on and after the target', () => {
  const early = calculateReadiness(plan, '2027-01-09', [passport]);
  const same = calculateReadiness(plan, '2027-01-10', [passport]);
  const late = calculateReadiness(plan, '2027-01-14', [passport]);
  expect(late.priority).toEqual(['document:passport']);
  expect(early.priority).toEqual([]);
  expect(early.completed).toBe(late.completed + 1);
  expect(same.tasks.find(task => task.id === 'document:passport')).toMatchObject({
    basis: 'Recorded information', state: 'review', evidence: { excerpt: 'Passport expires: 2027-01-10' },
  });
  expect(early.tasks.find(task => task.id === 'review')?.date).toBe('2026-12-26');
});

test('preserves dependent steps and avoids deriving expiry from ambiguous or impossible dates', () => {
  const completed = { ...plan, completed: ['review', 'arrangements'] };
  const withoutSources = calculateReadiness(completed, plan.targetDate, []);
  expect(withoutSources.tasks.find(task => task.id === 'arrangements')?.state).toBe('blocked');
  const unreadable = calculateReadiness(plan, plan.targetDate, [{ ...passport,
    documentText: 'Expiry date: 2027-02-31\nExpiry date: 2027-03-01' }]);
  expect(unreadable.priority).toEqual([]);
  expect(unreadable.tasks.find(task => task.id === 'document:passport')?.state).toBe('review');
  expect(planDate.safeParse('2027-02-31').success).toBe(false);
  for (const kind of readinessKinds) expect(calculateReadiness({ ...plan, kind }, plan.targetDate, []).tasks).toHaveLength(3);
});

test('totals paid and target-date expenses by recorded currency', () => {
  const costs = calculateReadiness(plan, '2027-01-05', [
    { record: { kind: 'EXPENSE', id: 'a', label: 'Fixture fare' }, expense: { dueDate: '2027-01-01', amount: 50, currency: 'USD', status: 'PAID' } },
    { record: { kind: 'EXPENSE', id: 'b', label: 'Fixture hotel' }, expense: { dueDate: '2027-01-05', amount: 80, currency: 'EUR', status: 'UPCOMING' } },
    { record: { kind: 'EXPENSE', id: 'c', label: 'Fixture transfer' }, expense: { dueDate: '2027-01-06', amount: 60, currency: 'USD', status: 'UPCOMING' } },
  ]);
  expect(costs.cost).toEqual([{ currency: 'EUR', paid: 0, outstanding: 80 }, { currency: 'USD', paid: 50, outstanding: 0 }]);
});
