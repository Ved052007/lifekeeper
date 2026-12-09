import { Prisma } from '@prisma/client';
import { after, NextRequest } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { getCurrentUser } from '@/lib/auth';
import { GET as foldersGet } from '@/app/api/v1/folders/route';
import { UsageTrackingService, UsageType } from '@/lib/usage-tracking';
import { captureDocument } from '@/lib/documents/capture';
import { prisma, db } from '@/lib/db';
import { supabaseAdmin } from '@/lib/supabase';
import { inngest } from '@/lib/inngest/client';

jest.mock('@clerk/nextjs/server', () => ({
  auth: jest.fn(),
}));

jest.mock('@/lib/auth', () => ({
  getCurrentUser: jest.fn(),
}));

jest.mock('next/server', () => ({
  ...jest.requireActual('next/server'),
  after: jest.fn(),
}));

jest.mock('@/lib/db', () => {
  const mockPrisma = {
    user: { findFirst: jest.fn() },
    organization: { findUnique: jest.fn() },
    subscription: { findFirst: jest.fn() },
    usageRecord: { aggregate: jest.fn() },
    folder: { findFirst: jest.fn(), findMany: jest.fn(), count: jest.fn(), createMany: jest.fn() },
    documentCapture: {
      create: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    document: {
      create: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    $transaction: jest.fn((cb: (tx: unknown) => Promise<unknown>) => cb(mockPrisma)),
  };
  return { prisma: mockPrisma, db: mockPrisma };
});

jest.mock('@/lib/supabase', () => ({
  supabaseAdmin: {
    storage: {
      getBucket: jest.fn(),
      from: jest.fn().mockReturnValue({
        upload: jest.fn().mockResolvedValue({ data: { path: 'org-opt-1/docs/capture_1.bin' }, error: null }),
        remove: jest.fn().mockResolvedValue({ data: [], error: null }),
      }),
    },
  },
}));

jest.mock('@/lib/inngest/client', () => ({
  inngest: { send: jest.fn().mockResolvedValue({ ids: ['evt-1'] }) },
}));

describe('Upload & usage fast-path optimizations', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (prisma.documentCapture.create as jest.Mock).mockResolvedValue({ id: 'run-1' });
    (prisma.documentCapture.updateMany as jest.Mock).mockResolvedValue({ count: 0 });
    (prisma.document.findFirst as jest.Mock).mockResolvedValue(null);
  });

  test('checkUsageLimit uses a single subscription query and skips organization lookup when fallbackPlanType is given', async () => {
    (db.subscription.findFirst as jest.Mock).mockResolvedValue(null);
    (db.usageRecord.aggregate as jest.Mock).mockResolvedValue({ _sum: { quantity: 2 } });

    const result = await UsageTrackingService.checkUsageLimit(
      'org-opt-1',
      UsageType.DOCUMENT_PROCESSING,
      1,
      { fallbackPlanType: 'STARTER' }
    );

    expect(result).toMatchObject({ allowed: true, currentUsage: 2, planType: 'STARTER' });
    expect(db.subscription.findFirst).toHaveBeenCalledTimes(1);
    expect(db.organization.findUnique).not.toHaveBeenCalled();
    expect(db.usageRecord.aggregate).toHaveBeenCalledTimes(1);
  });

  test('checkUsageLimit rejects stale subscription billing periods even on fast-path', async () => {
    (db.subscription.findFirst as jest.Mock).mockResolvedValue({
      id: 'sub-stale',
      currentPeriodStart: new Date('2020-01-01T00:00:00.000Z'),
      currentPeriodEnd: new Date('2020-02-01T00:00:00.000Z'),
      planType: 'PRO',
      limits: { documentsPerMonth: 100 },
    });
    (db.usageRecord.aggregate as jest.Mock).mockResolvedValue({ _sum: { quantity: 0 } });

    await expect(
      UsageTrackingService.checkUsageLimit('org-opt-1', UsageType.DOCUMENT_PROCESSING)
    ).rejects.toThrow('Subscription billing period is stale and must be synchronized');
  });

  test('checkUsageLimit queries subscription period when billing window differs from UTC calendar month', async () => {
    const subStart = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000);
    const subEnd = new Date(Date.now() + 25 * 24 * 60 * 60 * 1000);
    (db.subscription.findFirst as jest.Mock).mockResolvedValue({
      id: 'sub-active',
      currentPeriodStart: subStart,
      currentPeriodEnd: subEnd,
      planType: 'PRO',
      limits: { documentsPerMonth: 50 },
    });
    (db.usageRecord.aggregate as jest.Mock)
      .mockResolvedValueOnce({ _sum: { quantity: 1 } })
      .mockResolvedValueOnce({ _sum: { quantity: 7 } });

    const result = await UsageTrackingService.checkUsageLimit('org-opt-1', UsageType.DOCUMENT_PROCESSING);

    expect(result).toMatchObject({ allowed: true, currentUsage: 7, limit: 50, planType: 'PRO' });
    expect(db.subscription.findFirst).toHaveBeenCalledTimes(1);
    expect(db.usageRecord.aggregate).toHaveBeenCalledTimes(2);
    expect(db.usageRecord.aggregate).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          createdAt: { gte: subStart, lte: subEnd },
        }),
      })
    );
  });

  test('captureDocument defers capture dispatch to Next after() without blocking upload response', async () => {
    (supabaseAdmin!.storage.getBucket as jest.Mock).mockResolvedValue({
      data: { name: 'documents', public: false },
      error: null,
    });
    (prisma.user.findFirst as jest.Mock).mockResolvedValue({ id: 'user-opt-1' });
    (prisma.document.create as jest.Mock).mockResolvedValue({
      id: 'doc-opt-1',
      name: 'receipt.txt',
      processing: { currentStatus: 'QUEUED' },
    });
    (prisma.documentCapture.update as jest.Mock).mockResolvedValue({ id: 'run-1' });

    const result = await captureDocument({
      organizationId: 'org-opt-1',
      uploadedById: 'user-opt-1',
      mode: 'vault',
      bytes: Buffer.from('Synthetic receipt'),
      name: 'receipt.txt',
      mimeType: 'text/plain',
      folderId: null,
      tags: [],
      documentType: 'OTHER',
    });

    expect(result).toMatchObject({ duplicate: false, document: { id: 'doc-opt-1' } });
    expect(after).toHaveBeenCalledTimes(1);
    expect(inngest.send).not.toHaveBeenCalled();
  });

  test('captureDocument surfaces 503 when capture lease expired (P2025 on STORING transition)', async () => {
    (supabaseAdmin!.storage.getBucket as jest.Mock).mockResolvedValue({
      data: { name: 'documents', public: false },
      error: null,
    });
    (prisma.user.findFirst as jest.Mock).mockResolvedValue({ id: 'user-opt-1' });
    (prisma.document.create as jest.Mock).mockResolvedValue({ id: 'doc-opt-2' });
    const p2025 = new Prisma.PrismaClientKnownRequestError('Record not found', {
      code: 'P2025',
      clientVersion: '6.19.3',
    });
    (prisma.documentCapture.update as jest.Mock).mockRejectedValue(p2025);

    await expect(
      captureDocument({
        organizationId: 'org-opt-1',
        uploadedById: 'user-opt-1',
        mode: 'vault',
        bytes: Buffer.from('Synthetic receipt'),
        name: 'receipt.txt',
        mimeType: 'text/plain',
        folderId: null,
        tags: [],
        documentType: 'OTHER',
      })
    ).rejects.toMatchObject({
      status: 503,
      message: 'Upload expired. Retry with the same file.',
    });
  });

  test('GET /api/v1/folders skips folder.count RTT when active tree already includes a system folder', async () => {
    (auth as unknown as jest.Mock).mockResolvedValue({ userId: 'clerk-opt-1' });
    (getCurrentUser as jest.Mock).mockResolvedValue({
      id: 'user-opt-1',
      organizationId: 'org-opt-1',
    });
    const now = new Date();
    (prisma.folder.findMany as jest.Mock).mockResolvedValue([
      {
        id: 'folder-sys-1',
        name: 'My Documents',
        description: 'System root',
        parentId: null,
        color: '#3b82f6',
        createdAt: now,
        updatedAt: now,
        organizationId: 'org-opt-1',
        icon: 'file-text',
        level: 0,
        folderType: 'DOCUMENTS',
        isSystemFolder: true,
        isPublic: false,
        deletedAt: null,
        path: [],
        _count: { documents: 3, children: 0 },
        createdBy: { id: 'user-opt-1', firstName: 'A', lastName: 'B', email: 'a@test.local' },
        parent: null,
      },
    ]);

    const res = await foldersGet(new NextRequest('http://localhost/api/v1/folders?flat=true'));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.folders).toHaveLength(1);
    expect(prisma.folder.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.folder.count).not.toHaveBeenCalled();
  });
});
