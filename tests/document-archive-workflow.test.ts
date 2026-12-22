import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { PATCH, DELETE } from '@/app/api/v1/documents/[id]/route';
import { POST as createShare } from '@/app/api/v1/documents/[id]/share/route';
import { POST as openShare } from '@/app/api/v1/shared/[token]/route';
import { GET as search } from '@/app/api/v1/search/global/route';

jest.mock('@clerk/nextjs/server', () => ({ auth: async () => ({ userId: 'owner' }) }));
jest.mock('@/lib/auth', () => ({ getCurrentUser: async () => ({ id: 'owner', organizationId: 'org', role: 'OWNER' }) }));
jest.mock('@/lib/prisma', () => ({
  prisma: {
    user: { findUnique: async () => ({ id: 'owner', organizationId: 'org', role: 'OWNER' }) },
    document: { findUnique: jest.fn(), update: jest.fn(), findFirst: jest.fn(), findMany: jest.fn(async () => []) },
    ...Object.fromEntries(['personalSubscription', 'personalBill', 'personalWarranty', 'lifeAsset', 'lifeReminder']
      .map(model => [model, { findMany: jest.fn(async () => []) }])),
  },
}));
jest.mock('@/lib/db', () => {
  const { prisma } = jest.requireMock('@/lib/prisma');
  return { prisma, db: prisma };
});
jest.mock('@/lib/rate-limit', () => ({
  checkIPRateLimit: async () => ({ success: true }), checkRateLimit: async () => ({ success: true }), rateLimitConfigs: {},
}));
jest.mock('@/lib/supabase', () => ({}));
jest.mock('@/lib/audit/middleware', () => ({ getClientIP: () => '127.0.0.1' }));
jest.mock('@/lib/ai/services/embedding-service', () => ({}));
jest.mock('@/lib/ai/services/vector-search-cache', () => ({ defaultVectorSearchCache: { clear: jest.fn() } }));

const id = 'inbox_' + 'a'.repeat(64);
const token = 'b'.repeat(64);
const context = { params: Promise.resolve({ id }) };
const url = 'http://localhost/api/v1/documents/' + id;
const patch = (data: object) => PATCH(new NextRequest(url, { method: 'PATCH', body: JSON.stringify(data) }), context);
const archive = () => patch({ workflowStatus: 'ARCHIVED' });
const fixture = () => ({
  id, organizationId: 'org', uploadedById: 'owner', name: 'Policy', workflowStatus: 'REVIEW',
  processing: { currentStatus: 'COMPLETED' }, sharing: { share: { shareToken: token }, comments: ['keep'] },
  updatedAt: new Date(), deletedAt: null, analysis: { intelligence: {} },
});
let row: ReturnType<typeof fixture>;
beforeEach(() => {
  jest.clearAllMocks();
  row = fixture();
  (prisma.document.findUnique as jest.Mock).mockImplementation(async () => ({ ...row }));
  (prisma.document.update as jest.Mock).mockImplementation(async ({ data }) => Object.assign(row, data));
});

test('malformed, oversized and interrupted edits fail without exposing database details', async () => {
  for (const [body, status] of [['{', 400], ['null', 400], ['[]', 400], ['x'.repeat(4194305), 413]] as const) {
    expect((await PATCH(new NextRequest(url, { method: 'PATCH', body }), context)).status).toBe(status);
  }
  expect(prisma.document.update).not.toHaveBeenCalled();
  const log = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  try {
    (prisma.document.update as jest.Mock).mockRejectedValueOnce(new Error('private document values'));
    const response = await archive();
    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain('private document values');
    expect(JSON.stringify(log.mock.calls)).not.toContain('private document values');
  } finally { log.mockRestore(); }
});

test('generic edits cannot replace worker state, evidence or reviewed intelligence', async () => {
  for (const [section, body] of [
    ['processing', { currentStatus: 'COMPLETED' }], ['embeddings', { vectors: [] }],
    ['content', { data: { capture: {} } }], ['analysis', { intelligenceReview: {} }],
    ['', { workflowStatus: 'UNKNOWN' }], ['', { content: { capture: null } }],
    ['', { aiData: { analysis: { intelligence: {} } } }],
  ] as const) {
    const response = await PATCH(new NextRequest(url + '?section=' + section, {
      method: 'PATCH', body: JSON.stringify(body),
    }), context);
    expect(response.status).toBe(400);
  }
  expect(prisma.document.update).not.toHaveBeenCalled();
});

