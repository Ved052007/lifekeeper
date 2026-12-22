import { CreateReminderInputSchema, NotificationPreferencesSchema } from '@/lib/reminders/types';
import { prisma } from '@/lib/db';
import { deadlineDay, deadlineId } from '@/lib/reminders/deadlines';
import { extractDocumentIntelligence } from '@/lib/ai/intelligence/extractor';
import { getReminderSuggestions } from '@/lib/reminders/ai-suggestions';
import { snoozeReminder, completeReminder, getUserNotificationPreferences, updateReminder, updateUserNotificationPreferences } from '@/lib/reminders/service';
import { discoverDocumentReminderCandidates, executeGetUpcomingReminders, extractFallbackDatesFromText } from '@/lib/ai/assistant/tools';

jest.mock('@/lib/db', () => ({
  prisma: {
    $transaction: jest.fn(),
    document: { findMany: jest.fn() },
    lifeReminder: { findMany: jest.fn(), findFirst: jest.fn(), create: jest.fn(), update: jest.fn() },
    personalSubscription: { findMany: jest.fn() },
    personalWarranty: { findMany: jest.fn() },
    lifeAsset: { findMany: jest.fn() },
    personalBill: { findMany: jest.fn() },
    notificationPreference: { findFirst: jest.fn(), upsert: jest.fn() },
    organizationSettings: { findUnique: jest.fn(), upsert: jest.fn() },
  },
}));

test.each(['COMPLETED', 'DISMISSED'])('a stale snooze cannot reopen a %s reminder', async status => {
  (prisma.lifeReminder.findFirst as jest.Mock).mockResolvedValueOnce({ status });
  await expect(snoozeReminder('org', 'id', { days: 1 })).rejects.toThrow('Reopen');
  expect(prisma.lifeReminder.update).not.toHaveBeenCalled();
});

const actor = { organizationId: 'org', userId: 'user' };
const date = '2099-05-18';
const doc = {
  id: 'doc', name: 'contract.pdf', folderId: null, vendor: null, amount: null, currency: null,
  documentType: 'OTHER', classification: null, dueDate: date, expirationDate: date, renewalDate: '2099-06-01',
  excerpt: '', summary: null, processingStatus: 'COMPLETED', isSubscriptionCandidate: false,
};
const catalog = { items: [doc, doc], extractedCount: 1, pendingCount: 0, failedCount: 0, totalDocuments: 1 };
beforeEach(() => {
  jest.resetAllMocks();
  jest.mocked(prisma.lifeReminder.findMany).mockResolvedValue([]);
});

test('a workspace transfer keeps newly saved opt-outs in the active workspace', async () => {
  const prefs = await getUserNotificationPreferences('user', 'new-org');
  await updateUserNotificationPreferences('user', 'new-org', { ...prefs, email: false });
  expect(prisma.notificationPreference.upsert).toHaveBeenCalledWith(expect.objectContaining({
    update: expect.objectContaining({ organizationId: 'new-org', email: false }),
  }));
});

test('deadline labels retain the printed day and reject ambiguous or impossible dates', () => {
  expect(deadlineDay('2028-03-01T00:00:00+14:00')).toBe('2028-03-01');
  expect(deadlineDay('03/04/2028')).toBeNull();
  expect(deadlineDay('29/02/2028')).toBe('2028-02-29');
  expect(deadlineDay('February 29, 2027')).toBeNull();
  expect(extractFallbackDatesFromText('x'.repeat(13000) + '\nDue date: 2028-02-29\nRenews: 03/04/2028\nExpires: 2028-03-01\nExpires: 2028-03-02'))
    .toEqual({ dueDate: '2028-02-29', renewalDate: null, expirationDate: null });
});

