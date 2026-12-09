import { POST as uploadPost } from '@/app/api/v1/documents/upload/route';
import { NextRequest } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { supabaseAdmin } from '@/lib/supabase';

jest.mock('@clerk/nextjs/server', () => ({
  auth: jest.fn(),
}));

jest.mock('@/lib/auth', () => ({
  getCurrentUser: jest.fn(),
}));

jest.mock('@/lib/rate-limit', () => ({
  checkRateLimit: jest.fn().mockResolvedValue({ success: true }),
  rateLimitConfigs: { upload: {} },
}));

jest.mock('@/lib/billing/usage-guard', () => ({
  guardUsage: jest.fn().mockResolvedValue(null),
}));

jest.mock('@/lib/db', () => {
  const mockPrisma = {
    user: { findFirst: jest.fn() },
    documentCapture: {
      create: jest.fn(), findFirst: jest.fn().mockResolvedValue({ id: 'reserved-capture' }),
      update: jest.fn(), updateMany: jest.fn(),
    },
    document: {
      create: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    $transaction: jest.fn((cb: any) => cb(mockPrisma)),
  };
  return { prisma: mockPrisma, db: mockPrisma };
});

jest.mock('@/lib/supabase', () => ({
  supabaseAdmin: {
    storage: {
      getBucket: jest.fn(),
      from: jest.fn().mockReturnValue({
        upload: jest.fn().mockResolvedValue({ data: { path: 'test/path' }, error: null }),
        createSignedUrl: jest.fn().mockResolvedValue({ data: { signedUrl: 'https://storage.test/signed' }, error: null }),
        remove: jest.fn().mockResolvedValue({ data: [], error: null }),
      }),
    },
  },
}));

jest.mock('@/lib/inngest/client', () => ({
  inngest: { send: jest.fn().mockResolvedValue({}) },
}));

describe('Supabase Private Storage Enforcement', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.requireMock<{ auth: jest.Mock }>('@clerk/nextjs/server').auth.mockResolvedValue({ userId: 'user-clerk-1' });
    (getCurrentUser as jest.Mock).mockResolvedValue({
      id: 'internal-user-1',
      organizationId: 'org-test-1',
    });
    (prisma.user.findFirst as jest.Mock).mockResolvedValue({
      id: 'internal-user-1',
      organizationId: 'org-test-1',
    });
  });

  const createUploadRequest = () => {
    const formData = new FormData();
    formData.append('file', new Blob(['test content'], { type: 'text/plain' }), 'document.txt');
    formData.append('organizationId', 'org-test-1');
    return new NextRequest('https://example.test/api/v1/documents/upload', {
      method: 'POST',
      body: formData,
    });
  };

  test('upload route rejects buckets configured as public with 503', async () => {
    (supabaseAdmin!.storage.getBucket as jest.Mock).mockResolvedValue({
      data: { name: 'documents', public: true },
      error: null,
    });

    const response = await uploadPost(createUploadRequest());
    expect(response.status).toBe(503);
    const body = await response.json();
    expect(body.error).toBe('Documents require a private storage bucket');
  });

  test('upload route rejects when bucket check fails or errors with 503', async () => {
    (supabaseAdmin!.storage.getBucket as jest.Mock).mockResolvedValue({
      data: null,
      error: new Error('Bucket not found'),
    });

    const response = await uploadPost(createUploadRequest());
    expect(response.status).toBe(503);
    const body = await response.json();
    expect(body.error).toBe('Documents require a private storage bucket');
  });

  test('upload route accepts private bucket (public: false) and proceeds', async () => {
    (supabaseAdmin!.storage.getBucket as jest.Mock).mockResolvedValue({
      data: { name: 'documents', public: false },
      error: null,
    });

    (prisma.document.create as jest.Mock).mockResolvedValue({
      id: 'doc-new-1',
      name: 'document.txt',
      filePath: 'org-test-1/doc-new-1/document.txt',
      size: 12,
      mimeType: 'text/plain',
      uploadDate: new Date(),
      lastModified: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    processing: { currentStatus: 'QUEUED' },
      content: {},
      embeddings: {},
      entities: {},
      sharing: {},
      revisions: {},
      analysis: {},
    });

    const response = await uploadPost(createUploadRequest());
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      url: '/api/v1/documents/doc-new-1/download', processingStatus: 'QUEUED',
    });
    expect(supabaseAdmin!.storage.getBucket).toHaveBeenCalledWith('documents');
    expect(prisma.documentCapture.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ state: 'STORING', sourceHash: expect.stringMatching(/^[a-f0-9]{64}$/) }),
    }));
    expect(prisma.documentCapture.update).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ state: 'QUEUED', documentId: 'doc-new-1' }),
    }));
  });
});