test.each(['APPROVED', 'REVIEW', 'REJECTED', 'DRAFT'])('archive and restore preserve %s without reviving links', async status => {
  row.workflowStatus = status;
  expect((await archive()).status).toBe(200);
  expect(row.workflowStatus).toBe('ARCHIVED');
  expect(row.sharing).toEqual({ share: null, comments: ['keep'] });
  expect((await patch({ restore: true, workflowStatus: 'DRAFT' })).status).toBe(200);
  expect(row.workflowStatus).toBe(status);
  expect(row.sharing.share).toBeNull();
  expect(row.processing).toEqual({ currentStatus: 'COMPLETED' });
});

test('soft delete and restore use the same workflow state and revoke the old link', async () => {
  expect((await DELETE(new NextRequest(url, { method: 'DELETE' }), context)).status).toBe(200);
  expect(row.deletedAt).toBeInstanceOf(Date);
  expect((await patch({ restore: true })).status).toBe(200);
  expect(row).toMatchObject({ deletedAt: null, workflowStatus: 'REVIEW', sharing: { share: null } });
});

test('legacy completed Inbox archive can return to review without reviving a stale share', async () => {
  row.workflowStatus = 'ARCHIVED';
  expect((await patch({ restore: true })).status).toBe(200);
  expect(row.workflowStatus).toBe('REVIEW');
  expect(row.sharing.share).toBeNull();
});

test.each(['QUEUED', 'PROCESSING', 'VECTORIZING'])('cannot strand %s work in trash', async currentStatus => {
  row.processing.currentStatus = currentStatus;
  expect((await archive()).status).toBe(409);
  expect(prisma.document.update).not.toHaveBeenCalled();
});

test('archived and deleted records are filtered before sharing, public reads and global search', async () => {
  const active = expect.objectContaining({ deletedAt: null, workflowStatus: { notIn: ['ARCHIVED', 'REJECTED'] }, organization: { deletedAt: null } });
  expect((await createShare(new NextRequest(url, { method: 'POST' }), context)).status).toBe(404);
  expect(prisma.document.findFirst).toHaveBeenLastCalledWith({ where: active });
  expect((await openShare(new NextRequest(url, { method: 'POST' }), { params: Promise.resolve({ token }) })).status).toBe(404);
  expect(prisma.document.findFirst).toHaveBeenLastCalledWith({ where: active });
  expect((await search(new NextRequest('http://localhost/api/v1/search/global?q=policy'))).status).toBe(200);
  expect(prisma.document.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ deletedAt: null, workflowStatus: { notIn: ['ARCHIVED', 'REJECTED'] } }) }));
});

test('private search routes bill hits to their exact Records tab and escapes identifiers', async () => {
  (prisma.personalBill.findMany as jest.Mock).mockResolvedValueOnce([{
    id: 'water&other', provider: 'Water', amount: 0, currency: 'EUR', paymentStatus: 'UPCOMING',
    dueDate: new Date('2027-01-02'), updatedAt: new Date(),
  }]);
  const response = await search(new NextRequest('http://localhost/api/v1/search/global?q=water'));
  expect(response.headers.get('cache-control')).toContain('no-store');
  expect((await response.json()).results[0]).toMatchObject({
    href: '/records?tab=bills&record=water%26other', snippet: expect.stringMatching(/EUR\s0\.00/),
  });
});

test('search keeps the earliest case-insensitive hit even when it is the last query term', async () => {
  (prisma.document.findMany as jest.Mock).mockResolvedValueOnce([{
    id: 'doc', name: 'Synthetic', extractedText: 'EARLY ' + 'x'.repeat(50000) + ' late', updatedAt: new Date(),
  }]);
  const response = await search(new NextRequest('http://localhost/api/v1/search/global?q=late+early'));
  expect((await response.json()).results[0].snippet).toBe('EARLY ' + 'x'.repeat(154) + '...');
  expect(prisma.personalBill.findMany).toHaveBeenLastCalledWith(expect.objectContaining({
    select: expect.not.objectContaining({ notes: true }),
  }));
});
