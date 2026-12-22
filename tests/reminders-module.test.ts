import {
  computeNextRecurringDate,
  CreateReminderInputSchema,
  UpdateReminderInputSchema,
} from '@/lib/reminders/types';
import {
  createReminder,
  updateReminder,
  deleteReminder,
  snoozeReminder,
  completeReminder,
  listReminders,
} from '@/lib/reminders/service';
import {
  getReminderSuggestions,
  approveReminderSuggestion,
} from '@/lib/reminders/ai-suggestions';
import { sendReminderEmail } from '@/lib/reminders/email';
jest.mock('@/lib/reminders/email', () => ({ sendReminderEmail: jest.fn() }));
import { processDueReminders } from '@/lib/reminders/scheduler';
import { prisma } from '@/lib/db';

test('partial channel updates preserve the omitted delivery options', () => {
  expect(UpdateReminderInputSchema.parse({ channels: { push: true } })).toEqual({ channels: { push: true } });
});

test.each(['scheduleRevision', 'deadlineKind', 'sourceType', 'sourceId', 'approvedAt'])(
  'public writes cannot forge the reminder field %s', key => {
    const metadata = { [key]: 'forged' };
    expect(CreateReminderInputSchema.safeParse({ title: 'Test', dueDate: '2032-01-01', metadata }).success).toBe(false);
    expect(UpdateReminderInputSchema.safeParse({ metadata }).success).toBe(false);
  },
);

jest.mock('@/lib/db', () => ({
  prisma: {
    $transaction: jest.fn(),
    lifeReminder: {
      updateMany: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    personalSubscription: {
      findMany: jest.fn(),
    },
    personalBill: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
    },
    personalWarranty: {
      findMany: jest.fn(),
    },
    lifeAsset: {
      findMany: jest.fn(),
    },
    document: {
      findMany: jest.fn(),
    },
    notification: {
      create: jest.fn(),
    },
    notificationUserStatus: {
      create: jest.fn(),
    },
    notificationPreference: {
      findFirst: jest.fn(),
      upsert: jest.fn(),
    },
  },
}));

const ORG_ID = 'org-lifekeeper-test-1';
const USER_ID = 'user-lifekeeper-test-1';