test('independent same-day obligations survive discovery, repeats do not, and lookup failure propagates', async () => {
  const discover = () => discoverDocumentReminderCandidates(catalog, actor, 'all reminders');
  expect((await discover()).candidates.map(c => c.kind)).toEqual(['due_date', 'expiration_date', 'renewal_date']);
  (prisma.lifeReminder.findMany as jest.Mock).mockResolvedValueOnce([{
    id: deadlineId('org', 'doc', 'due_date', date), documentId: 'doc', dueDate: new Date(date), title: 'renamed',
  }]);
  expect((await discover()).candidates.map(c => c.kind)).toEqual(['expiration_date', 'renewal_date']);
  jest.mocked(prisma.lifeReminder.findMany).mockRejectedValueOnce(new Error('offline'));
  await expect(discover()).rejects.toThrow('offline');
});

test('billing coverage alone cannot establish or override an explicit renewal', async () => {
  const parse = (text: string) => extractDocumentIntelligence(text, 'service.txt', 'text/plain');
  const period = 'Subscription billing period (02/18/2099 - 03/18/2099)';
  expect((await parse(period)).renewalDate.value).toBeNull();
  expect((await parse(period + '\nNext billing date: 2099-03-21')).renewalDate).toMatchObject({
    value: '2099-03-21', sourceText: 'Next billing date: 2099-03-21',
  });
  expect((await parse('Renewal date: 2099-03-21\nRenews on 2099-03-22')).renewalDate.value).toBeNull();
});

test('random IDs match only the original document, kind and day, preserving other deadlines', async () => {
  const rows = [
    { id: 'old-payment', documentId: 'doc', dueDate: new Date(date), title: 'Pay utility',
      extractedMetadata: { approvedAt: '2025-01-01T00:00:00Z' } },
    { id: 'other', documentId: 'another', dueDate: new Date(date), title: 'Policy Expiration',
      extractedMetadata: { approvedAt: '2025-01-01T00:00:00Z' } },
    { id: 'old-renewal', documentId: 'doc', dueDate: new Date('2098-06-01'), title: 'Renew utility',
      description: 'From "old.pdf"' },
  ];
  (prisma.lifeReminder.findMany as jest.Mock).mockResolvedValue(rows);
  const discover = () => discoverDocumentReminderCandidates(catalog, actor, 'all reminders');
  expect((await discover()).candidates.map(c => c.kind)).toEqual(['expiration_date', 'renewal_date']);
  (prisma.lifeReminder.findMany as jest.Mock).mockResolvedValueOnce([...rows, { id: 'historic', documentId: 'doc', dueDate: new Date(date), title: 'old',
    extractedMetadata: { sourceType: 'DOCUMENT', suggestionKey: 'doc_doc_' + date } }]);
  expect((await discover()).candidates.map(c => c.kind)).toEqual(['renewal_date']);
});

test('actionable filters apply before pagination and snoozes are independent of stored status', async () => {
  await executeGetUpcomingReminders({ status: 'all' }, actor);
  const query = jest.mocked(prisma.lifeReminder.findMany).mock.calls[0][0];
  expect(query?.where).toMatchObject({ organizationId: 'org', status: { in: ['UPCOMING', 'DUE_SOON', 'OVERDUE'] },
    OR: expect.arrayContaining([{ extractedMetadata: { path: ['snoozedUntil'], lte: expect.any(String) } }]) });
  (prisma.lifeReminder.findMany as jest.Mock).mockResolvedValueOnce([{
    id: 'late', dueDate: new Date('2020-01-01'), status: 'UPCOMING',
  }]);
  const result = await executeGetUpcomingReminders({ status: 'SNOOZED' }, actor);
  expect(result.reminders[0]).toMatchObject({ status: 'SNOOZED', isOverdue: false });
  expect(jest.mocked(prisma.lifeReminder.findMany).mock.calls[1][0]?.where).toMatchObject({
    extractedMetadata: { path: ['snoozedUntil'], gt: expect.any(String) },
  });
});

