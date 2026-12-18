import { NextRequest } from 'next/server';
import { PATCH, POST } from '@/app/api/v1/billing/subscription/route';
import { POST as openShare } from '@/app/api/v1/shared/[token]/route';
import { GET as exportAccount } from '@/app/api/v1/account/export/route';
import { stripe } from '@/lib/stripe-server';
import { db } from '@/lib/db';

jest.mock('@clerk/nextjs/server', () => ({
  auth: async () => ({ userId: 'identity' }),
  currentUser: async () => ({ id: 'identity', emailAddresses: [] }),
}));
jest.mock('@/lib/db', () => {
  const models = ['folder', 'documentComparison', 'lifeGraphNode', 'lifeGraphEdge', 'lifeReadinessPlan',
    'lifeEvidencePack', 'lifeProfile', 'savedSearch', 'personalSubscription', 'personalBill', 'personalWarranty',
    'lifeAsset', 'lifeReminder', 'conversation'];
  const client = {
    ...Object.fromEntries(models.map(name => [name, { findMany: jest.fn().mockResolvedValue([{ id: name }]) }])),
    document: {
      findMany: jest.fn().mockResolvedValue([{ id: 'document' }]),
      findFirst: jest.fn().mockResolvedValue(null),
    },
    organization: { findUnique: jest.fn().mockResolvedValue({ id: 'org', stripeCustomerId: 'cus' }) },
    user: { findUnique: jest.fn().mockResolvedValue({ id: 'owner', organizationId: 'org', role: 'OWNER' }) },
    subscription: {
      findMany: jest.fn().mockResolvedValue([{ planType: 'STARTER' }]),
      findFirst: jest.fn().mockResolvedValue({ id: 'local', stripeSubscriptionId: 'sub', planType: 'STARTER' }),
      count: jest.fn().mockResolvedValue(1), update: jest.fn(),
    },
  };
  return { db: client, prisma: client };
});
jest.mock('@/lib/stripe-server', () => ({ stripe: {
  subscriptions: { cancel: jest.fn(), retrieve: jest.fn().mockResolvedValue({
    id: 'sub', status: 'active', customer: 'cus', items: { data: [{ id: 'item', quantity: 2 }] },
  }) },
  checkout: { sessions: { create: jest.fn() } },
  billingPortal: { sessions: { create: jest.fn().mockResolvedValue({ id: 'portal', url: 'https://example.test/confirm' }) } },
} }));
jest.mock('@/lib/stripe', () => ({ getSubscriptionPlans: async () => ({ PROFESSIONAL: { priceId: 'next' } }) }));
jest.mock('@/lib/audit/crud-audit-logger', () => ({ crudAuditLogger: { logBillingOperation: jest.fn().mockResolvedValue(null) } }));
jest.mock('@/lib/subscription-sync', () => ({}));
jest.mock('@/lib/cache', () => ({}));
jest.mock('@/lib/usage-tracking', () => ({}));
jest.mock('@/lib/supabase', () => ({ supabaseAdmin: null }));
jest.mock('@/lib/rate-limit', () => ({
  checkRateLimit: async () => ({ success: true }), checkIPRateLimit: async () => ({ success: true }),
}));

const request = (method: string) => new NextRequest('https://example.test/api', {
  method, body: JSON.stringify({ planType: 'PROFESSIONAL' }),
});
const originalKey = process.env.STRIPE_SECRET_KEY;
beforeEach(() => { jest.clearAllMocks(); process.env.STRIPE_SECRET_KEY = 'test_only_fixture'; });
afterAll(() => {
  if (originalKey === undefined) delete process.env.STRIPE_SECRET_KEY;
  else process.env.STRIPE_SECRET_KEY = originalKey;
});

test('ordinary members cannot create a plan change session', async () => {
  (db.user.findUnique as jest.Mock).mockResolvedValueOnce({ id: 'member', role: 'MEMBER', organizationId: 'org' });
  expect((await PATCH(request('PATCH'))).status).toBe(403);
  expect(stripe.billingPortal.sessions.create).not.toHaveBeenCalled();
});

test('new checkout refuses to replace an active plan', async () => {
  expect((await POST(request('POST'))).status).toBe(409);
  expect(stripe.checkout.sessions.create).not.toHaveBeenCalled();
  expect(stripe.subscriptions.cancel).not.toHaveBeenCalled();
  expect(db.subscription.update).not.toHaveBeenCalled();
});
test('a plan change requires confirmation on the same subscription item', async () => {
  const response = await PATCH(request('PATCH'));
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({ checkoutUrl: 'https://example.test/confirm' });
  expect(stripe.billingPortal.sessions.create).toHaveBeenCalledWith(expect.objectContaining({
    customer: 'cus', flow_data: expect.objectContaining({
      type: 'subscription_update_confirm',
      subscription_update_confirm: { subscription: 'sub', items: [{ id: 'item', price: 'next', quantity: 2 }] },
    }),
  }));
  expect(stripe.subscriptions.cancel).not.toHaveBeenCalled();
  expect(stripe.checkout.sessions.create).not.toHaveBeenCalled();
  expect(db.subscription.update).not.toHaveBeenCalled();
});
test('a failed portal session leaves billing intact', async () => {
  (stripe.billingPortal.sessions.create as jest.Mock).mockRejectedValueOnce(new Error('offline'));
  expect((await PATCH(request('PATCH'))).status).toBeGreaterThanOrEqual(400);
  expect(stripe.subscriptions.cancel).not.toHaveBeenCalled();
  expect(db.subscription.update).not.toHaveBeenCalled();
});
test.each([true, false])('public link lookups exclude archived and rejected documents, download=%s', async download => {
  const req = new NextRequest('https://example.test/shared', { method: 'POST', body: JSON.stringify({ download }) });
  const response = await openShare(req, { params: Promise.resolve({ token: 'a'.repeat(64) }) });
  expect(response.status).toBe(404);
  expect(db.document.findFirst).toHaveBeenCalledWith({ where: expect.objectContaining({
    deletedAt: null, workflowStatus: { notIn: ['ARCHIVED', 'REJECTED'] }, organization: { deletedAt: null },
  }) });
});
test('export includes structured records and isolates user-owned collections and sharing secrets', async () => {
  const response = await exportAccount(new NextRequest('https://example.test/export'));
  const result = await response.json();
  expect(result.data).toMatchObject({ comparisons: [{ id: 'documentComparison' }], evidencePacks: [{ id: 'lifeEvidencePack' }],
    readinessPlans: [{ id: 'lifeReadinessPlan' }], graphEdges: [{ id: 'lifeGraphEdge' }] });
  for (const model of [db.savedSearch, db.lifeProfile, db.conversation]) {
    expect(model.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ userId: 'owner', organizationId: 'org' }),
    }));
  }
  const select = (db.document.findMany as jest.Mock).mock.calls[0][0].select;
  expect(select).toMatchObject({ analysis: true, extractedText: true, workflowStatus: true });
  expect(select.sharing).toBeUndefined();
  expect(select.filePath).toBeUndefined();
  expect(response.headers.get('cache-control')).toContain('no-store');
});
