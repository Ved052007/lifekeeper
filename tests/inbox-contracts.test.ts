import { inboxReview, inboxSuggestions } from '@/lib/inbox/contracts';
import { extractDocumentIntelligence } from '@/lib/ai/intelligence/extractor';

test('suggests a source-backed asset, expense and warranty deadline for a readable invoice', async () => {
  const text = [
    'Fixture Company', 'INVOICE #: LK-58201', 'Invoice Date: 2026-11-28',
    'Item: Fixture Workshop Meter', 'Warranty: 2 years',
    'Payment Due Date: 2026-12-05', 'TOTAL AMOUNT DUE: $149.50 USD',
  ].join('\n');
  const intelligence = await extractDocumentIntelligence(text, 'fixture.pdf', 'application/pdf');

  expect(inboxSuggestions(text, intelligence)).toMatchObject({
    item: 'Fixture Workshop Meter',
    amount: 149.50,
    currency: 'USD',
    dueDate: '2026-12-05',
    expenseDate: '2026-12-05',
    warrantyDate: '2028-11-28',
    reminderEvidence: 'Warranty: 2 years',
  });
  expect(inboxSuggestions(text.replace(' USD', ''), intelligence).currency).toBeNull();
});

test('suggests a receipt date and pairs a reminder with the evidence for its actual date', async () => {
  const text = [
    'Fixture Shop Receipt', 'Date: 2026-11-28', 'TOTAL PAID: $19.50 USD',
    'Warranty expires: 2027-02-30', 'Renewal date: 2027-06-03',
  ].join('\n');
  const intelligence = await extractDocumentIntelligence(text, 'fixture-receipt.txt', 'text/plain');

  expect(inboxSuggestions(text, intelligence)).toMatchObject({
    dueDate: null,
    expenseDate: '2026-11-28',
    reminderDate: '2027-06-03',
    warrantyDate: null,
    reminderEvidence: 'Renewal date: 2027-06-03',
  });
});

test('confirmation rejects an impossible date and a warranty without an asset', () => {
  const accept = { action: 'accept', runId: 'run_fixture', classification: 'INVOICE' } as const;
  expect(inboxReview.safeParse({
    ...accept,
    expense: { provider: 'Fixture Company', amount: 149.50, currency: 'USD', date: '2026-02-30', paid: false },
  }).success).toBe(false);
  expect(inboxReview.safeParse({
    ...accept,
    reminder: { title: 'Warranty', date: '2028-11-28', warranty: true },
  }).success).toBe(false);
  expect(inboxReview.safeParse(accept).success).toBe(true);
});