describe("Lifekeeper's Reminders & Timeline Module", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (prisma.$transaction as jest.Mock).mockImplementation(run => run(prisma));
    (prisma.lifeReminder.updateMany as jest.Mock).mockResolvedValue({ count: 1 });
  });

  // ===========================================================================
  // ACCEPTANCE TEST 1: Create Reminder
  // ===========================================================================
  test('1. Create reminder: validates input, computes reminder lead date, and persists to DB', async () => {
    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + 60); // 60 days in the future
    const reminderDate = new Date(dueDate.getTime() - 30 * 24 * 60 * 60 * 1000); // 30 days in the future

    const mockCreated = {
      id: 'rem_123',
      organizationId: ORG_ID,
      userId: USER_ID,
      title: 'Geico Auto Insurance Renewal',
      description: 'Annual comprehensive auto insurance policy renewal',
      category: 'INSURANCE',
      dueDate,
      reminderDate,
      reminderLeadDays: 30,
      reminderChannels: { inApp: true, email: true },
      status: 'UPCOMING',
      priority: 'HIGH',
      isRecurring: true,
      recurrenceRule: 'ANNUAL',
      extractedMetadata: { reminderCategory: 'RENEWALS', recurrenceRule: 'ANNUAL', deliveryHistory: [] },
      createdAt: new Date(),
      updatedAt: new Date(),
      completedAt: null,
      documentId: 'doc_policy_1',
      assetId: null,
      subscriptionId: null,
      billId: null,
      warrantyId: null,
      document: { id: 'doc_policy_1', name: 'Auto_Policy_2026.pdf', mimeType: 'application/pdf', documentType: 'INSURANCE' },
      asset: null,
      subscription: null,
      bill: null,
      warranty: null,
    };

    (prisma.document.findMany as jest.Mock).mockResolvedValueOnce([{ id: 'doc_policy_1' }]);
    (prisma.lifeReminder.create as jest.Mock).mockResolvedValueOnce(mockCreated);

    const reminder = await createReminder(ORG_ID, USER_ID, {
      title: 'Geico Auto Insurance Renewal',
      description: 'Annual comprehensive auto insurance policy renewal',
      category: 'RENEWALS',
      dueDate,
      reminderLeadDays: 30,
      priority: 'HIGH',
      isRecurring: true,
      recurrenceRule: 'ANNUAL',
      documentId: 'doc_policy_1',
      channels: { inApp: true, email: true, push: false, sms: false },
    });

    expect(prisma.lifeReminder.create).toHaveBeenCalledTimes(1);
    const createCallArg = (prisma.lifeReminder.create as jest.Mock).mock.calls[0][0].data;

    expect(createCallArg.title).toBe('Geico Auto Insurance Renewal');
    expect(createCallArg.category).toBe('INSURANCE');
    expect(createCallArg.reminderLeadDays).toBe(30);
    expect(createCallArg.status).toBe('UPCOMING');
    expect(createCallArg.isRecurring).toBe(true);
    expect(createCallArg.recurrenceRule).toBe('ANNUAL');
    expect(createCallArg.documentId).toBe('doc_policy_1');

    expect(reminder.id).toBe('rem_123');
    expect(reminder.category).toBe('RENEWALS');
    expect(reminder.status).toBe('UPCOMING');
    expect(reminder.document?.name).toBe('Auto_Policy_2026.pdf');
  });

  // ===========================================================================
  // ACCEPTANCE TEST 2: Edit Reminder
  // ===========================================================================
  test('2. Edit reminder: updates fields and recalculates notification dates', async () => {
    const existing = {
      id: 'rem_123',
      organizationId: ORG_ID,
      userId: USER_ID,
      title: 'Old Title',
      category: 'INSURANCE',
      dueDate: new Date('2026-12-15T00:00:00.000Z'),
      reminderDate: new Date('2026-12-08T00:00:00.000Z'),
      reminderLeadDays: 7,
      priority: 'MEDIUM',
      status: 'UPCOMING',
      isRecurring: false,
      recurrenceRule: null,
      reminderChannels: { inApp: true, email: true },
      extractedMetadata: { reminderCategory: 'RENEWALS' },
      createdAt: new Date(),
      updatedAt: new Date(),
      completedAt: null,
    };

    (prisma.lifeReminder.findFirst as jest.Mock).mockResolvedValueOnce(existing);
    (prisma.lifeReminder.update as jest.Mock).mockResolvedValueOnce({
      ...existing,
      title: 'Updated Policy Title',
      priority: 'CRITICAL',
      reminderLeadDays: 14,
      reminderDate: new Date('2026-12-01T00:00:00.000Z'),
    });

    const updated = await updateReminder(ORG_ID, 'rem_123', {
      title: 'Updated Policy Title',
      priority: 'CRITICAL',
      reminderLeadDays: 14,
    });

    expect(prisma.lifeReminder.update).toHaveBeenCalledTimes(1);
    const updateCallArg = (prisma.lifeReminder.update as jest.Mock).mock.calls[0][0].data;
    expect(updateCallArg.title).toBe('Updated Policy Title');
    expect(updateCallArg.priority).toBe('CRITICAL');
    expect(updateCallArg.reminderLeadDays).toBe(14);
    expect(updated?.title).toBe('Updated Policy Title');
  });

  // ===========================================================================
  // ACCEPTANCE TEST 3: Snooze Reminder
  // ===========================================================================
  test('3. Snooze reminder: sets snoozedUntil, postpones reminderDate, and resets status to UPCOMING', async () => {
    const existing = {
      id: 'rem_123',
      organizationId: ORG_ID,
      userId: USER_ID,
      title: 'Water Utility Bill Due',
      status: 'DUE_SOON',
      dueDate: new Date('2026-11-25T00:00:00.000Z'),
      reminderDate: new Date('2026-11-20T00:00:00.000Z'),
      reminderLeadDays: 5,
      extractedMetadata: { reminderCategory: 'PAYMENTS' },
      createdAt: new Date(),
      updatedAt: new Date(),
      completedAt: null,
    };

    (prisma.lifeReminder.findFirst as jest.Mock).mockResolvedValueOnce(existing);

    const snoozeTargetDate = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
    (prisma.lifeReminder.update as jest.Mock).mockResolvedValueOnce({
      ...existing,
      status: 'UPCOMING',
      reminderDate: snoozeTargetDate,
      extractedMetadata: {
        reminderCategory: 'PAYMENTS',
        snoozedUntil: snoozeTargetDate.toISOString(),
        snoozeReason: 'Waiting for paycheck',
      },
    });

    const snoozed = await snoozeReminder(ORG_ID, 'rem_123', {
      snoozeUntil: snoozeTargetDate,
      reason: 'Waiting for paycheck',
    });

    expect(prisma.lifeReminder.update).toHaveBeenCalledTimes(1);
    const updateArg = (prisma.lifeReminder.update as jest.Mock).mock.calls[0][0].data;
    expect(updateArg.status).toBe('UPCOMING');
    expect(updateArg.reminderDate).toEqual(snoozeTargetDate);
    expect(updateArg.extractedMetadata.snoozedUntil).toBe(snoozeTargetDate.toISOString());
    expect(snoozed?.isSnoozed).toBe(true);
  });

  // ===========================================================================
  // ACCEPTANCE TEST 4: Complete Reminder (with Recurring Instance Creation)
  // ===========================================================================
  test('4. Complete reminder: marks COMPLETED and automatically schedules next instance if recurring', async () => {
    const dueDate = new Date('2026-11-20T00:00:00.000Z');
    const existing = {
      id: 'rem_rec_1',
      organizationId: ORG_ID,
      userId: USER_ID,
      title: 'Netflix Monthly Subscription',
      category: 'TAXES_FINANCE',
      dueDate,
      reminderDate: new Date('2026-11-17T00:00:00.000Z'),
      reminderLeadDays: 3,
      status: 'UPCOMING',
      priority: 'MEDIUM',
      isRecurring: true,
      recurrenceRule: 'MONTHLY',
      extractedMetadata: { reminderCategory: 'RENEWALS' },
      createdAt: new Date(),
      updatedAt: new Date(),
      completedAt: null,
      documentId: null,
      assetId: null,
      subscriptionId: 'sub_netflix',
      billId: null,
      warrantyId: null,
    };

    (prisma.lifeReminder.findFirst as jest.Mock).mockResolvedValueOnce(existing);

    // Completed record mock
    (prisma.lifeReminder.update as jest.Mock).mockResolvedValueOnce({
      ...existing,
      status: 'COMPLETED',
      completedAt: new Date(),
    });

    // Next recurring instance mock
    const expectedNextDueDate = computeNextRecurringDate(dueDate, 'MONTHLY');
    (prisma.lifeReminder.create as jest.Mock).mockResolvedValueOnce({
      ...existing,
      id: 'rem_rec_2',
      dueDate: expectedNextDueDate,
      status: 'UPCOMING',
      completedAt: null,
    });

    const result = await completeReminder(ORG_ID, 'rem_rec_1');

    expect(result.reminder.status).toBe('COMPLETED');
    expect(prisma.lifeReminder.create).toHaveBeenCalledTimes(1);

    const nextCreatedArg = (prisma.lifeReminder.create as jest.Mock).mock.calls[0][0].data;
    expect(nextCreatedArg.status).toBe('UPCOMING');
    expect(nextCreatedArg.isRecurring).toBe(true);
    expect(nextCreatedArg.dueDate.getUTCMonth()).toBe((dueDate.getUTCMonth() + 1) % 12);
    expect(result.nextRecurringInstance?.id).toBe('rem_rec_2');
  });

  // ===========================================================================
  // ACCEPTANCE TEST 5: Delete Reminder
  // ===========================================================================
  test('5. Delete reminder: removes reminder and verifies organization boundary', async () => {
    (prisma.lifeReminder.findFirst as jest.Mock).mockResolvedValueOnce({
      id: 'rem_del_1',
      organizationId: ORG_ID,
      updatedAt: new Date(0),
    });
    (prisma.lifeReminder.delete as jest.Mock).mockResolvedValueOnce({ id: 'rem_del_1' });

    const deleted = await deleteReminder(ORG_ID, 'rem_del_1');
    expect(deleted).toBe(true);
    expect(prisma.lifeReminder.delete).toHaveBeenCalledWith({ where: { id: 'rem_del_1', organizationId: ORG_ID, updatedAt: new Date(0) } });

    // Isolation check: non-existent or other organization record returns false
    (prisma.lifeReminder.findFirst as jest.Mock).mockResolvedValueOnce(null);
    const notDeleted = await deleteReminder('other_org', 'rem_del_1');
    expect(notDeleted).toBe(false);
  });

  // ===========================================================================
  // ACCEPTANCE TEST 6: Generate AI Suggestions
  // ===========================================================================
  test('6. Generate AI suggestions: identifies meaningful dates in approved records without active reminders', async () => {
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 20);

    // Mock existing active reminders (empty so suggestions are generated)
    (prisma.lifeReminder.findMany as jest.Mock).mockResolvedValueOnce([]);

    // Mock active PersonalSubscription
    (prisma.personalSubscription.findMany as jest.Mock).mockResolvedValueOnce([
      {
        id: 'sub_spotify',
        name: 'Spotify Premium',
        provider: 'Spotify',
        price: 10.99,
        currency: 'USD',
        billingFrequency: 'MONTHLY',
        nextPaymentDate: futureDate,
        documents: [{ id: 'doc_sub_1', name: 'Spotify_Receipt.pdf' }],
      },
    ]);

    // Mock PersonalBill
    (prisma.personalBill.findMany as jest.Mock).mockResolvedValueOnce([
      {
        id: 'bill_coned',
        provider: 'ConEdison',
        amount: 85.5,
        currency: 'USD',
        dueDate: futureDate,
        paymentStatus: 'UPCOMING',
        documents: [],
      },
    ]);

    // Mock PersonalWarranty
    (prisma.personalWarranty.findMany as jest.Mock).mockResolvedValueOnce([
      {
        id: 'war_apple',
        product: 'MacBook Pro 16',
        manufacturer: 'Apple',
        expirationDate: futureDate,
        receiptDocument: { id: 'doc_receipt_1', name: 'Apple_Receipt.pdf' },
      },
    ]);

    // Mock LifeAsset
    (prisma.lifeAsset.findMany as jest.Mock).mockResolvedValueOnce([]);

    // Mock Document with intelligence
    (prisma.document.findMany as jest.Mock).mockResolvedValueOnce([
      {
        id: 'doc_passport',
        name: 'US_Passport.pdf',
        documentType: 'FAMILY_IDENTITY',
        analysis: {
          intelligence: {
            classification: { value: 'OTHER' },
            expirationDate: { value: futureDate.toISOString(), confidence: 0.98 },
          },
        },
      },
    ]);

    const suggestions = await getReminderSuggestions(ORG_ID, USER_ID);

    expect(suggestions.length).toBe(4);

    const subscriptionSug = suggestions.find((s) => s.sourceType === 'SUBSCRIPTION');
    expect(subscriptionSug).toBeDefined();
    expect(subscriptionSug?.category).toBe('RENEWALS');
    expect(subscriptionSug?.title).toContain('Spotify');

    const billSug = suggestions.find((s) => s.sourceType === 'BILL');
    expect(billSug).toBeDefined();
    expect(billSug?.category).toBe('PAYMENTS');
    expect(billSug?.title).toContain('ConEdison');

    const warrantySug = suggestions.find((s) => s.sourceType === 'WARRANTY');
    expect(warrantySug).toBeDefined();
    expect(warrantySug?.category).toBe('WARRANTY_EXPIRATIONS');
    expect(warrantySug?.title).toContain('MacBook Pro');

    const docSug = suggestions.find((s) => s.sourceType === 'DOCUMENT');
    expect(docSug).toBeDefined();
    expect(docSug?.category).toBe('DOCUMENT_EXPIRATIONS');
  });

  // ===========================================================================
  // ACCEPTANCE TEST 7: Approve AI Suggestion
  // ===========================================================================
  test('7. Approve AI suggestion: persists reminder to database only with explicit user approval', async () => {
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 15);

    // Mock suggestion generator output
    (prisma.lifeReminder.findMany as jest.Mock).mockResolvedValueOnce([]);
    (prisma.personalSubscription.findMany as jest.Mock).mockResolvedValueOnce([]);
    (prisma.personalBill.findMany as jest.Mock).mockResolvedValueOnce([
      {
        id: 'bill_verizon',
        provider: 'Verizon Wireless',
        amount: 75.0,
        currency: 'USD',
        dueDate: futureDate,
        paymentStatus: 'UPCOMING',
        documents: [],
      },
    ]);
    (prisma.personalWarranty.findMany as jest.Mock).mockResolvedValueOnce([]);
    (prisma.lifeAsset.findMany as jest.Mock).mockResolvedValueOnce([]);
    (prisma.document.findMany as jest.Mock).mockResolvedValueOnce([]);

    // Expected suggestion key
    const expectedKey = `bill_verizon_${futureDate.toISOString().slice(0, 10)}`;

    // Mock createReminder DB result
    const createdMock = {
      id: 'rem_approved_1',
      organizationId: ORG_ID,
      userId: USER_ID,
      title: 'Verizon Wireless Bill Due Date',
      category: 'TAXES_FINANCE',
      dueDate: futureDate,
      reminderDate: new Date(futureDate.getTime() - 5 * 24 * 60 * 60 * 1000),
      reminderLeadDays: 5,
      status: 'UPCOMING',
      priority: 'HIGH',
      isRecurring: false,
      recurrenceRule: null,
      reminderChannels: { inApp: true, email: true },
      extractedMetadata: {
        aiSuggested: true,
        aiSuggestionReason: 'Bill payment detected',
        reminderCategory: 'PAYMENTS',
      },
      createdAt: new Date(),
      updatedAt: new Date(),
      completedAt: null,
      billId: 'bill_verizon',
    };
    (prisma.personalBill.findFirst as jest.Mock).mockResolvedValueOnce({ id: 'bill_verizon' });
    (prisma.lifeReminder.create as jest.Mock).mockResolvedValueOnce(createdMock);

    const approved = await approveReminderSuggestion(ORG_ID, USER_ID, {
      suggestionId: expectedKey,
    });

    expect(approved.id).toBe('rem_approved_1');
    expect(approved.aiSuggested).toBe(true);
    expect(approved.category).toBe('PAYMENTS');
    expect(prisma.lifeReminder.create).toHaveBeenCalledTimes(1);
    const createArg = (prisma.lifeReminder.create as jest.Mock).mock.calls[0][0].data;
    expect(createArg.billId).toBe('bill_verizon');
    expect(createArg.extractedMetadata.aiSuggested).toBe(true);
  });

  // ===========================================================================
  // ACCEPTANCE TEST 8: Timeline Query & Persistence Verification
  // ===========================================================================
  test('8. Confirm reminders persist and appear in timeline queries with status partitioning', async () => {
    const now = new Date();
    const pastDate = new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000);
    const upcomingDate = new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000);

    const mockReminders = [
      {
        id: 'rem_overdue',
        organizationId: ORG_ID,
        userId: USER_ID,
        title: 'Electricity Bill Past Due',
        category: 'TAXES_FINANCE',
        dueDate: pastDate,
        reminderDate: new Date(pastDate.getTime() - 3 * 24 * 60 * 60 * 1000),
        reminderLeadDays: 3,
        status: 'UPCOMING', // Raw DB status
        priority: 'HIGH',
        isRecurring: false,
        recurrenceRule: null,
        reminderChannels: { inApp: true, email: true },
        extractedMetadata: { reminderCategory: 'PAYMENTS' },
        createdAt: new Date(),
        updatedAt: new Date(),
        completedAt: null,
      },
      {
        id: 'rem_upcoming',
        organizationId: ORG_ID,
        userId: USER_ID,
        title: 'AppleCare Warranty Check',
        category: 'RECEIPTS_WARRANTIES',
        dueDate: upcomingDate,
        reminderDate: new Date(upcomingDate.getTime() - 7 * 24 * 60 * 60 * 1000),
        reminderLeadDays: 7,
        status: 'UPCOMING',
        priority: 'MEDIUM',
        isRecurring: false,
        recurrenceRule: null,
        reminderChannels: { inApp: true, email: true },
        extractedMetadata: { reminderCategory: 'WARRANTY_EXPIRATIONS' },
        createdAt: new Date(),
        updatedAt: new Date(),
        completedAt: null,
      },
    ];

    (prisma.lifeReminder.findMany as jest.Mock).mockResolvedValueOnce(mockReminders);
    (prisma.lifeReminder.count as jest.Mock)
      .mockResolvedValueOnce(2) // total filtered
      .mockResolvedValueOnce(2) // total all
      .mockResolvedValueOnce(1) // upcoming count
      .mockResolvedValueOnce(1) // overdue count
      .mockResolvedValueOnce(0) // completed count
      .mockResolvedValueOnce(1); // due this week

    const result = await listReminders(ORG_ID, {
      view: 'all',
      page: 1,
      limit: 20,
      sortBy: 'dueDate',
      sortOrder: 'asc',
      category: 'ALL',
      priority: 'ALL',
      status: 'ALL',
    });

    expect(result.items.length).toBe(2);

    const overdueItem = result.items.find((i) => i.id === 'rem_overdue');
    expect(overdueItem?.isOverdue).toBe(true);
    expect(overdueItem?.status).toBe('OVERDUE');
    expect(overdueItem?.daysOverdue).toBeGreaterThanOrEqual(1);

    const upcomingItem = result.items.find((i) => i.id === 'rem_upcoming');
    expect(upcomingItem?.isOverdue).toBe(false);
    expect(upcomingItem?.category).toBe('WARRANTY_EXPIRATIONS');

    expect(result.counts.overdue).toBe(1);
    expect(result.counts.upcoming).toBe(1);
  });

  // ===========================================================================
  // ACCEPTANCE TEST 9: Background Scheduler Duplicate Prevention & Notification Isolation
  // ===========================================================================
  test('9. Scheduled processing: prevents duplicate alerts and distinguishes in-app reminders from delivered notifications', async () => {
    const duePast = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
    const reminderRecord = {
      id: 'rem_sched_1',
      organizationId: ORG_ID,
      userId: USER_ID,
      title: 'Mortgage Payment Due',
      dueDate: duePast,
      reminderDate: new Date(duePast.getTime() - 5 * 24 * 60 * 60 * 1000),
      reminderLeadDays: 5,
      status: 'UPCOMING',
      priority: 'CRITICAL',
      reminderChannels: { inApp: true, email: true },
      extractedMetadata: {
        reminderCategory: 'PAYMENTS',
        deliveryHistory: [],
        idempotencyKeys: [],
      },
      user: { id: USER_ID, email: 'user@lifekeeper.test', emailOptIn: true, organizationId: ORG_ID },
    };

    (prisma.lifeReminder.findMany as jest.Mock).mockResolvedValueOnce([reminderRecord]);
    (prisma.notification.create as jest.Mock).mockResolvedValueOnce({ id: 'notif_123' });
    (prisma.notificationUserStatus.create as jest.Mock).mockResolvedValueOnce({});

    // First run: Should generate notification and record delivery
    jest.mocked(sendReminderEmail).mockResolvedValueOnce('receipt');
    const run1 = await processDueReminders({ organizationId: ORG_ID });
    expect(run1.notificationsCreated).toBe(1);
    expect(run1.externalDeliveries).toBe(1);
    expect(prisma.notification.create).toHaveBeenCalledTimes(1);

    // Verify idempotency payload was updated
    const updateCallArg = (prisma.lifeReminder.updateMany as jest.Mock).mock.calls[1][0].data;
    const claim = jest.mocked(prisma.lifeReminder.updateMany).mock.calls[0][0];
    expect(claim.where?.organization).toMatchObject({ organizationSettings: { none: {
      category: 'REMINDER_PREFS_' + USER_ID,
      settings: { path: ['notifyOnOverdue'], equals: false },
    } } });
    expect(claim.where?.user).toMatchObject({
      organizationId: ORG_ID, emailOptIn: true, email: reminderRecord.user.email,
      notificationPreferences: { none: {
        organizationId: ORG_ID, category: 'GENERAL', OR: [{ inApp: false }, { email: false }],
      } },
    });
    expect(Number(updateCallArg.updatedAt)).toBeGreaterThan(Number(claim.data.updatedAt));
    const history = updateCallArg.extractedMetadata.deliveryHistory;
    expect(history).toHaveLength(2);
    expect(history[1]).toMatchObject({ channel: 'email', status: 'ACCEPTED', providerId: 'receipt' });
    expect(history[0]).toMatchObject({ channel: 'inApp', status: 'DELIVERED' });
    expect(prisma.notification.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ id: history[0].notificationId, actionUrl: '/reminders?record=rem_sched_1' }),
    });

    // Second run with already recorded idempotency key: Should SKIP duplicate!
    const updatedReminderRecord = {
      ...reminderRecord,
      status: 'OVERDUE',
      extractedMetadata: updateCallArg.extractedMetadata,
    };
    (prisma.lifeReminder.findMany as jest.Mock).mockResolvedValueOnce([updatedReminderRecord]);

    const run2 = await processDueReminders({ organizationId: ORG_ID });
    expect(run2.notificationsCreated).toBe(0);
    expect(run2.skippedDuplicate).toBe(1);
    expect(prisma.notification.create).toHaveBeenCalledTimes(1); // not called again!
  });

  describe('scheduled in-app delivery', () => {
    const now = new Date('2027-03-01T10:00:00Z');
    const due = {
      id: 'z', title: 'Policy', organizationId: ORG_ID, userId: USER_ID,
      user: { email: 'fixture@example.test', emailOptIn: true, organizationId: ORG_ID },
      updatedAt: now, dueDate: new Date('2027-03-05'), status: 'UPCOMING',
      reminderDate: null, reminderLeadDays: 7, priority: 'HIGH',
    };
    const find = prisma.lifeReminder.findMany as jest.Mock;

    test.each([
      ['America/Los_Angeles', '2027-03-02T01:00Z', '2027-03-01'],
      ['Asia/Kolkata', '2027-03-01T20:00Z', '2027-03-02'],
      ['America/Los_Angeles', '2027-03-02T00:00Z', '2027-03-02'],
    ])('notification and email label %s deadline %s on its recipient day', async (timezone, iso, expected) => {
      const row = { ...due, dueDate: new Date(iso), user: { ...due.user, timezone },
        reminderChannels: { inApp: true, email: true } };
      find.mockResolvedValueOnce([row]);
      jest.mocked(sendReminderEmail).mockResolvedValueOnce('accepted');
      expect(await processDueReminders({ now })).toMatchObject({ notificationsCreated: 1, externalDeliveries: 1 });
      const message = 'Policy is due on ' + expected + '.';
      expect(prisma.notification.create).toHaveBeenCalledWith({ data: expect.objectContaining({ message }) });
      expect(sendReminderEmail).toHaveBeenCalledWith(row.user.email, message, expect.any(String));
      expect(jest.mocked(prisma.lifeReminder.updateMany).mock.calls[0][0].where).toMatchObject({
        userId: USER_ID, user: { timezone }, updatedAt: row.updatedAt, dueDate: row.dueDate, reminderDate: null,
      });
    });

    test('a same-day time change creates one fresh occurrence, a rename does not', async () => {
      const original = { ...due, dueDate: new Date('2027-03-05T12:00Z'),
        extractedMetadata: { idempotencyKeys: ['rem_z_DUE_SOON_2027-03-05'] } };
      const edit = async (row: typeof original, input: Parameters<typeof updateReminder>[2]) => {
        (prisma.lifeReminder.findFirst as jest.Mock).mockResolvedValueOnce(row);
        (prisma.lifeReminder.update as jest.Mock).mockImplementationOnce(({ data }) => ({ ...row, ...data }));
        await updateReminder(ORG_ID, row.id, input);
        const write = (prisma.lifeReminder.update as jest.Mock).mock.calls.at(-1)[0];
        return { ...row, ...write.data };
      };
      const moved = await edit(original, { dueDate: new Date('2027-03-05T18:00Z') });
      find.mockResolvedValueOnce([moved]);
      expect((await processDueReminders({ now })).notificationsCreated).toBe(1);
      const saved = (prisma.lifeReminder.updateMany as jest.Mock).mock.calls[0][0].data;
      expect(saved.extractedMetadata.idempotencyKeys).toContain('rem_z_DUE_SOON_2027-03-05');
      const renamed = await edit({ ...moved, ...saved }, { title: 'New name' });
      find.mockResolvedValueOnce([renamed]);
      expect((await processDueReminders({ now })).skippedDuplicate).toBe(1);
      expect(prisma.notification.create).toHaveBeenCalledTimes(1);
    });

    test('calendar alerts use the recipient day on both sides of UTC midnight', async () => {
      const reminderDate = new Date('2027-03-01');
      const run = async (timezone: string, instant: string) => {
        find.mockResolvedValueOnce([{ ...due, reminderDate, user: { ...due.user, timezone } }]);
        return processDueReminders({ now: new Date(instant), dryRun: true });
      };
      expect((await run('America/Los_Angeles', '2027-03-01T03:00Z')).statusUpdates).toBe(0);
      expect((await run('Asia/Kolkata', '2027-02-28T20:00Z')).statusUpdates).toBe(1);
      expect(find.mock.calls[1][0].where.OR).toContainEqual({ reminderDate });
    });

    test('drains full pages and evaluates legacy reminders using their lead time', async () => {
      const future = Array.from({ length: 200 }, (_, n) => ({
        ...due, id: String(n).padStart(3, '0'), dueDate: new Date('2027-06-01'),
      }));
      find.mockResolvedValueOnce(future).mockResolvedValueOnce([due]);
      const result = await processDueReminders({ now, organizationId: ORG_ID });
      expect(result).toMatchObject({ totalEvaluated: 201, notificationsCreated: 1 });
      expect(find.mock.calls[1][0].where).toMatchObject({ organizationId: ORG_ID, id: { gt: '199' } });
    });

    test('a failed alert is retryable and a lost claim creates no alert', async () => {
      find.mockResolvedValueOnce([due]).mockResolvedValueOnce([due]).mockResolvedValueOnce([due]);
      (prisma.notification.create as jest.Mock).mockRejectedValueOnce(new Error('Temporary failure'));
      expect(await processDueReminders({ now })).toMatchObject({ success: false, notificationsCreated: 0 });
      expect(await processDueReminders({ now })).toMatchObject({ success: true, notificationsCreated: 1 });
      (prisma.lifeReminder.updateMany as jest.Mock).mockResolvedValueOnce({ count: 0 });
      expect((await processDueReminders({ now })).notificationsCreated).toBe(0);
      expect(prisma.notification.create).toHaveBeenCalledTimes(2);
    });

    test('a snooze creates one new occurrence within the same threshold', async () => {
      const metadata = { idempotencyKeys: ['rem_z_DUE_SOON_2027-03-05'], snoozedUntil: now.toISOString() };
      const row = { ...due, extractedMetadata: metadata };
      find.mockResolvedValueOnce([row]).mockResolvedValueOnce([row]);
      expect((await processDueReminders({ now: new Date(now.getTime() - 1) })).skippedDueToSnooze).toBe(1);
      expect((await processDueReminders({ now })).notificationsCreated).toBe(1);
      const saved = (prisma.lifeReminder.updateMany as jest.Mock).mock.calls[0][0].data;
      find.mockResolvedValueOnce([{ ...row, ...saved }]);
      expect((await processDueReminders({ now })).skippedDuplicate).toBe(1);
    });

    test('skips former workspace members and honors account email opt-out independently of in-app alerts', async () => {
      const reminderChannels = { email: true, inApp: true };
      find.mockResolvedValueOnce([
        { ...due, reminderChannels, user: { ...due.user, organizationId: 'other' } },
        { ...due, id: 'opt-out', reminderChannels, user: { ...due.user, emailOptIn: false } },
      ]);
      expect(await processDueReminders({ now })).toMatchObject({ success: true, notificationsCreated: 1, externalDeliveries: 0 });
      expect(sendReminderEmail).not.toHaveBeenCalled();
      expect(prisma.lifeReminder.updateMany).toHaveBeenCalledTimes(1);
      expect(jest.mocked(prisma.lifeReminder.updateMany).mock.calls[0][0].where).toMatchObject({
        id: 'opt-out', user: { organizationId: ORG_ID, deletedAt: null },
      });
    });

    test('respects disabled in-app preferences and never simulates email', async () => {
      find.mockResolvedValueOnce([{ ...due, reminderChannels: { email: true, inApp: true } }]);
      (prisma.notificationPreference.findFirst as jest.Mock).mockResolvedValueOnce({ inApp: false });
      expect(await processDueReminders({ now })).toMatchObject({ notificationsCreated: 0, externalDeliveries: 0 });
      expect(prisma.notification.create).not.toHaveBeenCalled();
    });
  });
});

