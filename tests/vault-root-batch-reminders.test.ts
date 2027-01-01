import { prisma } from '@/lib/db';
import { LifeAssistantOrchestrator } from '@/lib/ai/assistant/orchestrator';
import { resolveRequestedFolderScope } from '@/lib/ai/assistant/tools';
import { confirmAssistantWrite, prepareAssistantWrite } from '@/lib/ai/assistant/write-intents';

jest.mock('@/lib/db', () => {
  const mockPrisma = {
    $queryRaw: jest.fn(async () => []),
    user: { findFirst: jest.fn() },
    folder: { findMany: jest.fn() },
    assistantWriteIntent: {
      create: jest.fn(),
      deleteMany: jest.fn(),
      findFirst: jest.fn(),
      updateMany: jest.fn(),
      update: jest.fn(),
    },
    document: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      count: jest.fn(),
    },
    personalSubscription: { findMany: jest.fn() },
    personalBill: { findMany: jest.fn() },
    personalWarranty: { findMany: jest.fn() },
    lifeAsset: { findMany: jest.fn() },
    lifeReminder: { findMany: jest.fn(), create: jest.fn(), findFirst: jest.fn() },
    $transaction: jest.fn((cb: (tx: unknown) => Promise<unknown>) => cb(mockPrisma)),
  };
  return { prisma: mockPrisma };
});

const CTX = {
  organizationId: 'org-vault-root-1',
  userId: 'user-vault-root-1',
  role: 'OWNER',
};

