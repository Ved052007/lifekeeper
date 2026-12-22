import {
  extractDocumentIntelligence,
} from '@/lib/ai/intelligence/extractor';
// Load the fixture writer with the suite. Keep the timeout on workbook creation and extraction.
import ExcelJS from 'exceljs';
import { fileProcessor } from '@/lib/file-processing';
import {
  approveDocumentIntelligence,
  rejectDocumentIntelligence,
  saveDocumentIntelligence,
  mapClassificationToDocumentType,
  mapClassificationToLifeCategory,
} from '@/lib/ai/intelligence/approval-service';
import {
  ExtractedIntelligenceSchema,
  DocumentClassificationEnum,
} from '@/lib/ai/intelligence/types';
import { prisma } from '@/lib/db';
import { deadlineId } from '@/lib/reminders/deadlines';
import { ApproveIntelligenceSchema } from '@/lib/ai/intelligence/types';
import { buildRecordDraftFromIntelligence } from '@/lib/records/schemas';
import { findSourceExcerpt } from '@/lib/documents/source-evidence';

jest.mock('@/lib/db', () => ({
  prisma: {
    document: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    lifeReminder: {
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn(),
    },
    lifeAsset: {
      create: jest.fn(),
    },
  },
}));

describe('Lifekeeper Document Intelligence & Acceptance Test', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('source evidence keeps exact original text and offsets across case and line breaks', () => {
    const text = '📄 Invoice\nTOTAL (USD):\n  $485.50';
    const citation = findSourceExcerpt(text, 'total (usd): $485.50');
    expect(citation).toEqual({
      text: 'TOTAL (USD):\n  $485.50',
      start: text.indexOf('TOTAL'),
      end: text.length,
    });
    expect(findSourceExcerpt(text, 'total (usd): $485.51')).toBeNull();
    expect(findSourceExcerpt(text, '.*')).toBeNull();
  });

  describe('Acceptance Test: Sample Invoice Processing & Approval Workflow', () => {
    const sampleInvoiceText = `
ACME INDUSTRIAL SUPPLIES INC.
100 Enterprise Way, Suite 400, Chicago, IL 60601
Phone: (312) 555-0199 | support@acmesupplies.com

INVOICE #: INV-2025-8842
Invoice Date: April 12, 2025
Payment Due Date: May 12, 2025

BILL TO:
John Doe
123 Maple Street, Springfield, IL 62701

LINE ITEMS:
1. Annual HVAC High-Efficiency Filter Replacement (Set of 4) - $350.00
2. Technician On-site Installation & Diagnostic Service - $135.50

TERMS & CONDITIONS:
Net 30 days. Late payments subject to a 1.5% monthly compounding fee.

TOTAL AMOUNT DUE: $485.50 USD
`;

    test('1. Text extraction and AI classification as INVOICE', async () => {
      const result = await extractDocumentIntelligence(
        sampleInvoiceText,
        'Acme_Invoice_April_2025.pdf',
        'application/pdf'
      );

      // Verify schema adherence
      const schemaCheck = ExtractedIntelligenceSchema.safeParse(result);
      expect(schemaCheck.success).toBe(true);

      // Verify classification
      expect(result.classification.value).toBe('INVOICE');
      expect(result.classification.confidence).toBeGreaterThan(0.5);

      // Verify extraction status
      expect(result.extractionStatus).toBe('SUCCESS');
      expect(result.extractionError).toBeNull();
    });

    test('2. Structured fields carry literal evidence and source citations', async () => {
      const result = await extractDocumentIntelligence(
        sampleInvoiceText,
        'Acme_Invoice_April_2025.pdf',
        'application/pdf'
      );

      // Issuer / Vendor
      expect(result.issuer.value).toContain('ACME');
      expect(result.issuer.confidence).toBeGreaterThan(0.5);

      // Invoice Number
      expect(result.invoiceNumber.value).toBe('INV-2025-8842');
      expect(result.invoiceNumber.confidence).toBeGreaterThan(0.7);

      // Amount & Currency
      expect(result.amount.value).toBe(485.5);
      expect(result.currency.value).toBe('USD');
      expect(result.amount.confidence).toBeGreaterThan(0.7);
      expect(result.amount.sourceText).toBeTruthy();
      expect(sampleInvoiceText).toContain(result.amount.sourceText);

      // Due Date & Document Date
      expect(result.dueDate.value).toBe('2025-05-12');
      expect(result.documentDate.value).toBe('2025-04-12');

      // Verify missing fields are null and NOT hallucinated
      expect(result.policyNumber.value).toBeNull();
      expect(result.warrantyDuration.value).toBeNull();
      expect(result.expirationDate.value).toBeNull();
    });

    test('3. User can edit extracted fields and approved values persist in database', async () => {
      const mockDoc = {
        id: 'doc-invoice-123',
        name: 'Acme_Invoice_April_2025.pdf',
        organizationId: 'org-123',
        uploadedById: 'user-123',
        filePath: 'org-123/docs/doc-invoice-123.pdf',
        mimeType: 'application/pdf',
        size: 1048576,
        extractedText: sampleInvoiceText,
        documentType: 'OTHER',
        workflowStatus: 'REVIEW',
        analysis: {
          intelligence: {
            classification: { value: 'INVOICE', confidence: 0.9, sourceText: 'INVOICE' },
            issuer: { value: 'ACME INDUSTRIAL SUPPLIES INC.', confidence: 0.95, sourceText: 'ACME' },
            amount: { value: 485.5, confidence: 0.9, sourceText: '$485.50' },
            currency: { value: 'USD', confidence: 0.95, sourceText: 'USD' },
            dueDate: { value: '2025-05-12', confidence: 0.95, sourceText: 'May 12, 2025' },
            invoiceNumber: { value: 'INV-2025-8842', confidence: 0.95, sourceText: 'INV-2025-8842' },
            summary: 'Invoice from Acme',
          },
        },
      };

      (prisma.document.findFirst as jest.Mock).mockResolvedValue(mockDoc);
      (prisma.lifeReminder.create as jest.Mock).mockResolvedValue({
        id: 'reminder-invoice-1',
        title: 'Pay ACME INDUSTRIAL SUPPLIES INC.: $450.00',
        dueDate: new Date('2025-05-12'),
        status: 'UPCOMING',
      });
      (prisma.document.update as jest.Mock).mockImplementation(({ data }) =>
        Promise.resolve({
          ...mockDoc,
          ...data,
          workflowStatus: 'APPROVED',
        })
      );

      // Simulate user editing amount to 450.00 (e.g. applied courtesy discount)
      const approvedResult = await approveDocumentIntelligence(
        'doc-invoice-123',
        'org-123',
        'user-123',
        {
          amount: 450.0,
          summary: 'Verified HVAC filter replacement invoice ($450 with discount applied).',
          createReminder: true,
          createAsset: false,
        }
      );

      expect(approvedResult.success).toBe(true);

      // Verify edited amount persisted
      expect(approvedResult.intelligence.amount.value).toBe(450.0);
      expect(approvedResult.intelligence.amount.isEdited).toBe(true);
      expect(approvedResult.intelligence.amount).toMatchObject({ confidence: 0, sourceText: null });
      expect(approvedResult.intelligence.currency).toMatchObject({ confidence: 0.95, sourceText: 'USD' });
      expect(approvedResult.intelligence.reviewStatus).toBe('APPROVED');
      expect(approvedResult.intelligence.reviewedBy).toBe('user-123');

      // Verify LifeReminder created for due date
      expect(prisma.lifeReminder.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            organizationId: 'org-123',
            userId: 'user-123',
            documentId: 'doc-invoice-123',
            dueDate: new Date('2025-05-12'),
            reminderDate: new Date('2025-05-05'),
            reminderLeadDays: 7,
            title: 'Pay ACME INDUSTRIAL SUPPLIES INC.: USD\u00a0450.00',
            priority: 'HIGH',
            status: 'UPCOMING',
          }),
        })
      );

      // Verify document retains its original source properties intact
      expect(prisma.document.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'doc-invoice-123', organizationId: 'org-123', deletedAt: null },
          data: expect.objectContaining({
            workflowStatus: 'APPROVED',
            documentType: 'TAXES_FINANCE',
            analysis: expect.objectContaining({
              intelligenceReview: expect.objectContaining({ overriddenFields: expect.arrayContaining(['amount']) }),
            }),
          }),
        })
      );
    });

    test('approval retries are idempotent but changed inputs conflict', async () => {
      (prisma.document.findFirst as jest.Mock).mockResolvedValue({
        analysis: { intelligence: { reviewStatus: 'APPROVED', amount: { value: 450 } } },
      });
      const approve = (amount: number) => approveDocumentIntelligence('doc', 'org', 'user', {
        amount, createReminder: true, createAsset: false,
      });
      await expect(approve(450)).resolves.toMatchObject({ alreadyApproved: true });
      await expect(approve(500)).rejects.toThrow('Already approved');
      expect(prisma.lifeReminder.create).not.toHaveBeenCalled();
      expect(prisma.document.update).not.toHaveBeenCalled();
    });

    test('uses the reviewed currency and keeps both renewal and expiration for a policy', async () => {
      (prisma.document.findFirst as jest.Mock).mockResolvedValue({ id: 'doc', analysis: {} });
      (prisma.document.update as jest.Mock).mockResolvedValue({ id: 'doc' });
      const input = { amount: 650, currency: 'INR', issuer: 'Example', createReminder: true, createAsset: false };
      await approveDocumentIntelligence('doc', 'org', 'user', { ...input, dueDate: '2027-01-10' });
      expect(prisma.lifeReminder.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ title: 'Pay Example: INR\u00a0650.00' }),
      });
      await approveDocumentIntelligence('doc', 'org', 'user', {
        ...input, renewalDate: '2027-01-05', expirationDate: '2027-02-01',
      });
      expect(prisma.lifeReminder.create).toHaveBeenCalledTimes(3);
      expect(prisma.lifeReminder.create).toHaveBeenLastCalledWith({
        data: expect.objectContaining({ dueDate: new Date('2027-02-01'), reminderDate: new Date('2027-01-25') }),
      });
      expect(prisma.lifeReminder.create).toHaveBeenNthCalledWith(2, {
        data: expect.objectContaining({ dueDate: new Date('2027-01-05'), reminderDate: new Date('2026-12-29') }),
      });
    });

    test('4. Document retains its original source file and extracted text', async () => {
      const mockDoc = {
        id: 'doc-456',
        name: 'Original_Contract.pdf',
        organizationId: 'org-123',
        filePath: 'org-123/docs/doc-456.pdf',
        mimeType: 'application/pdf',
        size: 512000,
        extractedText: 'Confidential Non-Disclosure Agreement...',
        analysis: {},
      };

      (prisma.document.findUnique as jest.Mock).mockResolvedValue(mockDoc);
      (prisma.document.update as jest.Mock).mockImplementation(({ data }) =>
        Promise.resolve({ ...mockDoc, ...data })
      );

      const fakeIntelligence: any = {
        classification: { value: 'CONTRACT', confidence: 0.9, sourceText: 'Agreement' },
        issuer: { value: 'Partner Corp', confidence: 0.8, sourceText: 'Partner' },
        summary: 'NDA with Partner Corp',
      };

      const saved = await saveDocumentIntelligence('doc-456', fakeIntelligence);

      // Original source properties remain intact
      expect(saved.filePath).toBe('org-123/docs/doc-456.pdf');
      expect(saved.mimeType).toBe('application/pdf');
      expect(saved.size).toBe(512000);
      expect(saved.extractedText).toBe('Confidential Non-Disclosure Agreement...');
    });
  });

  describe('Document Type Classification Coverage', () => {
    test('supports all required classification types in schema', () => {
      const requiredTypes = [
        'RECEIPT',
        'INVOICE',
        'BILL',
        'INSURANCE',
        'WARRANTY',
        'CONTRACT',
        'TRAVEL',
        'OTHER',
      ];

      requiredTypes.forEach((type) => {
        const parsed = DocumentClassificationEnum.safeParse(type);
        expect(parsed.success).toBe(true);
      });
    });

    test('correctly maps classifications to Lifekeeper document types and life categories', () => {
      expect(mapClassificationToDocumentType('INVOICE')).toBe('TAXES_FINANCE');
      expect(mapClassificationToDocumentType('BILL')).toBe('TAXES_FINANCE');
      expect(mapClassificationToDocumentType('INSURANCE')).toBe('INSURANCE');
      expect(mapClassificationToDocumentType('WARRANTY')).toBe('RECEIPTS_WARRANTIES');
      expect(mapClassificationToDocumentType('CONTRACT')).toBe('CONTRACT');
      expect(mapClassificationToDocumentType('TRAVEL')).toBe('FAMILY_IDENTITY');
      expect(mapClassificationToDocumentType('OTHER')).toBe('OTHER');

      expect(mapClassificationToLifeCategory('INVOICE')).toBe('TAXES_FINANCE');
      expect(mapClassificationToLifeCategory('INSURANCE')).toBe('INSURANCE');
      expect(mapClassificationToLifeCategory('WARRANTY')).toBe('RECEIPTS_WARRANTIES');
    });
  });

  test('distinguishes unknown, zero, fractional and mixed amounts without a currency default', async () => {
    const parse = (text: string) => extractDocumentIntelligence('Invoice for membership\n' + text, 'fixture.txt', 'text/plain');
    const empty = await parse('No total available');
    expect(empty.currency.value).toBeNull();
    expect(empty.summary).not.toMatch(/0\.00|USD/);
    const doc = { id: 'doc', name: 'Receipt' };
    expect(buildRecordDraftFromIntelligence(doc, empty, 'BILL')).toMatchObject({ amount: '', currency: '' });
    expect((await parse('Item A USD 96.00\nItem B USD 4.00')).amount.value).toBeNull();
    const zero = await parse('Service USD 25.00\nTotal due: USD 0.00');
    expect(zero.amount.value).toBe(0);
    expect(buildRecordDraftFromIntelligence(doc, zero, 'ASSET')).toMatchObject({ purchasePrice: 0, currency: 'USD' });
    const kwd = await parse('Amount due: KWD 12.345');
    expect(kwd.amount).toMatchObject({ value: 12.345, sourceText: 'Amount due: KWD 12.345' });
    expect(kwd.summary).toMatch(/KWD\s12\.345/);
    const mixed = await parse('Amount due: INR 100.00\nDiscount USD 12.00');
    expect(mixed.currency.value).toBeNull();
    expect(mixed.amount.value).toBeNull();
    expect((await parse('Total USD 20.00\nAmount due USD 5.00')).amount.value).toBeNull();
    expect((await parse('Total USD 20.00\nBalance due USD 20')).amount.value).toBe(20);
    expect((await parse('Price: $12.3456')).amount.value).toBeNull();
    expect((await parse('Total tax: USD 3.00')).amount.value).toBeNull();
  });

  test('rejects impossible and ambiguous approval dates and requires currency before writes', async () => {
    const result = await extractDocumentIntelligence('Invoice\nDue date: 04/05/2031\nRenewal date: 2031-02-29', 'a.txt', 'text/plain');
    expect(result.dueDate.value).toBeNull();
    expect(result.renewalDate.value).toBeNull();
    for (const value of ['2031-02-29', '04/05/2031', '2031-01-01junk']) {
      expect(ApproveIntelligenceSchema.safeParse({ dueDate: value }).success).toBe(false);
    }
    (prisma.document.findFirst as jest.Mock).mockResolvedValue({ id: 'doc', analysis: {} });
    await expect(approveDocumentIntelligence('doc', 'org', 'user', {
      amount: 5, currency: null, dueDate: '2031-03-01', createReminder: true, createAsset: true,
    })).rejects.toThrow(/currency/);
    expect(prisma.lifeReminder.create).not.toHaveBeenCalled();
    expect(prisma.document.update).not.toHaveBeenCalled();
  });

  test('a failed vision request never stores provider error text on the document', async () => {
    const old = process.env.GEMINI_API_KEY;
    const originalFetch = global.fetch;
    try {
      process.env.GEMINI_API_KEY = 'synthetic';
      global.fetch = jest.fn().mockRejectedValue(new Error('PRIVATE_FIXTURE_PAYLOAD'));
      const result = await extractDocumentIntelligence('', 'scan.png', 'image/png', { imageBuffer: Buffer.from('fixture') });
      expect(global.fetch).toHaveBeenCalled();
      expect(result.extractionStatus).toBe('FAILED');
      expect(result.extractionError).not.toContain('PRIVATE_FIXTURE_PAYLOAD');
    } finally {
      global.fetch = originalFetch;
      if (old === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = old;
    }
  });

  test('reuses assistant deadline identities and keeps independent same-day deadlines', async () => {
    const day = '2031-05-01';
    const key = (kind: string) => deadlineId('org', 'doc', kind, day);
    (prisma.document.findFirst as jest.Mock).mockResolvedValue({ id: 'doc', analysis: {} });
    (prisma.lifeReminder.findMany as jest.Mock).mockResolvedValueOnce([{ id: key('due_date') }]);
    (prisma.lifeReminder.create as jest.Mock).mockImplementation(({ data }) => Promise.resolve(data));
    const result = await approveDocumentIntelligence('doc', 'org', 'user', {
      dueDate: day, renewalDate: day, expirationDate: day, createReminder: true, createAsset: false,
    });
    expect(result.createdReminders.map(row => row.id)).toEqual([key('renewal_date'), key('expiration_date')]);
    expect(result.createdReminder?.id).toBe(key('renewal_date'));
  });

  describe('Failure Handling & Integrity Guards', () => {
    test('handles empty or unreadable documents gracefully without fake data', async () => {
      const unreadableResult = await extractDocumentIntelligence('', 'empty.pdf', 'application/pdf');

      expect(unreadableResult.extractionStatus).toBe('FAILED');
      expect(unreadableResult.extractionError).toBeDefined();
      expect(unreadableResult.amount.value).toBeNull();
      expect(unreadableResult.issuer.value).toBeNull();
      expect(unreadableResult.dueDate.value).toBeNull();
      expect(unreadableResult.classification.confidence).toBe(0);
    });

    test('supports multimodal image processing with imageBuffer options', async () => {
      const fakeImageBuffer = Buffer.from('FAKE_IMAGE_DATA');
      const imageResult = await extractDocumentIntelligence(
        'Store Receipt\nDate: 2025-06-01\nTotal: $24.50\nThank you for shopping at Target',
        'target-receipt.png',
        'image/png',
        { imageBuffer: fakeImageBuffer }
      );

      expect(imageResult.classification.value).toBe('RECEIPT');
      expect(imageResult.amount.value).toBe(24.5);
      expect(imageResult.currency.value).toBeNull(); // $ alone also appears on CAD, AUD and other receipts.
      expect(imageResult.summary).not.toContain('USD');
      expect(imageResult.documentDate.value).toBe('2025-06-01');
      expect(imageResult.extractionStatus).toBe('SUCCESS');
    });

    test('rejection workflow records reason and updates workflow status without creating records', async () => {
      const mockDoc = {
        id: 'doc-reject-1',
        organizationId: 'org-123',
        analysis: {
          intelligence: {
            classification: { value: 'OTHER', confidence: 0.3, sourceText: null },
            reviewStatus: 'PENDING',
          },
        },
      };

      (prisma.document.findFirst as jest.Mock).mockResolvedValue(mockDoc);
      (prisma.document.update as jest.Mock).mockImplementation(({ data }) =>
        Promise.resolve({ ...mockDoc, ...data })
      );

      const result = await rejectDocumentIntelligence(
        'doc-reject-1',
        'org-123',
        'user-123',
        'Document is blurry and unreadable'
      );

      expect(result.success).toBe(true);
      expect(result.intelligence.reviewStatus).toBe('REJECTED');
      expect(result.intelligence.rejectionReason).toBe('Document is blurry and unreadable');
      expect(prisma.lifeReminder.create).not.toHaveBeenCalled();
      expect(prisma.lifeAsset.create).not.toHaveBeenCalled();
    });

    test('fileProcessor successfully processes buffers without debug mode crashes', async () => {
      const textBuffer = Buffer.from('Test Invoice\nTotal: $100.00\nFrom: Acme Corp');
      const result = await fileProcessor.processFileWithFallback(textBuffer, 'text/plain');

      expect(result.success).toBe(true);
      expect(result.text).toContain('Test Invoice');
      expect(result.text).toContain('$100.00');
    });

    test('fileProcessor extracts structured text from real Excel (.xlsx) spreadsheets', async () => {
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet('Bills');
      sheet.addRow(['Vendor', 'Amount', 'Due Date']);
      sheet.addRow(['Pacific Gas & Electric', 142.75, '2025-07-15']);
      const xlsxBuffer = Buffer.from(await workbook.xlsx.writeBuffer());

      const result = await fileProcessor.processFileWithFallback(
        xlsxBuffer,
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );

      expect(result.success).toBe(true);
      expect(result.metadata?.method).toBe('exceljs');
      expect(result.text).toContain('Sheet: Bills');
      expect(result.text).toContain('Pacific Gas & Electric');
      expect(result.text).toContain('142.75');
    }, 15000);

    test('fileProcessor rejects corrupt DOCX and binary payloads instead of returning UTF-8 garbage', async () => {
      const corruptZip = Buffer.from('PK\x03\x04\x00\x00\x00\x00CORRUPT_BINARY_PAYLOAD');
      const docxRes = await fileProcessor.processFileWithFallback(
        corruptZip,
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      );
      expect(docxRes.success).toBe(false);
      expect(docxRes.text).toBe('');
      expect(docxRes.error?.code).toBe('DOCX_PARSE_FAILED');

      const unknownBin = await fileProcessor.processFileWithFallback(
        corruptZip,
        'application/octet-stream'
      );
      expect(unknownBin.success).toBe(false);
      expect(unknownBin.text).toBe('');
      expect(unknownBin.error?.code).toBe('UNSUPPORTED_BINARY');
    });

    test('fileProcessor flags unreadable/scanned PDFs for vision OCR without returning binary streams', async () => {
      const brokenPdf = Buffer.from('%PDF-1.7\n1 0 obj<</Type/Catalog>>\nendobj\n%%EOF');
      const res = await fileProcessor.processFileWithFallback(brokenPdf, 'application/pdf');

      expect(res.success).toBe(true);
      expect(res.text).toBe('');
      expect(res.metadata?.isScannedPdf).toBe(true);
      expect(res.metadata?.needsVisionOcr).toBe(true);
    });

    test('extractDocumentIntelligence rejects legacy OCR placeholders and unreadable images without fake SUCCESS', async () => {
      const prevGemini = process.env.GEMINI_API_KEY;
      const prevGoogle = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
      delete process.env.GEMINI_API_KEY;
      delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;

      try {
        const placeholderRes = await extractDocumentIntelligence(
          '[Image document - visual inspection required]',
          'scan.png',
          'image/png',
          { imageBuffer: Buffer.from('FAKE_PNG') }
        );
        expect(placeholderRes.extractionStatus).toBe('FAILED');
        expect(placeholderRes.extractionError).toBeTruthy();

        const emptyScannedPdf = await extractDocumentIntelligence(
          '',
          'scanned-receipt.pdf',
          'application/pdf',
          { pdfBuffer: Buffer.from('%PDF-1.4 scanned') }
        );
        expect(emptyScannedPdf.extractionStatus).toBe('FAILED');
        expect(emptyScannedPdf.extractionError).toBeTruthy();
      } finally {
        if (prevGemini !== undefined) process.env.GEMINI_API_KEY = prevGemini;
        if (prevGoogle !== undefined) process.env.GOOGLE_GENERATIVE_AI_API_KEY = prevGoogle;
      }
    });
  });
});

