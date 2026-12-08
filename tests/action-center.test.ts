import { actionMutation, isInView, orderActions, type ActionItem } from '@/lib/actions/contracts';

function action(id: string, date: string | null, priority: ActionItem['priority'] = 'MEDIUM', status: ActionItem['status'] = 'OPEN'): ActionItem {
  return {
    id, date, priority, status, source: 'Reminder', title: id, happened: '', matters: '', next: '', href: '/reminders',
    evidence: [], snoozedUntil: null, version: '0', canResolve: true, canReopen: true,
  };
}

test('orders overdue, due today and high-priority items before routine work', () => {
  const today = '2026-11-29';
  const values = [
    action('routine', '2026-11-30'), action('due', today), action('overdue', '2026-11-23'),
    action('high', null, 'HIGH'),
  ].sort((left, right) => orderActions(left, right, today));
  expect(values.map(item => item.id)).toEqual(['overdue', 'due', 'high', 'routine']);
  expect(values.filter(item => isInView(item, 'today', today)).map(item => item.id)).toEqual(['overdue', 'due', 'high']);
  expect(values.filter(item => isInView(item, 'upcoming', today)).map(item => item.id)).toEqual(['routine']);
});

test('snoozed and completed actions stay out of the active views', () => {
  const today = '2026-11-29';
  const resolved = action('resolved', today, 'HIGH', 'RESOLVED');
  const snoozed = action('snoozed', today, 'HIGH', 'SNOOZED');
  expect(isInView(resolved, 'resolved', today)).toBe(true);
  expect(isInView(resolved, 'today', today)).toBe(false);
  expect(isInView(snoozed, 'snoozed', today)).toBe(true);
  expect(isInView(snoozed, 'today', today)).toBe(false);
});

test('reminder mutations need a real calendar date and other operations take no date', () => {
  const id = 'a'.repeat(64);
  const version = '0';
  expect(actionMutation.safeParse({ id, version, operation: 'remind', date: '2026-11-31' }).success).toBe(false);
  expect(actionMutation.safeParse({ id, version, operation: 'remind' }).success).toBe(false);
  expect(actionMutation.safeParse({ id, version, operation: 'resolve', date: '2026-11-29' }).success).toBe(false);
  expect(actionMutation.safeParse({ id, version, operation: 'remind', date: '2026-11-29' }).success).toBe(true);
});