describe('Vault Root deadline discovery & batch reminder workflows', () => {
  const origGoogleKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  const origGeminiKey = process.env.GEMINI_API_KEY;

  beforeEach(() => {
    jest.clearAllMocks();
    delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    delete process.env.GEMINI_API_KEY;

    (prisma.user.findFirst as jest.Mock).mockResolvedValue({ role: 'OWNER' });
    (prisma.folder.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.personalSubscription.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.personalBill.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.personalWarranty.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.lifeAsset.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.lifeReminder.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.assistantWriteIntent.deleteMany as jest.Mock).mockResolvedValue({ count: 0 });
    (prisma.assistantWriteIntent.create as jest.Mock).mockResolvedValue({
      id: '11111111-1111-4111-8111-111111111111',
    });
  });

  afterEach(() => {
    if (origGoogleKey !== undefined) process.env.GOOGLE_GENERATIVE_AI_API_KEY = origGoogleKey;
    if (origGeminiKey !== undefined) process.env.GEMINI_API_KEY = origGeminiKey;
  });

  test.each([
    ['Find my insurance policy in Vault Root', null],
    ['Find my insurance policy in the root folder', null],
    ['From the root vault, find my insurance policy', null],
    ['Find my insurance policy in the Finance folder', 'finance'],
    ['Find my insurance policy in folder "Finance"', 'finance'],
    ['Find my insurance policy in the Tax (2025) folder', 'tax'],
  ])('finds a passage in 1.pdf without requiring location words for "%s"', async (content, folderId) => {
    (prisma.folder.findMany as jest.Mock).mockResolvedValue([
      { id: 'finance', name: 'Finance' }, { id: 'tax', name: 'Tax (2025)' },
    ]);
    const doc = { id: 'one', name: '1.pdf', folderId, extractedText: 'Home insurance policy. Annual premium USD 840.' };
    (prisma.document.findMany as jest.Mock).mockResolvedValue([doc]);
    const result = await LifeAssistantOrchestrator.process({ context: CTX, messages: [{ role: 'user', content }] });
    expect(result.citations).toEqual([expect.objectContaining({ documentName: '1.pdf', snippet: doc.extractedText })]);
    expect(prisma.document.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ organizationId: CTX.organizationId, folderId }),
    }));
  });

  test('preserves genuine search terms, including words repeated in the location', async () => {
    (prisma.folder.findMany as jest.Mock).mockResolvedValue([{ id: 'i', name: 'Insurance' }]);
    expect(await resolveRequestedFolderScope('Find insurance in the Insurance folder', CTX))
      .toMatchObject({ folderId: 'i', searchQuery: 'Find insurance' });
    expect(await resolveRequestedFolderScope('Find root canal in Vault Root', CTX))
      .toMatchObject({ folderId: null, searchQuery: 'Find root canal' });
    expect(await resolveRequestedFolderScope('Find root canal', CTX))
      .toMatchObject({ isScoped: false, searchQuery: 'Find root canal' });
  });

  test('inherits a folder filter without carrying its name into follow-up evidence', async () => {
    (prisma.folder.findMany as jest.Mock).mockResolvedValue([{ id: 'f', name: 'Finance' }]);
    (prisma.document.findMany as jest.Mock).mockResolvedValue([
      { id: 'one', name: '1.pdf', extractedText: 'Home insurance premium USD 840.' },
    ]);
    const result = await LifeAssistantOrchestrator.process({ context: CTX, messages: [
      { role: 'user', content: 'Find insurance in the Finance folder' },
      { role: 'user', content: 'What about premium?' },
    ] });
    expect(result.citations).toEqual([expect.objectContaining({ documentName: '1.pdf' })]);
    expect(prisma.document.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ folderId: 'f' }),
    }));
  });

  test('an unresolved scope never falls back to a workspace search', async () => {
    (prisma.folder.findMany as jest.Mock).mockResolvedValue([{ id: 'i', name: 'Insurance' }]);
    const result = await LifeAssistantOrchestrator.process({ context: CTX, messages: [
      { role: 'user', content: 'Find insurance in the Missing folder' },
    ] });
    expect(result.modelUsed).toBe('folder-clarification');
    expect(prisma.document.findMany).not.toHaveBeenCalled();
  });

  test('filters Vault Root (folderId: null) and stages a batch reminder approval from random filenames', async () => {
    const updatedAt = new Date('2026-12-01T10:00:00.000Z');
    const rootDocs = [
      {
        id: 'doc-rand-1',
        name: 'scan_9921.pdf',
        folderId: null,
        documentType: 'TAXES_FINANCE',
        mimeType: 'application/pdf',
        summary: 'Monthly electric power utility bill.',
        description: null,
        extractedText: 'City Power Utility\nBalance Due: $128.40\nDue Date: 2027-01-20',
        tags: [],
        processing: { currentStatus: 'COMPLETED' },
        analysis: {
          intelligence: {
            classification: { value: 'BILL' },
            vendor: { value: 'City Power Utility' },
            amount: { value: 128.4 },
            currency: { value: 'USD' },
            dueDate: { value: '2027-01-20' },
          },
        },
        updatedAt,
      },
      {
        id: 'doc-rand-2',
        name: 'IMG_4021.png',
        folderId: null,
        documentType: 'OTHER',
        mimeType: 'image/png',
        summary: 'Fiber internet billing statement.',
        description: null,
        extractedText: 'FiberNet Co Invoice #8812\nAmount Due: 59.00\nPayment due by January 28, 2027',
        tags: [],
        processing: { currentStatus: 'COMPLETED' },
        analysis: {},
        updatedAt,
      },
    ];

    (prisma.document.findMany as jest.Mock).mockResolvedValue(rootDocs);
    (prisma.document.count as jest.Mock).mockResolvedValue(2);
    (prisma.document.findFirst as jest.Mock).mockResolvedValue({ updatedAt, name: 'doc' });

    const res = await LifeAssistantOrchestrator.process({
      messages: [
        { role: 'user', content: 'find bill dues from all vault root and add it to reminders' },
      ],
      context: CTX,
    });

    expect(prisma.document.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          organizationId: CTX.organizationId,
          folderId: null,
        }),
      })
    );

    expect(res.pendingConfirmation).toBeDefined();
    expect(res.pendingConfirmation?.toolName).toBe('create_reminders_batch');
    expect(res.pendingConfirmation?.payload.reminders).toHaveLength(2);
    expect(res.pendingConfirmation?.payload.reminders[0]).toMatchObject({
      documentId: 'doc-rand-1',
      dueDate: '2027-01-20T00:00:00.000Z',
    });
    expect(res.pendingConfirmation?.payload.reminders[1]).toMatchObject({
      documentId: 'doc-rand-2',
      dueDate: '2027-01-28T00:00:00.000Z',
    });
  });

  test('lists all reminders from random-name documents without writing when user only asks a capability/discovery question', async () => {
    const warrantyDoc = [
      {
        id: 'doc-rand-warranty',
        name: 'asdf_scan_7.pdf',
        folderId: null,
        documentType: 'RECEIPTS_WARRANTIES',
        mimeType: 'application/pdf',
        summary: 'Laptop warranty coverage',
        description: null,
        extractedText: 'Expiration Date: 2027-06-15\nSerial: XYZ-99',
        tags: [],
        processing: { currentStatus: 'COMPLETED' },
        analysis: {},
        updatedAt: new Date(),
      },
    ];
    (prisma.document.findMany as jest.Mock).mockResolvedValue(warrantyDoc);
    (prisma.document.count as jest.Mock).mockResolvedValue(1);

    const res = await LifeAssistantOrchestrator.process({
      messages: [
        { role: 'user', content: 'can ai find all reminders from uploaded docs with random name' },
      ],
      context: CTX,
    });

    expect(res.pendingConfirmation).toBeUndefined();
    expect(res.reply).toContain('2027-06-15');
    expect(res.citations.some((c) => c.type === 'document' && c.documentId === 'doc-rand-warranty')).toBe(true);
  });

  test('confirmAssistantWrite atomically creates all batch reminders on user approval', async () => {
    const updatedAt = new Date('2026-12-01T10:00:00.000Z');
    (prisma.document.findFirst as jest.Mock).mockResolvedValue({ updatedAt, name: 'bill.pdf' });

    const batchPayload = {
      reminders: [
        {
          title: 'Pay Water Co',
          dueDate: '2027-02-01T09:00:00.000Z',
          category: 'TAXES_FINANCE',
          priority: 'MEDIUM',
          documentId: 'doc-w1',
          notes: 'From scan_1.pdf',
        },
        {
          title: 'Pay Gas Co',
          dueDate: '2027-02-10T09:00:00.000Z',
          category: 'TAXES_FINANCE',
          priority: 'HIGH',
          documentId: 'doc-g1',
          notes: 'From scan_2.pdf',
        },
      ],
    };

    const prepared = await prepareAssistantWrite(CTX, 'create_reminders_batch', batchPayload);
    expect(prepared.title).toBe('Create 2 Reminders');

    (prisma.assistantWriteIntent.findFirst as jest.Mock).mockResolvedValue({
      id: prepared.id,
      organizationId: CTX.organizationId,
      actorId: CTX.userId,
      operation: 'create_reminders_batch',
      payload: prepared.payload,
      revisions: [
        { kind: 'document', id: 'doc-w1', updatedAt: updatedAt.toISOString() },
        { kind: 'document', id: 'doc-g1', updatedAt: updatedAt.toISOString() },
      ],
      expiresAt: new Date(Date.now() + 60_000),
      consumedAt: null,
      revokedAt: null,
    });
    (prisma.assistantWriteIntent.updateMany as jest.Mock).mockResolvedValue({ count: 1 });
    (prisma.lifeReminder.create as jest.Mock)
      .mockResolvedValueOnce({ id: 'rem-1', title: 'Pay Water Co', dueDate: new Date('2027-02-01T09:00:00.000Z') })
      .mockResolvedValueOnce({ id: 'rem-2', title: 'Pay Gas Co', dueDate: new Date('2027-02-10T09:00:00.000Z') });

    const confirmed = await confirmAssistantWrite(
      CTX,
      prepared.id,
      'create_reminders_batch',
      prepared.payload
    );

    expect(prisma.lifeReminder.create).toHaveBeenCalledTimes(2);
    expect(confirmed.citations).toHaveLength(2);
    expect(confirmed.message).toContain('Created 2 reminder(s)');
  });
});