test('a second approval saves corrections and preserves the existing links without duplication', async () => {
  jest.clearAllMocks();
  const intelligence = { reviewStatus: 'APPROVED', issuer: { value: 'Old' }, linkedReminderId: 'rem',
    linkedAssetId: 'asset', summary: 'Clear me', dueDate: { value: '2030-03-01' } };
  (prisma.document.findFirst as jest.Mock).mockResolvedValue({ id: 'doc', assetId: 'asset', analysis: { intelligence } });
  (prisma.document.update as jest.Mock).mockImplementation(({ data }) => Promise.resolve(data));
  const result = await approveDocumentIntelligence('doc', 'org', 'user', {
    previousReview: null, issuer: 'Corrected', summary: '', classification: 'INSURANCE', createReminder: true, createAsset: true,
  });
  expect((result.document.analysis as { intelligence?: unknown }).intelligence).toMatchObject({
    issuer: { value: 'Corrected' }, summary: '', linkedReminderId: 'rem', linkedAssetId: 'asset',
  });
  expect(prisma.lifeReminder.create).not.toHaveBeenCalled();
  expect(prisma.lifeAsset.create).not.toHaveBeenCalled();
});

describe('document extraction provider budget', () => {
  const oldKey = process.env.GEMINI_API_KEY;
  beforeEach(() => { process.env.GEMINI_API_KEY = 'fixture-key'; });
  afterEach(() => {
    jest.restoreAllMocks();
    if (oldKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = oldKey;
  });

  const extract = (signal?: AbortSignal, timeoutMs = 1000) =>
    extractDocumentIntelligence('Invoice total: USD 20.00', 'fixture.txt', 'text/plain', { signal, timeoutMs });

  test.each([401, 403, 429, 503])('does not resend documents on HTTP %i', async status => {
    const fetcher = jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('private', { status }));
    const result = await extract();
    expect(result.modelUsed).toBe('heuristic-fallback');
    expect(fetcher).toHaveBeenCalledTimes(1);
    const [url, options] = fetcher.mock.calls[0];
    expect(String(url)).not.toContain('fixture-key');
    expect(options).toMatchObject({ redirect: 'error', headers: { 'x-goog-api-key': 'fixture-key' } });
    expect(JSON.stringify(result)).not.toContain('private');
  });

  test('model fallback shares one timeout and stops on expiry', async () => {
    const fetcher = jest.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockImplementation((_url, init) => new Promise<Response>((_resolve, reject) => {
        const signal = init!.signal!;
        signal.throwIfAborted();
        signal.addEventListener('abort', () => reject(signal.reason), { once: true });
      }));
    await expect(extract(undefined, 50)).resolves.toMatchObject({ modelUsed: 'heuristic-fallback' });
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(fetcher.mock.calls[1][1]?.signal).toBe(fetcher.mock.calls[0][1]?.signal);
    expect(fetcher.mock.calls[1][1]?.signal?.aborted).toBe(true);
  });

  test('caller cancellation interrupts extraction without returning a substitute result', async () => {
    const controller = new AbortController();
    const fetcher = jest.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
      controller.abort();
      init!.signal!.throwIfAborted();
      return new Response(null, { status: 404 });
    });
    await expect(extract(controller.signal)).rejects.toMatchObject({ name: 'AbortError' });
    await expect(extract(controller.signal)).rejects.toMatchObject({ name: 'AbortError' });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});