test('suggestions continue to the next page, hide only the scheduled occurrence and omit fabricated confidence', async () => {
  jest.mocked(prisma.personalSubscription.findMany).mockResolvedValue([]);
  jest.mocked(prisma.personalWarranty.findMany).mockResolvedValue([]);
  jest.mocked(prisma.lifeAsset.findMany).mockResolvedValue([]);
  jest.mocked(prisma.personalBill.findMany).mockResolvedValue([]);
  (prisma.lifeReminder.findMany as jest.Mock).mockResolvedValueOnce([{
    id: deadlineId('org', 'doc', 'due_date', date), documentId: 'doc', dueDate: new Date(date),
  }]);
  (prisma.document.findMany as jest.Mock).mockResolvedValueOnce(Array.from({length: 100}, (_, i) => ({ id: 'a' + i })))
    .mockResolvedValueOnce([{ ...doc, analysis: { intelligence: {
      dueDate: { value: date }, renewalDate: { value: doc.renewalDate }, expirationDate: { value: date },
    } } }]);
  const suggestions = await getReminderSuggestions('org', 'user');
  expect(suggestions.map(s => s.deadlineKind)).toEqual(['expiration_date', 'renewal_date']);
  expect(suggestions[0].dueDate).toBe(date + 'T00:00:00.000Z');
  expect(suggestions[0]).not.toHaveProperty('confidence');
  expect(jest.mocked(prisma.personalBill.findMany).mock.calls[0][0]).toMatchObject({
    where: { paidAt: null }, include: { documents: { take: 1, where: { organizationId: 'org', deletedAt: null } } },
  });
  expect(jest.mocked(prisma.personalSubscription.findMany).mock.calls[0][0]?.where).toMatchObject({
    status: 'ACTIVE', billingFrequency: { not: 'ONE_TIME' },
  });
  expect(jest.mocked(prisma.document.findMany).mock.calls[1][0]?.where).toMatchObject({
    id: { gt: 'a99' }, organizationId: 'org', workflowStatus: { notIn: ['ARCHIVED', 'REJECTED'] },
  });
});

test.each(['paid', 'scheduled', 'open'])('a %s linked bill owns just its payment occurrence', async state => {
  const bill = { id: 'bill', dueDate: new Date(date), amount: 1, currency: 'USD', provider: 'Utility', documents: [{ id: 'doc' }] };
  jest.mocked(prisma.personalSubscription.findMany).mockResolvedValue([]);
  jest.mocked(prisma.personalWarranty.findMany).mockResolvedValue([]);
  (prisma.personalBill.findMany as jest.Mock).mockResolvedValue(state === 'paid' ? [] : [bill]);
  (prisma.lifeReminder.findMany as jest.Mock).mockResolvedValue(state === 'scheduled' ? [{
    id: deadlineId('org', 'doc', 'due_date', date), documentId: 'doc', dueDate: bill.dueDate,
  }] : []);
  (prisma.document.findMany as jest.Mock).mockResolvedValue([{
    ...doc, personalBills: [bill], analysis: { intelligence: { dueDate: { value: date }, expirationDate: { value: date } } },
  }]);
  const suggestions = await getReminderSuggestions('org', 'user');
  expect(suggestions.map(s => s.sourceType)).toEqual(state === 'open' ? ['BILL', 'DOCUMENT'] : ['DOCUMENT']);
  expect(suggestions.at(-1)?.deadlineKind).toBe('expiration_date');
});

test('warranty reminders omit stale or foreign receipts and avoid a second scan through assets', async () => {
  jest.mocked(prisma.personalSubscription.findMany).mockResolvedValue([]);
  jest.mocked(prisma.personalBill.findMany).mockResolvedValue([]);
  jest.mocked(prisma.document.findMany).mockResolvedValue([]);
  (prisma.personalWarranty.findMany as jest.Mock).mockResolvedValue(
    ['current', 'foreign', 'archived', 'deleted'].map(id => ({
      id, product: id, expirationDate: new Date(date),
      receiptDocument: { id, organizationId: id === 'foreign' ? 'other' : 'org',
        deletedAt: id === 'deleted' ? new Date() : null, workflowStatus: id === 'archived' ? 'ARCHIVED' : 'APPROVED' },
    })));
  const rows = await getReminderSuggestions('org', 'user');
  expect(rows.map(row => row.documentId)).toEqual(['current', undefined, undefined, undefined]);
  expect(prisma.lifeAsset.findMany).not.toHaveBeenCalled();
});