test('folder follow-ups omit global spending, reminders and personal records', async () => {
  jest.clearAllMocks();
  (prisma.folder.findMany as jest.Mock).mockResolvedValue([{ id: 'work', name: 'Work' }]);
  (prisma.document.findMany as jest.Mock).mockResolvedValue([]);
  (prisma.document.count as jest.Mock).mockResolvedValue(0);
  await LifeAssistantOrchestrator.process({ context: CTX, messages: [
    { role: 'user', content: 'List documents in the Work folder' },
    { role: 'user', content: 'And subscriptions due?' },
  ] });
  expect(prisma.document.count).toHaveBeenCalledWith(expect.objectContaining({
    where: expect.objectContaining({ folderId: 'work', organizationId: CTX.organizationId }),
  }));
  expect(prisma.personalSubscription.findMany).not.toHaveBeenCalled();
  expect(prisma.lifeReminder.findMany).not.toHaveBeenCalled();
  expect(prisma.personalBill.findMany).not.toHaveBeenCalled();
});

test('a partial folder name cannot resolve to the wrong scope', async () => {
  jest.clearAllMocks();
  (prisma.folder.findMany as jest.Mock).mockResolvedValue([{ id: 'work', name: 'Work' }]);
  const result = await LifeAssistantOrchestrator.process({ context: CTX, messages: [
    { role: 'user', content: 'List subscriptions in the Artwork folder' },
  ] });
  expect(result.modelUsed).toBe('folder-clarification');
  expect(prisma.personalSubscription.findMany).not.toHaveBeenCalled();
  expect(prisma.document.findMany).not.toHaveBeenCalled();
});
