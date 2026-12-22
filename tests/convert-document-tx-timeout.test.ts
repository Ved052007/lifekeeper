import { NextRequest } from 'next/server';
import { prisma } from '@/lib/db';
import { convertApprovedDocumentToRecord } from '@/lib/records/convert-document';
import { ConvertDocumentToRecordSchema } from '@/lib/records/schemas';
import { requireRecordUser } from '@/lib/records/api-auth';
import { POST } from '@/app/api/v1/documents/[id]/intelligence/convert/route';

jest.mock('@/lib/db', () => ({
  prisma: {
    $transaction: jest.fn(),
    document: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
    },
    personalSubscription: {
      findFirst: jest.fn(),
      create: jest.fn(),
    },
    personalBill: { create: jest.fn() },
    lifeReminder: {
      findMany: jest.fn(),
      create: jest.fn(),
    },
  },
}));

jest.mock('@/lib/records/api-auth', () => ({
  requireRecordUser: jest.fn(),
}));

describe('Document conversion transaction timeout and redundant query fixes', () => {
  const originalEnv = process.env.NODE_ENV;

  beforeEach(() => {
    jest.clearAllMocks();
    (prisma.lifeReminder.findMany as jest.Mock).mockResolvedValue([]);
    (prisma.$transaction as jest.Mock).mockImplementation(
      async (fn: (tx: typeof prisma) => Promise<unknown>) => fn(prisma)
    );
  });

  test.each(['ARCHIVED', 'REJECTED', 'SUPERSEDED', 'REVIEW'])('blocks stale approval for %s', async workflowStatus => {
    (prisma.document.findFirst as jest.Mock).mockResolvedValue({
      workflowStatus, analysis: { intelligence: { reviewStatus: 'APPROVED' } },
    });
    const payload = ConvertDocumentToRecordSchema.parse({
      recordType: 'BILL', createImportantDate: true,
      data: { provider: 'Power', currency: 'USD', amount: 10, dueDate: '2027-01-01' },
    });
    await expect(convertApprovedDocumentToRecord('doc', 'org', 'user', payload)).rejects.toThrow('approved');
    expect(prisma.personalBill.create).not.toHaveBeenCalled();
  });

  test.each(['CANCELLED', 'PAID', 'UPCOMING'])('avoids ineligible or existing bill deadlines for %s', async paymentStatus => {
    (prisma.document.findFirst as jest.Mock).mockResolvedValue({ workflowStatus: 'APPROVED', analysis: {} });
    const dueDate = new Date('2027-01-01');
    (prisma.personalBill.create as jest.Mock).mockResolvedValue({
      id: 'bill', provider: 'Power', dueDate, amount: 10, currency: 'USD', billingFrequency: 'MONTHLY',
    });
    (prisma.lifeReminder.findMany as jest.Mock).mockResolvedValue([{
      id: 'legacy', documentId: 'doc', dueDate, title: 'Pay Power', extractedMetadata: { deadlineKind: 'due_date' },
    }]);
    const payload = ConvertDocumentToRecordSchema.parse({
      recordType: 'BILL', createImportantDate: true,
      data: { provider: 'Power', paymentStatus, currency: 'USD', amount: 10, dueDate: '2027-01-01' },
    });
    const result = await convertApprovedDocumentToRecord('doc', 'org', 'user', payload);
    expect(result.reminderSkipped).toBe(paymentStatus === 'UPCOMING' ? 'existing' : 'ineligible');
    expect(result.createdImportantDate).toBeNull();
    expect(prisma.lifeReminder.create).not.toHaveBeenCalled();
  });

  test.each(['PAUSED', 'CANCELLED', 'EXPIRED', 'TRIAL', 'ACTIVE'])('does not schedule inactive or pre-start %s renewals', async status => {
    (prisma.document.findFirst as jest.Mock).mockResolvedValue({ workflowStatus: 'APPROVED', analysis: {} });
    (prisma.personalSubscription.create as jest.Mock).mockResolvedValue({
      id: 'plan', name: 'Plan', nextPaymentDate: new Date('2030-01-01'), billingFrequency: 'MONTHLY',
    });
    const payload = ConvertDocumentToRecordSchema.parse({
      recordType: 'SUBSCRIPTION', createImportantDate: true,
      data: { name: 'Plan', provider: 'Example', status, price: 10, currency: 'EUR',
        startDate: status === 'ACTIVE' ? '2030-02-01' : '2029-01-01', nextPaymentDate: '2030-01-01' },
    });
    const result = await convertApprovedDocumentToRecord('doc', 'org', 'user', payload);
    expect(result.reminderSkipped).toBe('ineligible');
    expect(prisma.lifeReminder.create).not.toHaveBeenCalled();
  });

  afterEach(() => {
    Object.defineProperty(process.env, 'NODE_ENV', {
      value: originalEnv,
      writable: true,
      configurable: true,
    });
  });

  test('converts APPROVED subscription + reminder without redundant document/subscription verification queries', async () => {
    (prisma.document.findFirst as jest.Mock).mockResolvedValue({
      id: 'doc-sub-1',
      organizationId: 'org-1',
      workflowStatus: 'APPROVED',
      analysis: { intelligence: { reviewStatus: 'APPROVED', linkedRecords: [] } },
    });
    (prisma.personalSubscription.create as jest.Mock).mockResolvedValue({
      id: 'sub-1',
      name: 'Nimbus Grove Storage',
      provider: 'Nimbus Grove Storage',
      price: 2499,
      currency: 'INR',
      billingFrequency: 'ANNUAL',
      nextPaymentDate: new Date('2027-01-01T00:00:00.000Z'),
    });
    (prisma.lifeReminder.create as jest.Mock).mockResolvedValue({
      id: 'rem-1',
      title: 'Nimbus Grove Storage renewal (Nimbus Grove Storage)',
      dueDate: new Date('2027-01-01T00:00:00.000Z'),
    });
    (prisma.document.update as jest.Mock).mockResolvedValue({ id: 'doc-sub-1' });

    const payload = ConvertDocumentToRecordSchema.parse({
      recordType: 'SUBSCRIPTION',
      createImportantDate: true,
      data: {
        name: 'Nimbus Grove Storage',
        provider: 'Nimbus Grove Storage',
        price: 2499,
        currency: 'INR',
        billingFrequency: 'ANNUAL',
        nextPaymentDate: '2027-01-01',
        status: 'ACTIVE',
        documentIds: ['doc-sub-1'],
      },
    });

    const result = await convertApprovedDocumentToRecord('doc-sub-1', 'org-1', 'user-1', payload);

    expect(result.success).toBe(true);
    expect(result.record.id).toBe('sub-1');
    expect(result.createdImportantDate?.id).toBe('rem-1');
    expect(prisma.document.findMany).not.toHaveBeenCalled();
    expect(prisma.personalSubscription.findFirst).not.toHaveBeenCalled();
  });

  test('passes explicit maxWait and timeout options to Prisma $transaction', async () => {
    (prisma.document.findFirst as jest.Mock).mockResolvedValue({
      id: 'doc-sub-1',
      organizationId: 'org-1',
      workflowStatus: 'APPROVED',
      analysis: { intelligence: { reviewStatus: 'APPROVED', linkedRecords: [] } },
    });
    (prisma.personalSubscription.create as jest.Mock).mockResolvedValue({
      id: 'sub-1',
      name: 'Nimbus',
      provider: 'Nimbus',
      price: 100,
      currency: 'INR',
      billingFrequency: 'MONTHLY',
      nextPaymentDate: null,
    });
    (prisma.document.update as jest.Mock).mockResolvedValue({ id: 'doc-sub-1' });

    const payload = ConvertDocumentToRecordSchema.parse({
      recordType: 'SUBSCRIPTION',
      createImportantDate: false,
      data: {
        name: 'Nimbus',
        provider: 'Nimbus',
        price: 100,
        currency: 'INR',
        billingFrequency: 'MONTHLY',
        status: 'ACTIVE',
      },
    });

    await convertApprovedDocumentToRecord('doc-sub-1', 'org-1', 'user-1', payload);

    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: 'Serializable',
      maxWait: 10000,
      timeout: 20000,
    });
  });

  test('convert API route sanitizes internal Prisma P2028 transaction errors without leaking chunk paths', async () => {
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    (requireRecordUser as jest.Mock).mockResolvedValue({
      user: { id: 'user-1', organizationId: 'org-1' },
      errorResponse: null,
    });

    const prismaLeakError = Object.assign(
      new Error(
        'Invalid `db.personalSubscription.findFirst()` invocation in E:\\Lifekeeper\\.next\\dev\\server\\chunks\\foo.js: Transaction API error: Transaction not found. Transaction ID is invalid.'
      ),
      { code: 'P2028' }
    );
    (prisma.$transaction as jest.Mock).mockRejectedValueOnce(prismaLeakError);

    const request = new NextRequest('http://localhost:3000/api/v1/documents/doc-1/intelligence/convert', {
      method: 'POST',
      body: JSON.stringify({
        recordType: 'SUBSCRIPTION',
        createImportantDate: true,
        data: {
          name: 'Nimbus Grove Storage',
          provider: 'Nimbus Grove Storage',
          price: 2499,
          currency: 'INR',
          billingFrequency: 'ANNUAL',
          status: 'ACTIVE',
        },
      }),
    });

    const response = await POST(request, { params: Promise.resolve({ id: 'doc-1' }) });
    const body = await response.json();

    expect(response.status).toBe(503);
    expect(body.error).toBe('The database transaction timed out before completing. Please try again.');
    expect(body.error).not.toContain('TURBOPACK');
    expect(body.error).not.toContain('.next');
    expect(body.error).not.toContain('personalSubscription.findFirst');
    consoleSpy.mockRestore();
  });
});