test('failed preference reads do not silently enable overdue delivery', async () => {
  jest.mocked(prisma.organizationSettings.findUnique).mockRejectedValueOnce(new Error('offline'));
  await expect(getUserNotificationPreferences('user', 'org')).rejects.toThrow('offline');
});

test('replayed completion does not create another recurring reminder', async () => {
  (prisma.$transaction as jest.Mock).mockImplementation(run => run(prisma));
  (prisma.lifeReminder.findFirst as jest.Mock).mockResolvedValue({
    id: 'rem', status: 'COMPLETED', dueDate: new Date(date), createdAt: new Date(), updatedAt: new Date(),
    isRecurring: true, recurrenceRule: 'MONTHLY', category: 'PERSONAL',
  });
  const result = await completeReminder('org', 'rem');
  expect(result.nextRecurringInstance).toBeNull();
  expect(prisma.lifeReminder.create).not.toHaveBeenCalled();
  expect(prisma.lifeReminder.update).not.toHaveBeenCalled();
});

test('reopening and completing a recurring item cannot create a second successor', async () => {
  (prisma.$transaction as jest.Mock).mockImplementation(run => run(prisma));
  const record = { id: 'rem', status: 'UPCOMING', dueDate: new Date(date), updatedAt: new Date(),
    isRecurring: true, recurrenceRule: 'MONTHLY', category: 'PERSONAL' };
  (prisma.lifeReminder.findFirst as jest.Mock).mockResolvedValueOnce(record).mockResolvedValueOnce({ id: 'next' });
  (prisma.lifeReminder.update as jest.Mock).mockResolvedValueOnce({ ...record, status: 'COMPLETED' });
  expect((await completeReminder('org', 'rem')).nextRecurringInstance).toBeNull();
  expect(jest.mocked(prisma.lifeReminder.findFirst).mock.calls[1][0]?.where).toEqual({
    organizationId: 'org', extractedMetadata: { path: ['previousReminderId'], equals: 'rem' },
  });
  expect(prisma.lifeReminder.create).not.toHaveBeenCalled();
});

test('an unrelated edit preserves a custom alert and requires the original revision', async () => {
  const record = { id: 'rem', status: 'UPCOMING', dueDate: new Date(date), updatedAt: new Date(),
    reminderDate: new Date('2099-05-16T10:45Z'), reminderLeadDays: 7 };
  (prisma.lifeReminder.findFirst as jest.Mock).mockResolvedValueOnce(record);
  (prisma.lifeReminder.update as jest.Mock).mockResolvedValueOnce(record);
  await updateReminder('org', 'rem', { title: 'Renamed' });
  const write = jest.mocked(prisma.lifeReminder.update).mock.calls[0][0];
  expect(write.where).toEqual({ organizationId: 'org', id: 'rem', updatedAt: record.updatedAt });
  expect(write.data.reminderDate).toEqual(record.reminderDate);
  expect(write.data.updatedAt).toBeInstanceOf(Date);
  expect(Number(write.data.updatedAt)).toBeGreaterThan(record.updatedAt.getTime());
});

test('partial preference replacement is rejected and new reminders never infer email consent', () => {
  expect(NotificationPreferencesSchema.safeParse({}).success).toBe(false);
  expect(NotificationPreferencesSchema.safeParse({ inApp: false }).success).toBe(false);
  for (const channels of [undefined, { inApp: true }]) {
    const data = CreateReminderInputSchema.parse({ title: 'Synthetic', dueDate: date, channels });
    expect(data.channels.email).toBe(false);
  }
});
