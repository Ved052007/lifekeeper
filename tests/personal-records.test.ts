import {
  CreateSubscriptionSchema,
  UpdateSubscriptionSchema,
  CreateBillSchema,
  UpdateBillSchema,
  CreateWarrantySchema,
  UpdateWarrantySchema,
  CreateAssetSchema,
  UpdateAssetSchema,
  CreateImportantDateSchema,
  UpdateImportantDateSchema,
  ConvertDocumentToRecordSchema,
  normalizeMonthlyCost,
  computeWarrantyExpiration,
  computeReminderDate,
  formatRecordCurrency,
  suggestRecordTypeForDocument,
  buildRecordDraftFromIntelligence,
  parsePaginationParams,
} from '@/lib/records/schemas';
import {
  listSubscriptions,
  createSubscription,
  updateSubscription,
  deleteSubscription,
  listBills,
  createBill,
  updateBill,
  deleteBill,
  listWarranties,
  createWarranty,
  updateWarranty,
  deleteWarranty,
  listAssets,
  createAsset,
  updateAsset,
  deleteAsset,
  listImportantDates,
  createImportantDate,
  updateImportantDate,
  deleteImportantDate,
  verifyTenantDocuments,
} from '@/lib/records/service';
import { convertApprovedDocumentToRecord } from '@/lib/records/convert-document';
import { prisma } from '@/lib/db';

jest.mock('@/lib/db', () => ({
  prisma: {
    $transaction: jest.fn(),
    document: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    personalSubscription: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    personalBill: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    personalWarranty: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    lifeAsset: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    lifeReminder: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  },
}));

const ORG_ID = 'org-lifekeeper-1';
const USER_ID = 'user-lifekeeper-1';

