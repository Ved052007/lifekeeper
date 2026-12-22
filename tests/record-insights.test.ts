import { detectInsights, type ScanInput } from '@/lib/insights/detect';

const now = new Date('2026-11-29T12:00:00Z');
const empty = (): ScanInput => ({ bills: [], warranties: [], subscriptions: [], reminders: [], documents: [], events: [] });
const bill = (id: string, dueDate: string, amount: number): ScanInput['bills'][number] => ({
  id, dueDate: new Date(dueDate), amount, provider: 'Fixture Network', userId: 'owner',
  currency: 'USD', paymentStatus: 'UPCOMING', paidAt: null, billingFrequency: 'MONTHLY',
});

test('does not treat different currencies, owners, irregular periods or unpaid entries as equivalent', () => {
  const input = empty();
  input.bills.push(bill('prior', '2026-10-30', 40), { ...bill('foreign-currency', '2026-11-30', 50), currency: 'EUR' },
    { ...bill('second-account', '2026-11-30', 60), userId: 'other' }, bill('irregular', '2026-11-08', 50),
    bill('unpaid-repeat', '2026-11-08', 50));
  expect(detectInsights(input, now)).toEqual([]);
});

test('compares bills in their currency minor units', () => {
  const input = empty();
  input.bills.push({ ...bill('old', '2026-10-30', 1), currency: 'kwd' },
    { ...bill('new', '2026-11-30', 1.001), currency: 'KWD' });
  expect(detectInsights(input, now)[0]).toMatchObject({ kind: 'increase' });
  input.bills.forEach(item => { item.currency = 'JPY'; });
  expect(detectInsights(input, now)).toEqual([]);
});

test('overlap requires shared asset evidence and excludes a policy with a stated expired date', () => {
  const input = empty();
  input.documents.push(
    { id: 'policy-1', name: 'Policy 1', text: 'Benefit: Roadside assistance\nExpires: 2026-12-29', policy: true, assetIds: ['one'] },
    { id: 'policy-2', name: 'Policy 2', text: 'Benefit: Roadside assistance\nExpires: 2026-11-28', policy: true, assetIds: ['one'] },
    { id: 'policy-3', name: 'Policy 3', text: 'Benefit: Roadside assistance', policy: true, assetIds: ['different'] },
  );
  expect(detectInsights(input, now)).toEqual([]);
  input.documents[2].assetIds = ['one'];
  expect(detectInsights(input, now)[0]).toMatchObject({ kind: 'overlap', certainty: 'Possible match',
    evidence: [{ id: 'policy-1', detail: 'Benefit: Roadside assistance' }, { id: 'policy-3', detail: 'Benefit: Roadside assistance' }],
  });
});

test('ambiguous and invalid date lines cannot create deadline findings', () => {
  const input = empty();
  input.documents.push({ id: 'terms', name: 'Terms', text: 'Cancel by: 2026-12-04\nCancel by: 2026-12-05', policy: false, assetIds: [] });
  input.subscriptions.push({ id: 'subscription', name: 'Membership', documentIds: ['terms'] });
  expect(detectInsights(input, now)).toEqual([]);
  input.documents[0].text = 'Cancel by: 2026-11-31';
  expect(detectInsights(input, now)).toEqual([]);
});
