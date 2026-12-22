import { invoiceSum } from '@/lib/ai/assistant/invoice-sum';
import { recheckVaultEvidence, readVaultEvidence } from '@/lib/documents/vault-evidence-source';
import { prisma } from '@/lib/db';
import { inngest } from '@/lib/inngest/client';
import { dispatchCapture } from '@/lib/documents/capture-jobs';
import { processCapturedDocument } from '@/lib/documents/process-capture';
import { executeSearchDocuments, executeVaultCatalog, extractSearchTerms } from '@/lib/ai/assistant/tools';
import { LifeAssistantOrchestrator } from '@/lib/ai/assistant/orchestrator';

jest.mock('@/lib/inngest/client', () => ({
  inngest: { send: jest.fn() },
}));

jest.mock('@/lib/documents/process-capture', () => ({
  processCapturedDocument: jest.fn().mockResolvedValue({ status: 'ready' }),
}));

jest.mock('@/lib/db', () => {
  const mockPrisma = {
    $queryRaw: jest.fn(async () => []),
    documentCapture: {
      findFirst: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    document: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
    },
    personalSubscription: { findMany: jest.fn() },
    personalBill: { findMany: jest.fn() },
    personalWarranty: { findMany: jest.fn() },
    lifeAsset: { findMany: jest.fn() },
    lifeReminder: { findMany: jest.fn() },
    $transaction: jest.fn((cb: (tx: unknown) => Promise<unknown>) => cb(mockPrisma)),
  };
  return { prisma: mockPrisma };
});

const CTX = {
  organizationId: 'org-vault-sub-1',
  userId: 'user-vault-sub-1',
  role: 'OWNER',
};

