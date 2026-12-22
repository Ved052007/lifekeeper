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
    personalBill: { findMany: jest.fn(), groupBy: jest.fn() },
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
  account.mockResolvedValue({ id: 'user-a', clerkId: 'clerk-a', organizationId: 'org-a', organization: { planType: 'PROFESSIONAL', subscriptionStatus: 'ACTIVE' } });
  (prisma.document.count as jest.Mock).mockResolvedValue(0);
  (prisma.document.findMany as jest.Mock).mockResolvedValue([]);
  (prisma.document.aggregate as jest.Mock).mockResolvedValue({ _count: { _all: 0 }, _sum: { size: null } });
  (prisma.personalSubscription.count as jest.Mock).mockResolvedValue(0);
  (prisma.personalSubscription.findMany as jest.Mock).mockResolvedValue([]);
  (prisma.personalBill.findMany as jest.Mock).mockResolvedValue([]);
  (prisma.personalBill.groupBy as jest.Mock).mockResolvedValue([]);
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
  (prisma.personalBill.groupBy as jest.Mock).mockRejectedValue(new Error('Private diagnostic'));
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
  expect(prisma.personalBill.groupBy).not.toHaveBeenCalled();
  expect(prisma.document.findMany).not.toHaveBeenCalled();
});

test('a paid vault plan does not inflate the personal subscription count', async () => {
  const response = await getOverview();
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({ authenticated: true, overviewStats: { activeSubscriptions: 0 } });
});

test('dashboard groups unpaid bills by currency and counts only current recurring subscriptions', async () => {
  (prisma.personalBill.groupBy as jest.Mock).mockResolvedValue([
    { currency: 'USD', _count: { _all: 2 }, amount: 6.095 },
    { currency: 'INR', _count: { _all: 1 }, amount: 42 },
  ]);
  const { overviewStats } = await (await getOverview()).json();
  expect(overviewStats.upcomingPayments).toBe(3);
  expect(overviewStats.upcomingPaymentsAmount).toMatch(/INR\s42\.00 · USD\s12\.20/);
  expect(prisma.personalBill.groupBy).toHaveBeenCalledWith(expect.objectContaining({
    by: ['currency', 'amount'], where: expect.objectContaining({ organizationId: 'org-a' }),
  }));
  expect(prisma.personalSubscription.count).toHaveBeenCalledWith({ where: {
    organizationId: 'org-a', status: 'ACTIVE', billingFrequency: { not: 'ONE_TIME' },
    OR: [{ startDate: null }, { startDate: { lte: expect.any(Date) } }],
  } });
});

test('records summary separates currencies and excludes trials, settled bills and unknown asset values', async () => {
  const plan = { status: 'ACTIVE', currency: 'INR', price: 120, billingFrequency: 'ANNUAL' };
  (prisma.personalSubscription.findMany as jest.Mock).mockResolvedValue([
    plan, { ...plan, currency: 'USD' }, { ...plan, status: 'TRIAL' },
  ]);
  (prisma.personalBill.findMany as jest.Mock).mockResolvedValue([
    { currency: 'INR', amount: 20, paymentStatus: 'OVERDUE' },
    { currency: 'USD', amount: 200, paymentStatus: 'PAID' },
    { currency: 'USD', amount: 99, paymentStatus: 'UPCOMING', paidAt: new Date('2031-01-01') },
  ]);
  (prisma.lifeAsset.findMany as jest.Mock).mockResolvedValue([
    { currency: 'USD', estimatedValue: 0, purchasePrice: 3 }, { currency: 'INR' },
  ]);
  const { metrics, counts } = await (await getRecords()).json();
  expect(counts.activeSubscriptions).toBe(2);
  expect(metrics).toEqual({
    monthlySubscriptionSpend: [{ currency: 'INR', amount: 10 }, { currency: 'USD', amount: 10 }],
    unpaidBillsTotal: [{ currency: 'INR', amount: 20 }],
    totalAssetValue: [{ currency: 'USD', amount: 0 }],
  });
});
