import { auth } from '@clerk/nextjs/server';
import { prisma } from '@/lib/db';
import { GET as getOverview } from '@/app/api/v1/dashboard/overview/route';
import { GET as getRecords } from '@/app/api/v1/records/summary/route';
import { GET as getNavigation } from '@/app/api/v1/dashboard/navigation/route';

jest.mock('@clerk/nextjs/server', () => ({ auth: jest.fn(), currentUser: jest.fn() }));
jest.mock('@/lib/db', () => ({
  prisma: {
    user: { findFirst: jest.fn() },
    document: { count: jest.fn(), findMany: jest.fn(), aggregate: jest.fn() },
    personalSubscription: { count: jest.fn(), findMany: jest.fn() },
    personalBill: { findMany: jest.fn(), aggregate: jest.fn() },
    personalWarranty: { count: jest.fn(), findMany: jest.fn() },
    lifeAsset: { findMany: jest.fn() },
    lifeReminder: { count: jest.fn(), findMany: jest.fn() },
  },
}));

const authenticate = auth as unknown as jest.Mock;
const account = prisma.user.findFirst as jest.Mock;

beforeEach(() => {
  jest.resetAllMocks();
  authenticate.mockResolvedValue({ userId: 'clerk-a' });
  account.mockResolvedValue({ id: 'user-a', organizationId: 'org-a', organization: { planType: 'PROFESSIONAL', subscriptionStatus: 'ACTIVE' } });
  (prisma.document.count as jest.Mock).mockResolvedValue(0);
  (prisma.document.findMany as jest.Mock).mockResolvedValue([]);
  (prisma.document.aggregate as jest.Mock).mockResolvedValue({ _count: { _all: 0 }, _sum: { size: null } });
  (prisma.personalSubscription.count as jest.Mock).mockResolvedValue(0);
  (prisma.personalSubscription.findMany as jest.Mock).mockResolvedValue([]);
  (prisma.personalBill.findMany as jest.Mock).mockResolvedValue([]);
  (prisma.personalBill.aggregate as jest.Mock).mockResolvedValue({ _count: { _all: 0 }, _sum: { amount: null } });
  (prisma.personalWarranty.count as jest.Mock).mockResolvedValue(0);
  (prisma.personalWarranty.findMany as jest.Mock).mockResolvedValue([]);
  (prisma.lifeAsset.findMany as jest.Mock).mockResolvedValue([]);
  (prisma.lifeReminder.count as jest.Mock).mockResolvedValue(0);
  (prisma.lifeReminder.findMany as jest.Mock).mockResolvedValue([]);
});

test.each([getOverview, getRecords])('preserves the signed-out empty response', async (get) => {
  authenticate.mockResolvedValue({ userId: null });
  const response = await get();
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({ success: true, authenticated: false });
  expect(account).not.toHaveBeenCalled();
});

test.each([getOverview, getRecords])('reports a summary query failure without disclosing details', async (get) => {
  (prisma.personalBill.aggregate as jest.Mock).mockRejectedValue(new Error('Private diagnostic'));
  (prisma.personalBill.findMany as jest.Mock).mockRejectedValue(new Error('Private diagnostic'));
  const response = await get();
  expect(response.status).toBe(503);
  expect(await response.text()).not.toContain('Private diagnostic');
});

test('loads navigation storage and alerts without the full overview queries', async () => {
  const response = await getNavigation();
  expect(response.status).toBe(200);
  expect(response.headers.get('Cache-Control')).toBe('private, no-store');
  expect(await response.json()).toEqual({
    vaultStorageBytes: 0, vaultStorageFormatted: '0.0 MB of 10.0 GB', vaultStoragePercent: 0, upcomingActivity: [],
  });
  expect(prisma.document.aggregate).toHaveBeenCalledWith(expect.objectContaining({ where: { organizationId: 'org-a', deletedAt: null } }));
  expect(prisma.personalBill.aggregate).not.toHaveBeenCalled();
  expect(prisma.document.findMany).not.toHaveBeenCalled();
});

test('a paid vault plan does not inflate the personal subscription count', async () => {
  const response = await getOverview();
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({ authenticated: true, overviewStats: { activeSubscriptions: 0 } });
});