describe('Vault subscription AI discovery & extraction fallback', () => {
  const origGoogleKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  const origGeminiKey = process.env.GEMINI_API_KEY;

  beforeEach(() => {
    jest.clearAllMocks();
    delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    delete process.env.GEMINI_API_KEY;
  });

  afterEach(() => {
    if (origGoogleKey !== undefined) process.env.GOOGLE_GENERATIVE_AI_API_KEY = origGoogleKey;
    if (origGeminiKey !== undefined) process.env.GEMINI_API_KEY = origGeminiKey;
  });

  test('extractSearchTerms strips counting filler words and stems plural domain terms', () => {
    const terms = extractSearchTerms('how many uploaded documents are subscriptions');
    expect(terms).toContain('subscriptions');
    expect(terms).toContain('subscription');
    expect(terms).toContain('recurring');
    expect(terms).not.toContain('how');
    expect(terms).not.toContain('many');
    expect(terms).not.toContain('documents');
  });

  test('catalog reaches document 101 and the assistant discloses both scan and extraction limits', async () => {
    const docs = Array.from({ length: 1001 }, (_, i) => ({
      id: String(i + 1).padStart(4, '0'), name: 'File ' + (i + 1),
      extractedText: i === 100 ? 'Recurring monthly plan' : 'Receipt',
      processing: { currentStatus: i === 100 ? 'PARTIAL' : 'COMPLETED' },
    }));
    (prisma.document.count as jest.Mock).mockResolvedValue(docs.length);
    (prisma.document.findMany as jest.Mock).mockImplementation(async ({ where, take, select }) => {
      if (!select?.analysis || take > 32) return [];
      const start = Number(where.id?.gt ?? 0);
      return docs.slice(start, start + take);
    });
    (prisma.personalSubscription.findMany as jest.Mock).mockResolvedValue([]);
    const result = await LifeAssistantOrchestrator.process({
      messages: [{ role: 'user', content: 'how many are subscriptions' }], context: CTX,
    });
    expect(result.reply).toContain('File 101');
    expect(result.reply).toContain('Reviewed 1000 of 1001');
    expect(result.reply).toContain('Partial extraction in 1');
  });

  test('a large document cannot overrun the processing budget within a page', async () => {
    (prisma.document.count as jest.Mock).mockResolvedValue(2);
    (prisma.document.findMany as jest.Mock).mockResolvedValue([
      { id: 'a', name: 'First', extractedText: 'Receipt' },
      { id: 'b', name: 'Large', extractedText: 'x'.repeat(16_000_000) },
    ]);
    const result = await executeVaultCatalog(CTX);
    expect(result.totalDocuments).toBe(2);
    expect(result.items.map(item => item.id)).toEqual(['a']);
    expect(prisma.document.findMany).toHaveBeenCalledTimes(1);
  });

  test.each(['FAILED', 'CANCELLED', 'PROCESSING', 'QUEUED'])('legacy %s extraction cannot support a citation or deadline', async status => {
    const row = { id: 'a', name: 'Fixture', extractedText: 'Invoice QX-482 due date: 2030-01-01', processing: { status } };
    (prisma.document.findMany as jest.Mock).mockResolvedValue([row]);
    (prisma.document.count as jest.Mock).mockResolvedValue(1);
    const result = await readVaultEvidence(CTX.organizationId, {}, 'Invoice QX-482');
    expect(result).toMatchObject({ sources: [], incomplete: true });
    expect(await recheckVaultEvidence(CTX.organizationId, {}, ['a'])).toEqual([]);
    const catalog = await executeVaultCatalog(CTX);
    expect(catalog.items[0]).toMatchObject({ processingStatus: status, dueDate: null, excerpt: '' });
  });

  test.each(['text', 'metadata'])('a failed %s lookup keeps independently verified evidence', async failed => {
    const row = { id: 'a', name: 'Invoice', extractedText: 'Invoice QX-482 total USD 42.', processing: { currentStatus: 'COMPLETED' } };
    const lookup = prisma.document.findMany as jest.Mock;
    const sql = prisma.$queryRaw as jest.Mock;
    if (failed === 'text') {
      sql.mockRejectedValueOnce(new Error('synthetic SQL timeout'));
      lookup.mockResolvedValueOnce([{ id: 'a' }]);
    } else {
      sql.mockResolvedValueOnce([{ id: 'a' }]);
      lookup.mockRejectedValueOnce(new Error('synthetic metadata timeout'));
    }
    lookup.mockResolvedValueOnce([row]).mockResolvedValueOnce([row]);
    const result = await executeSearchDocuments({ query: 'QX-482', limit: 2 }, CTX);
    expect(result.citations).toMatchObject([{ documentId: 'a', snippet: row.extractedText }]);
    expect(result.notices.join(' ')).toMatch(/unavailable/i);
    expect(result.notices.join(' ')).not.toContain('synthetic');
  });

  test('a lookup failure and no surviving hits cannot be reported as an empty vault', async () => {
    (prisma.$queryRaw as jest.Mock).mockRejectedValueOnce(new Error('timeout'));
    (prisma.document.findMany as jest.Mock).mockResolvedValueOnce([]);
    await expect(executeSearchDocuments({ query: 'QX-482', limit: 2 }, CTX)).rejects.toThrow('unavailable');
  });

  test('assistant returns a deterministic total with two rechecked source citations', async () => {
    const invoices = ['Invoice QX-482\nTotal USD 1.25', 'Invoice AB-513\nTotal USD 2.90']
      .map((extractedText, i) => ({ id: 'doc-' + i, name: 'Invoice ' + i, extractedText }));
    (prisma.document.findMany as jest.Mock).mockResolvedValue(invoices);
    (prisma.$queryRaw as jest.Mock).mockResolvedValueOnce(invoices);
    for (const type of [prisma.personalSubscription, prisma.personalBill, prisma.personalWarranty, prisma.lifeAsset, prisma.lifeReminder]) {
      (type.findMany as jest.Mock).mockResolvedValue([]);
    }
    const result = await LifeAssistantOrchestrator.process({
      messages: [{ role: 'user', content: 'Sum invoices QX-482 and AB-513' }], context: CTX,
    });
    expect(result.reply).toMatch(/USD\s4\.15/);
    expect(result.citations.filter(row => row.type === 'document')).toHaveLength(2);
  });

  test('invoice sums require complete evidence, keep currencies separate and reject conflicts', () => {
    const question = 'Sum invoices QX-482 and AB-513';
    const source = (id: string, amount: string) => ({
      type: 'document' as const, documentId: id, documentName: id, url: '/documents/' + id,
      spanId: id, completeText: true, snippet: 'Invoice ' + id + '\nTotal ' + amount,
    });
    const a = source('QX-482', 'USD 1.25');
    const b = source('AB-513', 'USD 2.90');
    expect(invoiceSum(question, [a, b], false)).toMatch(/USD\s4\.15/);
    const mixed = invoiceSum(question, [a, source('AB-513', 'INR 2.90')], false);
    expect(mixed).toMatch(/INR\s2\.90/);
    expect(mixed).not.toContain('4.15');
    for (const rows of [[a], [a, a, b], [a, { ...b, completeText: false }],
      [a, source('AB-513', 'USD 2.901')], [a, source('AB-513', 'USD 3\nTotal USD 4')]]) {
      expect(invoiceSum(question, rows, false)).toContain('No sum');
    }
    expect(invoiceSum(question, [a, b], true)).toContain('No sum');
    expect(invoiceSum(question + ' excluding taxes', [a, b], false)).toContain('No sum');
  });

  test('executeVaultCatalog identifies subscription documents and tracks pending extractions', async () => {
    const mockDocs = [
      {
        id: 'doc-sub-1',
        name: '06_monthly_streaming_subscription.pdf',
        documentType: 'TAXES_FINANCE',
        summary: 'Monthly streaming plan with Moonstream Video.',
        description: null,
        extractedText: 'Moonstream Video Monthly Streaming Subscription INR 499/month',
        tags: [],
        processing: { currentStatus: 'COMPLETED' },
        analysis: {
          intelligence: {
            classification: { value: 'BILL' },
            vendor: { value: 'Moonstream Video' },
            amount: { value: 499 },
            currency: { value: 'INR' },
            renewalDate: { value: '2027-01-02' },
          },
        },
        mimeType: 'application/pdf',
        updatedAt: new Date(),
      },
      {
        id: 'doc-pending-2',
        name: '15_queued_receipt.pdf',
        documentType: 'RECEIPTS_WARRANTIES',
        summary: null,
        description: null,
        extractedText: null,
        tags: [],
        processing: { currentStatus: 'QUEUED' },
        analysis: {},
        mimeType: 'application/pdf',
        updatedAt: new Date(),
      },
    ];
    (prisma.document.findMany as jest.Mock).mockResolvedValue(mockDocs);
    (prisma.document.count as jest.Mock).mockResolvedValue(2);

    const catalog = await executeVaultCatalog(CTX, 50);
    expect(catalog.totalDocuments).toBe(2);
    expect(catalog.extractedCount).toBe(1);
    expect(catalog.pendingCount).toBe(1);
    expect(catalog.items[0].isSubscriptionCandidate).toBe(true);
    expect(catalog.items[1].isSubscriptionCandidate).toBe(false);
  });

  test('LifeAssistantOrchestrator reports subscription vault documents even when PersonalSubscription count is zero', async () => {
    const subDoc = {
      id: 'doc-sub-live',
      name: '07_ai_software_subscription.pdf',
      documentType: 'TAXES_FINANCE',
      mimeType: 'application/pdf',
      summary: 'Recurring software subscription for Orchard AI Labs.',
      description: null,
      extractedText: 'Orchard AI Labs recurring monthly plan $20/mo',
      tags: [],
      processing: { currentStatus: 'COMPLETED' },
      analysis: {
        intelligence: {
          classification: { value: 'BILL' },
          vendor: { value: 'Orchard AI Labs' },
          amount: { value: 20 },
          currency: { value: 'USD' },
          renewalDate: { value: '2026-12-18' },
        },
      },
      updatedAt: new Date(),
    };

    (prisma.personalSubscription.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.personalBill.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.personalWarranty.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.lifeAsset.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.lifeReminder.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.document.findMany as jest.Mock).mockResolvedValue([subDoc]);
    (prisma.document.count as jest.Mock).mockResolvedValue(1);

    const searchRes = await executeSearchDocuments({ query: 'how many are subscriptions' }, CTX);
    expect(searchRes.documents).toHaveLength(1);

    const res = await LifeAssistantOrchestrator.process({
      messages: [{ role: 'user', content: 'how many are subscriptions' }],
      context: CTX,
    });

    expect(res.reply).toContain('07_ai_software_subscription.pdf');
    expect(res.citations.some((c) => c.type === 'document' && c.documentId === 'doc-sub-live')).toBe(true);
  });

  test('dispatchCapture falls back directly to processCapturedDocument when allowDirectFallback is enabled and Inngest fails', async () => {
    (prisma.documentCapture.findFirst as jest.Mock).mockResolvedValue({
      id: 'run-fallback-1',
      targetId: 'doc-fallback-1',
      organizationId: CTX.organizationId,
      state: 'QUEUED',
      attempts: 0,
    });
    (prisma.document.findFirst as jest.Mock).mockResolvedValue({
      processing: { runId: 'run-fallback-1', currentStatus: 'QUEUED' },
    });
    (prisma.documentCapture.update as jest.Mock).mockResolvedValue({
      id: 'run-fallback-1',
      targetId: 'doc-fallback-1',
      attempts: 1,
    });
    (inngest.send as jest.Mock).mockRejectedValue(new Error('Inngest API Error: 401 Event key not found'));

    await dispatchCapture('run-fallback-1', CTX.organizationId, { allowDirectFallback: true });

    expect(prisma.documentCapture.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ state: 'QUEUED' }),
      })
    );
    expect(processCapturedDocument).toHaveBeenCalledWith('run-fallback-1', CTX.organizationId, 'doc-fallback-1');
  });
});
