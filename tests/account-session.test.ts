import { NextRequest } from 'next/server';
import { GET, PATCH } from '@/app/api/v1/user/route';
import { POST as initialize } from '@/app/api/v1/user/init/route';
import { POST as sync } from '@/app/api/v1/user/sync/route';

const mockSession = jest.fn();
const mockUpdate = jest.fn();
const mockCache = jest.fn();
jest.mock('@clerk/nextjs/server', () => ({ auth: async () => ({ userId: 'fixture' }) }));
jest.mock('@/lib/db', () => ({ db: { user: { update: (...args: unknown[]) => mockUpdate(...args) } } }));
jest.mock('@/lib/auth', () => ({ getCurrentUser: () => mockSession() }));
jest.mock('@/lib/cache', () => ({ cacheManager: { withCache: () => mockCache() } }));
jest.mock('@/lib/usage-tracking', () => ({}));

const account = { id: 'local', clerkId: 'fixture', organizationId: 'org', role: 'VIEWER',
  organization: { id: 'org', name: 'Fixture', slug: 'fixture' } };
const update = (body: object) => PATCH(new NextRequest('http://localhost/api/v1/user', {
  method: 'PATCH', body: JSON.stringify(body),
}));

beforeEach(() => {
  jest.resetAllMocks();
  mockSession.mockResolvedValue(account);
  mockCache.mockResolvedValue({ cached: true, data: { id: 'fixture' } });
});

test('revocation applies before cached preferences and all session provisioning routes', async () => {
  const first = await GET();
  expect(first.headers.get('cache-control')).toContain('no-store');
  expect(await first.json()).toMatchObject({ data: { role: 'VIEWER', organization: account.organization } });
  mockSession.mockResolvedValue(null);
  for (const response of [await GET(), await initialize(), await sync(), await update({ emailOptIn: true })]) {
    expect(response.status).toBe(403);
  }
  expect(mockCache).toHaveBeenCalledTimes(1);
  expect(mockUpdate).not.toHaveBeenCalled();
});

test('profile changes accept only preferences and guard workspace membership at write time', async () => {
  for (const invalid of [{ role: 'OWNER' }, { organizationId: 'other' }, { deletedAt: null },
    { timezone: 'unknown/invalid' }, { emailOptIn: true, clerkId: 'other' }, {}]) {
    expect((await update(invalid)).status).toBe(400);
  }
  expect(mockUpdate).not.toHaveBeenCalled();
  mockUpdate.mockResolvedValue({ timezone: 'Asia/Kolkata' });
  expect((await update({ timezone: 'Asia/Kolkata' })).status).toBe(200);
  expect(mockUpdate).toHaveBeenCalledWith(expect.objectContaining({
    where: { id: 'local', clerkId: 'fixture', organizationId: 'org', deletedAt: null, organization: { deletedAt: null } },
    data: { timezone: 'Asia/Kolkata', lastActiveAt: expect.any(Date) },
  }));
});