describe('Lifekeeper Personal Records Module', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Pure Domain Utilities & Schema Validation', () => {
    test('normalizeMonthlyCost converts all billing frequencies accurately', () => {
      expect(normalizeMonthlyCost(120, 'ANNUAL')).toBeCloseTo(10, 2);
      expect(normalizeMonthlyCost(60, 'SEMI_ANNUAL')).toBeCloseTo(10, 2);
      expect(normalizeMonthlyCost(30, 'QUARTERLY')).toBeCloseTo(10, 2);
      expect(normalizeMonthlyCost(15.99, 'MONTHLY')).toBeCloseTo(15.99, 2);
      expect(normalizeMonthlyCost(10, 'WEEKLY')).toBeGreaterThan(40);
      expect(normalizeMonthlyCost(500, 'ONE_TIME')).toBe(0);
    });

    test('computeWarrantyExpiration derives expiration from purchase date and duration text', () => {
      const purchase = new Date('2025-01-15T00:00:00.000Z');
      const exp2Years = computeWarrantyExpiration(purchase, '2 Years Limited Warranty');
      expect(exp2Years?.getUTCFullYear()).toBe(2027);
      expect(exp2Years?.getUTCMonth()).toBe(0);

      const exp18Months = computeWarrantyExpiration(purchase, '18 months');
      expect(exp18Months?.getUTCFullYear()).toBe(2026);
      expect(exp18Months?.getUTCMonth()).toBe(6);

      const exp90Days = computeWarrantyExpiration(purchase, '90 days');
      expect(exp90Days).not.toBeNull();
      expect(exp90Days!.getTime()).toBeGreaterThan(purchase.getTime());

      expect(computeWarrantyExpiration(null, '2 years')).toBeNull();
    });

    test('computeReminderDate offsets due date by lead days', () => {
      const due = new Date('2025-06-15T00:00:00.000Z');
      const reminder = computeReminderDate(due, 7);
      expect(reminder.toISOString().slice(0, 10)).toBe('2025-06-08');
    });

    test('formatRecordCurrency formats amounts with currency codes cleanly', () => {
      expect(formatRecordCurrency(1299.5, 'USD')).toContain('1,299.50');
      expect(formatRecordCurrency(null, 'USD')).toBe('—');
    });

    test('parsePaginationParams enforces bounds and defaults', () => {
      const defaults = parsePaginationParams(new URLSearchParams());
      expect(defaults).toEqual({
        page: 1,
        limit: 20,
        skip: 0,
        search: '',
        sortBy: '',
        sortOrder: 'desc',
      });

      const custom = parsePaginationParams(
        new URLSearchParams('page=3&limit=20&search=apple&sortBy=price&sortOrder=asc')
      );
      expect(custom).toEqual({
        page: 3,
        limit: 20,
        skip: 40,
        search: 'apple',
        sortBy: 'price',
        sortOrder: 'asc',
      });
    });

    test('suggestRecordTypeForDocument and buildRecordDraftFromIntelligence prefill structured drafts', () => {
      const intel: any = {
        classification: { value: 'RECEIPT', confidence: 0.96 },
        vendor: { value: 'Apple Store', confidence: 0.94 },
        issuer: { value: 'Apple Inc.', confidence: 0.92 },
        documentDate: { value: '2025-03-10', confidence: 0.95 },
        amount: { value: 2499.0, confidence: 0.98 },
        currency: { value: 'USD', confidence: 0.99 },
        warrantyDuration: { value: '3 Years AppleCare+', confidence: 0.91 },
        expirationDate: { value: '2028-03-10', confidence: 0.9 },
        summary: 'MacBook Pro 16-inch purchase receipt with AppleCare+ coverage',
      };

      expect(suggestRecordTypeForDocument(intel)).toBe('ASSET');

      const assetDraft = buildRecordDraftFromIntelligence(
        { id: 'doc-laptop-receipt', name: 'MacBook_Pro_Receipt.pdf' },
        intel,
        'ASSET'
      );
      expect(assetDraft.purchasePrice).toBe(2499);
      expect(assetDraft.estimatedValue).toBeUndefined();
      expect(assetDraft.currency).toBe('USD');
      expect(assetDraft.receiptDocumentId).toBe('doc-laptop-receipt');
      expect(assetDraft.createLinkedWarranty).toBe(true);
      expect(assetDraft.warrantyDuration).toBe('3 Years AppleCare+');
    });

    test('Zod schemas validate required fields and reject invalid inputs', () => {
      expect(
        CreateSubscriptionSchema.safeParse({
          name: 'iCloud+ 2TB',
          provider: 'Apple',
          price: '9.99',
          currency: 'usd',
          billingFrequency: 'MONTHLY',
          nextPaymentDate: '2025-05-01',
          documentIds: ['doc-1'],
        }).success
      ).toBe(true);

      expect(CreateSubscriptionSchema.safeParse({ name: '', provider: 'Apple', price: -5 }).success).toBe(false);
      expect(CreateBillSchema.safeParse({ provider: 'ConEd', amount: 140, dueDate: '' }).success).toBe(false);
      expect(CreateWarrantySchema.safeParse({ product: 'MacBook Pro 16"' }).success).toBe(true);
      expect(CreateAssetSchema.safeParse({ name: 'MacBook Pro 16"', purchasePrice: 2499, currency: 'USD' }).success).toBe(true);
      expect(
        CreateImportantDateSchema.safeParse({
          title: 'Renew Passport',
          dueDate: '2026-08-01',
          reminderLeadDays: 30,
        }).success
      ).toBe(true);
    });
  });

  describe('Tenant Security & Relational Ownership Checks', () => {
    test('verifyTenantDocuments rejects documents not owned by caller organization', async () => {
      (prisma.document.findMany as jest.Mock).mockResolvedValue([{ id: 'doc-owned' }]);

      await expect(
        verifyTenantDocuments(ORG_ID, ['doc-owned', 'doc-other-org'])
      ).rejects.toThrow(/not found in your vault/i);
    });
  });

  describe('A. Subscriptions CRUD Workflow (connected to supporting invoices)', () => {
    test('creates, lists, updates, and deletes a document-linked subscription', async () => {
      (prisma.document.findMany as jest.Mock).mockResolvedValue([{ id: 'doc-sub-inv' }]);
      (prisma.personalSubscription.create as jest.Mock).mockResolvedValue({
        id: 'sub-1',
        name: 'Notion Plus',
        provider: 'Notion Labs',
        price: 12,
        currency: 'USD',
        billingFrequency: 'MONTHLY',
        status: 'ACTIVE',
        documents: [{ id: 'doc-sub-inv', name: 'Notion_Invoice.pdf' }],
        importantDates: [],
      });

      const parsedCreate = CreateSubscriptionSchema.parse({
        name: 'Notion Plus',
        provider: 'Notion Labs',
        price: 12,
        currency: 'USD',
        billingFrequency: 'MONTHLY',
        nextPaymentDate: '2025-05-15',
        startDate: '2024-05-15',
        status: 'ACTIVE',
        documentIds: ['doc-sub-inv'],
        notes: 'Personal workspace plan',
      });

      const created = await createSubscription(ORG_ID, USER_ID, parsedCreate);
      expect(created.id).toBe('sub-1');
      expect(created.documents).toHaveLength(1);
      expect(prisma.personalSubscription.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            organizationId: ORG_ID,
            documents: { connect: [{ id: 'doc-sub-inv' }] },
          }),
        })
      );

      // Read (list with search, filter, sort, pagination)
      (prisma.personalSubscription.findMany as jest.Mock).mockResolvedValue([created]);
      (prisma.personalSubscription.count as jest.Mock).mockResolvedValue(1);
      const listed = await listSubscriptions(ORG_ID, {
        search: 'Notion',
        status: 'ACTIVE',
        sortBy: 'price',
        sortOrder: 'desc',
        page: 1,
        limit: 12,
        skip: 0,
      });
      expect(listed.items).toHaveLength(1);
      expect(listed.pagination.total).toBe(1);

      // Update
      (prisma.personalSubscription.findFirst as jest.Mock).mockResolvedValue({ id: 'sub-1' });
      (prisma.personalSubscription.update as jest.Mock).mockResolvedValue({
        ...created,
        price: 15,
        status: 'PAUSED',
      });
      const updated = await updateSubscription(
        ORG_ID,
        'sub-1',
        UpdateSubscriptionSchema.parse({ price: 15, status: 'PAUSED' })
      );
      expect(updated?.status).toBe('PAUSED');
      expect(updated?.price).toBe(15);

      // Delete
      (prisma.personalSubscription.delete as jest.Mock).mockResolvedValue({ id: 'sub-1' });
      const deleted = await deleteSubscription(ORG_ID, 'sub-1');
      expect(deleted).toBe(true);
    });
  });

  describe('B. Bills CRUD Workflow', () => {
    test('creates, lists, marks PAID (setting paidAt), and deletes a bill', async () => {
      (prisma.document.findMany as jest.Mock).mockResolvedValue([{ id: 'doc-bill-1' }]);
      (prisma.personalBill.create as jest.Mock).mockResolvedValue({
        id: 'bill-1',
        provider: 'Pacific Gas & Electric',
        amount: 184.25,
        currency: 'USD',
        dueDate: new Date('2025-05-20'),
        billingFrequency: 'MONTHLY',
        paymentStatus: 'UPCOMING',
        documents: [{ id: 'doc-bill-1', name: 'PGE_May_2025.pdf' }],
      });

      const created = await createBill(
        ORG_ID,
        USER_ID,
        CreateBillSchema.parse({
          provider: 'Pacific Gas & Electric',
          amount: 184.25,
          currency: 'USD',
          dueDate: '2025-05-20',
          billingFrequency: 'MONTHLY',
          paymentStatus: 'UPCOMING',
          documentIds: ['doc-bill-1'],
        })
      );
      expect(created.id).toBe('bill-1');

      (prisma.personalBill.findMany as jest.Mock).mockResolvedValue([created]);
      (prisma.personalBill.count as jest.Mock).mockResolvedValue(1);
      const listed = await listBills(ORG_ID, {
        search: 'Pacific',
        paymentStatus: 'UPCOMING',
        page: 1,
        limit: 12,
        skip: 0,
      });
      expect(listed.items).toHaveLength(1);

      (prisma.personalBill.findFirst as jest.Mock).mockResolvedValue({ id: 'bill-1' });
      (prisma.personalBill.update as jest.Mock).mockResolvedValue({
        ...created,
        paymentStatus: 'PAID',
        paidAt: new Date(),
      });
      const updated = await updateBill(
        ORG_ID,
        'bill-1',
        UpdateBillSchema.parse({ paymentStatus: 'PAID' })
      );
      expect(updated?.paymentStatus).toBe('PAID');
      expect(prisma.personalBill.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            paymentStatus: 'PAID',
            paidAt: expect.any(Date),
          }),
        })
      );

      (prisma.personalBill.delete as jest.Mock).mockResolvedValue({ id: 'bill-1' });
      expect(await deleteBill(ORG_ID, 'bill-1')).toBe(true);
    });
  });

  describe('C. Warranties CRUD Workflow', () => {
    test('auto-computes expiration date from purchase date + duration and links receipt', async () => {
      (prisma.document.findMany as jest.Mock).mockResolvedValue([{ id: 'doc-receipt-1' }]);
      (prisma.personalWarranty.create as jest.Mock).mockImplementation(async ({ data }) => ({
        id: 'war-1',
        ...data,
        receiptDocument: { id: 'doc-receipt-1', name: 'Laptop_Receipt.pdf' },
        assets: [],
      }));

      const created = await createWarranty(
        ORG_ID,
        USER_ID,
        CreateWarrantySchema.parse({
          product: 'MacBook Pro 16" M4',
          manufacturer: 'Apple',
          purchaseDate: '2025-02-01',
          warrantyDuration: '3 Years',
          receiptDocumentId: 'doc-receipt-1',
          notes: 'AppleCare+ accidental damage included',
        })
      );

      expect(created.expirationDate).toBeInstanceOf(Date);
      expect((created.expirationDate as Date).getUTCFullYear()).toBe(2028);
      expect(created.receiptDocumentId).toBe('doc-receipt-1');

      (prisma.personalWarranty.findMany as jest.Mock).mockResolvedValue([created]);
      (prisma.personalWarranty.count as jest.Mock).mockResolvedValue(1);
      const listed = await listWarranties(ORG_ID, {
        search: 'MacBook',
        expiryStatus: 'ALL',
        page: 1,
        limit: 12,
        skip: 0,
      });
      expect(listed.items).toHaveLength(1);

      (prisma.personalWarranty.findFirst as jest.Mock).mockResolvedValue({
        id: 'war-1',
        purchaseDate: new Date('2025-02-01'),
        warrantyDuration: '3 Years',
      });
      (prisma.personalWarranty.update as jest.Mock).mockResolvedValue({
        ...created,
        notes: 'Updated serial number',
      });
      const updated = await updateWarranty(
        ORG_ID,
        'war-1',
        UpdateWarrantySchema.parse({ notes: 'Updated serial number' })
      );
      expect(updated?.notes).toBe('Updated serial number');

      (prisma.personalWarranty.delete as jest.Mock).mockResolvedValue({ id: 'war-1' });
      expect(await deleteWarranty(ORG_ID, 'war-1')).toBe(true);
    });
  });

  describe('D. Assets CRUD Workflow (Laptop connected to Receipt + Warranty)', () => {
    test('creates, reads, updates, and deletes a Laptop asset linked to receipt and warranty', async () => {
      (prisma.document.findMany as jest.Mock).mockResolvedValue([{ id: 'doc-receipt-1' }]);
      (prisma.personalWarranty.findFirst as jest.Mock).mockResolvedValue({ id: 'war-1' });
      (prisma.lifeAsset.create as jest.Mock).mockResolvedValue({
        id: 'asset-laptop-1',
        name: 'MacBook Pro 16"',
        category: 'RECEIPTS_WARRANTIES',
        purchaseDate: new Date('2025-02-01'),
        purchasePrice: 2899,
        currency: 'USD',
        receiptDocumentId: 'doc-receipt-1',
        warrantyId: 'war-1',
        receiptDocument: { id: 'doc-receipt-1', name: 'Laptop_Receipt.pdf' },
        warranty: {
          id: 'war-1',
          product: 'MacBook Pro 16" M4',
          expirationDate: new Date('2028-02-01'),
        },
      });

      const created = await createAsset(
        ORG_ID,
        USER_ID,
        CreateAssetSchema.parse({
          name: 'MacBook Pro 16"',
          category: 'RECEIPTS_WARRANTIES',
          purchaseDate: '2025-02-01',
          purchasePrice: 2899,
          currency: 'USD',
          receiptDocumentId: 'doc-receipt-1',
          warrantyId: 'war-1',
          notes: 'Primary engineering laptop',
        })
      );

      expect(created.receiptDocumentId).toBe('doc-receipt-1');
      expect(created.warrantyId).toBe('war-1');
      expect(created.warranty?.expirationDate).toBeInstanceOf(Date);

      (prisma.lifeAsset.findMany as jest.Mock).mockResolvedValue([created]);
      (prisma.lifeAsset.count as jest.Mock).mockResolvedValue(1);
      const listed = await listAssets(ORG_ID, {
        search: 'MacBook',
        category: 'RECEIPTS_WARRANTIES',
        page: 1,
        limit: 12,
        skip: 0,
      });
      expect(listed.items).toHaveLength(1);

      (prisma.lifeAsset.findFirst as jest.Mock).mockResolvedValue({ id: 'asset-laptop-1' });
      (prisma.lifeAsset.update as jest.Mock).mockResolvedValue({
        ...created,
        estimatedValue: 2600,
      });
      const updated = await updateAsset(
        ORG_ID,
        'asset-laptop-1',
        UpdateAssetSchema.parse({ estimatedValue: 2600 })
      );
      expect(updated?.estimatedValue).toBe(2600);

      (prisma.lifeAsset.delete as jest.Mock).mockResolvedValue({ id: 'asset-laptop-1' });
      expect(await deleteAsset(ORG_ID, 'asset-laptop-1')).toBe(true);
    });
  });

  describe('E. Important Dates CRUD Workflow (connected to Record + Document + Reminder Settings)', () => {
    test('creates, lists, completes, and deletes an Important Date linked to asset and document', async () => {
      (prisma.document.findMany as jest.Mock).mockResolvedValue([{ id: 'doc-receipt-1' }]);
      (prisma.lifeAsset.findFirst as jest.Mock).mockResolvedValue({ id: 'asset-laptop-1' });
      (prisma.lifeReminder.create as jest.Mock).mockImplementation(async ({ data }) => ({
        id: 'date-1',
        ...data,
        document: { id: 'doc-receipt-1', name: 'Laptop_Receipt.pdf' },
        asset: { id: 'asset-laptop-1', name: 'MacBook Pro 16"' },
      }));

      const created = await createImportantDate(
        ORG_ID,
        USER_ID,
        CreateImportantDateSchema.parse({
          title: 'MacBook AppleCare+ Renewal',
          dueDate: '2028-02-01',
          description: 'Review coverage extension before warranty expires',
          category: 'RECEIPTS_WARRANTIES',
          priority: 'HIGH',
          reminderLeadDays: 30,
          isRecurring: false,
          reminderChannels: { inApp: true, email: true },
          documentId: 'doc-receipt-1',
          assetId: 'asset-laptop-1',
        })
      );

      expect(created.id).toBe('date-1');
      expect(created.reminderLeadDays).toBe(30);
      expect(created.documentId).toBe('doc-receipt-1');
      expect(created.assetId).toBe('asset-laptop-1');
      expect((created.reminderDate as Date).toISOString().slice(0, 10)).toBe('2028-01-02');

      (prisma.lifeReminder.findMany as jest.Mock).mockResolvedValue([created]);
      (prisma.lifeReminder.count as jest.Mock).mockResolvedValue(1);
      const listed = await listImportantDates(ORG_ID, {
        status: 'ACTIVE',
        priority: 'HIGH',
        page: 1,
        limit: 12,
        skip: 0,
      });
      expect(listed.items).toHaveLength(1);

      (prisma.lifeReminder.findFirst as jest.Mock).mockResolvedValue({
        id: 'date-1',
        dueDate: new Date('2028-02-01'),
        reminderLeadDays: 30,
        updatedAt: new Date('2027-12-01'),
        extractedMetadata: { idempotencyKeys: ['old'] },
        reminderChannels: { inApp: false, email: true, push: true },
      });
      (prisma.lifeReminder.update as jest.Mock).mockResolvedValue({
        ...created,
        status: 'COMPLETED',
        completedAt: new Date(),
      });
      const updated = await updateImportantDate(
        ORG_ID,
        'date-1',
        UpdateImportantDateSchema.parse({ status: 'COMPLETED' })
      );
      expect(updated?.status).toBe('COMPLETED');
      expect((prisma.lifeReminder.update as jest.Mock).mock.calls.at(-1)[0].data).not.toHaveProperty('reminderDate');

      expect((prisma.lifeReminder.update as jest.Mock).mock.calls.at(-1)[0].data).not.toHaveProperty('reminderChannels');
      await updateImportantDate(ORG_ID, 'date-1', UpdateImportantDateSchema.parse({
        reminderLeadDays: 5, reminderChannels: { inApp: true },
      }));
      const changed = (prisma.lifeReminder.update as jest.Mock).mock.calls.at(-1)[0];
      expect(changed.where).toEqual({ id: 'date-1', organizationId: ORG_ID, updatedAt: new Date('2027-12-01') });
      expect(changed.data.reminderChannels).toEqual({ inApp: true, email: true, push: true });
      expect(changed.data.extractedMetadata).toEqual({
        idempotencyKeys: ['old'], scheduleRevision: changed.data.updatedAt.getTime(),
      });
      (prisma.lifeReminder.delete as jest.Mock).mockResolvedValue({ id: 'date-1' });
      expect(await deleteImportantDate(ORG_ID, 'date-1')).toBe(true);
    });
  });

  describe('AI Integration: Approved Document -> Personal Record Conversion', () => {
    beforeEach(() => {
      (prisma.lifeReminder.findMany as jest.Mock).mockResolvedValue([]);
      jest.mocked(prisma.$transaction).mockImplementation(
        async (operation: (tx: typeof prisma) => Promise<unknown>) => operation(prisma),
      );
    });

    test('STRICTLY BLOCKS conversion if document intelligence has NOT been approved by user', async () => {
      (prisma.document.findFirst as jest.Mock).mockResolvedValue({
        id: 'doc-pending',
        organizationId: ORG_ID,
        workflowStatus: 'REVIEW',
        analysis: {
          intelligence: {
            reviewStatus: 'PENDING_REVIEW',
          },
        },
      });

      const payload = ConvertDocumentToRecordSchema.parse({
        recordType: 'SUBSCRIPTION',
        createImportantDate: true,
        data: {
          name: 'Spotify Family',
          provider: 'Spotify',
          price: 19.99,
          currency: 'USD',
          billingFrequency: 'MONTHLY',
          status: 'ACTIVE',
        },
      });

      await expect(
        convertApprovedDocumentToRecord('doc-pending', ORG_ID, USER_ID, payload)
      ).rejects.toThrow(/must be explicitly reviewed and approved/i);

      expect(prisma.personalSubscription.create).not.toHaveBeenCalled();
    });

    test('converts an APPROVED laptop receipt into Asset + paired Warranty + Important Date linked to source document', async () => {
      (prisma.document.findFirst as jest.Mock).mockResolvedValue({
        id: 'doc-approved-laptop',
        organizationId: ORG_ID,
        workflowStatus: 'APPROVED',
        analysis: {
          intelligence: {
            reviewStatus: 'APPROVED',
            linkedRecords: [],
          },
        },
      });
      (prisma.document.findMany as jest.Mock).mockResolvedValue([{ id: 'doc-approved-laptop' }]);
      (prisma.personalWarranty.create as jest.Mock).mockResolvedValue({
        id: 'war-conv-1',
        product: 'ThinkPad X1 Carbon',
        manufacturer: 'Lenovo',
        expirationDate: new Date('2028-04-01'),
        receiptDocumentId: 'doc-approved-laptop',
      });
      (prisma.personalWarranty.findFirst as jest.Mock).mockResolvedValue({ id: 'war-conv-1' });
      (prisma.lifeAsset.create as jest.Mock).mockResolvedValue({
        id: 'asset-conv-1',
        name: 'ThinkPad X1 Carbon',
        receiptDocumentId: 'doc-approved-laptop',
        warrantyId: 'war-conv-1',
      });
      (prisma.lifeAsset.findFirst as jest.Mock).mockResolvedValue({ id: 'asset-conv-1' });
      (prisma.lifeReminder.create as jest.Mock).mockResolvedValue({
        id: 'date-conv-1',
        title: 'ThinkPad X1 Carbon warranty expires',
        dueDate: new Date('2028-04-01'),
      });
      (prisma.document.update as jest.Mock).mockResolvedValue({ id: 'doc-approved-laptop' });

      const payload = ConvertDocumentToRecordSchema.parse({
        recordType: 'ASSET',
        createImportantDate: true,
        createLinkedWarranty: true,
        data: {
          name: 'ThinkPad X1 Carbon',
          category: 'RECEIPTS_WARRANTIES',
          purchaseDate: '2025-04-01',
          purchasePrice: 1899,
          currency: 'USD',
        },
        warrantyData: {
          product: 'ThinkPad X1 Carbon',
          manufacturer: 'Lenovo',
          purchaseDate: '2025-04-01',
          warrantyDuration: '3 Years',
          expirationDate: '2028-04-01',
        },
      });

      const result = await convertApprovedDocumentToRecord(
        'doc-approved-laptop',
        ORG_ID,
        USER_ID,
        payload
      );

      expect(result.success).toBe(true);
      expect(result.record.id).toBe('asset-conv-1');
      expect(result.createdWarranty?.id).toBe('war-conv-1');
      expect(result.createdImportantDate?.id).toBe('date-conv-1');
      expect(result.linkedRecords).toHaveLength(3);
      expect(result.linkedRecords.map((r: any) => r.type)).toEqual([
        'WARRANTY',
        'ASSET',
        'IMPORTANT_DATE',
      ]);
      // Confirms document intelligence metadata was updated with linkedRecords trace
      expect(prisma.document.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'doc-approved-laptop', organizationId: ORG_ID, deletedAt: null },
          data: expect.objectContaining({
            assetId: 'asset-conv-1',
            analysis: expect.objectContaining({
              intelligence: expect.objectContaining({
                linkedRecords: expect.arrayContaining([
                  expect.objectContaining({ type: 'ASSET', id: 'asset-conv-1' }),
                  expect.objectContaining({ type: 'WARRANTY', id: 'war-conv-1' }),
                  expect.objectContaining({ type: 'IMPORTANT_DATE', id: 'date-conv-1' }),
                ]),
              }),
            }),
          }),
        })
      );
      expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
        isolationLevel: 'Serializable',
        maxWait: 10000,
        timeout: 20000,
      });
      expect(prisma.document.update).toHaveBeenCalledTimes(1);
    });
  });
});

