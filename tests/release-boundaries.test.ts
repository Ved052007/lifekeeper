import { NextRequest } from 'next/server';
import { prisma } from '@/lib/db';
import { defaultVectorSearch } from '@/lib/ai/services/vector-search';
import { GET as getAuditLog } from '@/app/api/v1/audit-logs/[id]/route';
import { POST as search } from '@/app/api/v1/vectors/search/hybrid/route';
import { GET as listOrganizations } from '@/app/api/v1/admin/organizations/route';
import { GET as getSecurityDashboard } from '@/app/api/v1/admin/security/dashboard/route';

jest.mock('@clerk/nextjs/server', () => ({ auth: jest.fn() }));
jest.mock('@/lib/db', () => {
  const client = {
    user: { findFirst: jest.fn(), findUnique: jest.fn() },
    document: { findFirst: jest.fn() },
    auditLog: { findFirst: jest.fn() },
  };
  return { prisma: client, db: client };
});
jest.mock('@/lib/prisma', () => ({ prisma: jest.requireMock('@/lib/db').prisma }));
jest.mock('@/lib/ai/services/vector-search', () => ({ defaultVectorSearch: { hybridSearch: jest.fn() } }));

const signedIn = { userId: 'clerk-fixture' };
const member = { id: 'member-a', organizationId: 'workspace-a', role: 'OWNER' };

function request(path: string, body?: Record<string, unknown>) {
  return new NextRequest(`https://fixture.test${path}`, {
    method: body ? 'POST' : 'GET',
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}

beforeEach(() => {
  jest.resetAllMocks();
  jest.requireMock<{ auth: jest.Mock }>('@clerk/nextjs/server').auth.mockResolvedValue(signedIn);
  (prisma.user.findFirst as jest.Mock).mockResolvedValue(member);
  (prisma.user.findUnique as jest.Mock).mockResolvedValue(member);
});

test('audit detail reads use the current account and workspace', async () => {
  (prisma.auditLog.findFirst as jest.Mock).mockResolvedValue({ id: 'own-event' });
  const response = await getAuditLog(request('/api/v1/audit-logs/own-event'), {
    params: Promise.resolve({ id: 'own-event' }),
  });
  expect(response.status).toBe(200);
  expect(prisma.auditLog.findFirst).toHaveBeenCalledWith({
    where: { id: 'own-event', userId: member.id, organizationId: member.organizationId },
  });
});

test('audit detail returns a private 404 outside the current scope', async () => {
  (prisma.auditLog.findFirst as jest.Mock).mockResolvedValue(null);
  const response = await getAuditLog(request('/api/v1/audit-logs/unavailable'), {
    params: Promise.resolve({ id: 'unavailable' }),
  });
  expect(response.status).toBe(404);
  expect(await response.json()).toEqual({ error: 'Audit log not found' });
});

test('vector retrieval denies foreign workspaces before querying the provider', async () => {
  const response = await search(request('/api/v1/vectors/search/hybrid', {
    organizationId: 'workspace-b', query: 'synthetic record',
  }));
  expect(response.status).toBe(403);
  expect(defaultVectorSearch.hybridSearch).not.toHaveBeenCalled();
});

test('vector retrieval checks the active document in the current workspace', async () => {
  (prisma.document.findFirst as jest.Mock).mockResolvedValue(null);
  const response = await search(request('/api/v1/vectors/search/hybrid', {
    organizationId: member.organizationId, documentId: 'unavailable', query: 'synthetic record',
  }));
  expect(response.status).toBe(404);
  expect(prisma.document.findFirst).toHaveBeenCalledWith({
    where: { id: 'unavailable', organizationId: member.organizationId, deletedAt: null },
    select: { id: true },
  });
  expect(defaultVectorSearch.hybridSearch).not.toHaveBeenCalled();
});

test('a workspace owner cannot list other organizations', async () => {
  const response = await listOrganizations(request('/api/v1/admin/organizations'));
  expect(response.status).toBe(403);
});

test('a workspace owner cannot read security data outside their organization', async () => {
  const response = await getSecurityDashboard(request('/api/v1/admin/security/dashboard?organizationId=workspace-b'));
  expect(response.status).toBe(403);
});