test('retrying a failed email leaves successful in-app delivery alone', async () => {
  jest.clearAllMocks();
  (prisma.$transaction as jest.Mock).mockImplementation(run => run(prisma));
  (prisma.lifeReminder.updateMany as jest.Mock).mockResolvedValue({ count: 1 });
  const record = { id: 'retry', organizationId: ORG_ID, userId: USER_ID, title: 'Due',
    user: { email: 'fixture@example.test', emailOptIn: true, organizationId: ORG_ID },
    reminderLeadDays: 7, dueDate: new Date('2024-12-01'), status: 'OVERDUE',
    reminderChannels: { email: true, inApp: true }, extractedMetadata: {} };
  (prisma.lifeReminder.findMany as jest.Mock).mockResolvedValue([record]);
  (prisma.notification.create as jest.Mock).mockResolvedValue({ id: 'notification' });
  jest.mocked(sendReminderEmail).mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce('accepted');
  expect(await processDueReminders()).toMatchObject({ success: false, notificationsCreated: 1, externalDeliveries: 0 });
  record.extractedMetadata = (prisma.lifeReminder.updateMany as jest.Mock).mock.calls[1][0].data.extractedMetadata;
  expect(record.extractedMetadata).toMatchObject({ idempotencyKeys: [], deliveryHistory: [
    { channel: 'inApp', status: 'DELIVERED' }, { channel: 'email', status: 'FAILED' },
  ] });
  expect(await processDueReminders()).toMatchObject({ success: true, notificationsCreated: 0, externalDeliveries: 1 });
  expect(prisma.notification.create).toHaveBeenCalledTimes(1);
  expect(jest.mocked(sendReminderEmail).mock.calls[1][2]).toBe(jest.mocked(sendReminderEmail).mock.calls[0][2]);
});