test('invalid record dates cannot roll forward, erase an optional date or imply payment', () => {
  const bill = { provider: 'Fixture', currency: 'EUR', amount: 0, dueDate: '2032-02-29' };
  for (const value of ['2031-02-29', '03/04/2032', '2032-04-31T10:00:00Z', 'invalid']) {
    expect(CreateBillSchema.safeParse({ ...bill, dueDate: value }).success).toBe(false);
    expect(UpdateSubscriptionSchema.safeParse({ nextPaymentDate: value }).success).toBe(false);
  }
  expect(UpdateSubscriptionSchema.parse({ nextPaymentDate: '' }).nextPaymentDate).toBeNull();
  expect(UpdateBillSchema.safeParse({ dueDate: null }).success).toBe(false);
  expect(CreateBillSchema.safeParse({ ...bill, paidAt: bill.dueDate }).success).toBe(false);
  expect(UpdateBillSchema.safeParse({ paymentStatus: 'PAID', paidAt: null }).success).toBe(false);
  expect(UpdateBillSchema.safeParse({ paymentStatus: 'UPCOMING', paidAt: bill.dueDate }).success).toBe(false);
  expect(CreateBillSchema.parse({ ...bill, paymentStatus: 'PAID', paidAt: bill.dueDate }).paidAt).toEqual(new Date(bill.dueDate));
});

test('creation requires the caller to supply currency instead of inventing USD', () => {
  expect(CreateSubscriptionSchema.safeParse({ name: 'Plan', provider: 'Example', price: 10, billingFrequency: 'MONTHLY' }).success).toBe(false);
  expect(CreateBillSchema.safeParse({ provider: 'Power', amount: 10, dueDate: '2030-01-01' }).success).toBe(false);
  expect(CreateAssetSchema.safeParse({ name: 'Camera', purchasePrice: 10 }).success).toBe(false);
});

test('conversion requires explicit currencies and never coerces missing money to zero', () => {
  const data = { provider: 'Fixture', dueDate: '2030-01-01', currency: 'KWD' };
  for (const value of ['', ' ', null, false, [], '1e999', '0x10']) {
    expect(CreateBillSchema.safeParse({ ...data, amount: value }).success).toBe(false);
    expect(UpdateSubscriptionSchema.safeParse({ price: value }).success).toBe(false);
  }
  expect(CreateBillSchema.parse({ ...data, amount: '0' }).amount).toBe(0);
  expect(UpdateAssetSchema.parse({ purchasePrice: null }).purchasePrice).toBeNull();
  expect(UpdateAssetSchema.safeParse({ purchasePrice: '' }).success).toBe(false);
  const bill = { recordType: 'BILL', data: { ...data, amount: '12.345' } };
  expect(ConvertDocumentToRecordSchema.parse(bill)).toMatchObject({ data: { currency: 'KWD', amount: 12.345 } });
  expect(ConvertDocumentToRecordSchema.safeParse({ ...bill, data: { ...bill.data, currency: undefined } }).success).toBe(false);
  expect(ConvertDocumentToRecordSchema.safeParse({ recordType: 'SUBSCRIPTION', data: { name: 'Plan', provider: 'Test', price: 1 } }).success).toBe(false);
  expect(ConvertDocumentToRecordSchema.safeParse({ recordType: 'ASSET', data: { name: 'Item', purchasePrice: 1 } }).success).toBe(false);
});
