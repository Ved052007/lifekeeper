import { NextRequest } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { prisma } from '@/lib/db';
import { redis } from '@/lib/redis';
import { ABTestManager } from '@/lib/ai/ab-testing/ab-test-manager';
import { getProviderCredits } from '@/lib/ai/services/provider-credits';
import { GET as getMetrics } from '@/app/api/v1/ai/ab-testing/metrics/route';
import { GET as getCredits } from '@/app/api/v1/provider-credits/route';

jest.mock('@clerk/nextjs/server', () => ({ auth: jest.fn() }));
jest.mock('@/lib/db', () => ({ prisma: { aBTest: { findMany: jest.fn() }, aBTestResult: { findMany: jest.fn() } } }));
jest.mock('@/lib/redis', () => ({ redis: { get: jest.fn(), set: jest.fn() } }));
jest.mock('@/lib/ai/ai-service-manager', () => ({ AIServiceManager: {} }));

const request = () => new NextRequest('http://localhost/api/v1/ai/ab-testing/metrics?testId=synthetic');
const signInAs = (userId: string | null) => {
  jest.mocked(auth).mockResolvedValue({ userId } as Awaited<ReturnType<typeof auth>>);
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.replaceProperty(process, 'env', { ...process.env, PLATFORM_ADMIN_USER_IDS: 'operator',
    OPENAI_API_KEY: 'fixture', OPENROUTER_API_KEY: 'fixture', IMAGEROUTER_API_KEY: 'fixture', IMAGEROUTER_BASE_URL: '' });
});

afterEach(() => jest.restoreAllMocks());

test.each([[null, 401], ['owner', 403], ['viewer', 403]])('global reads reject %s before data access', async (id, status) => {
  signInAs(id);
  const network = jest.spyOn(globalThis, 'fetch');
  expect((await getMetrics(request())).status).toBe(status);
  expect((await getCredits()).status).toBe(status);
  await expect(ABTestManager.getInstance().getTestMetrics('synthetic', id)).rejects.toMatchObject({ status });
  await expect(getProviderCredits(id)).rejects.toMatchObject({ status });
  expect(prisma.aBTest.findMany).not.toHaveBeenCalled();
  expect(prisma.aBTestResult.findMany).not.toHaveBeenCalled();
  expect(redis.get).not.toHaveBeenCalled();
  expect(network).not.toHaveBeenCalled();
});

test('platform operator can read private aggregate metrics after backend initialization', async () => {
  signInAs('operator');
  const aggregate = { variantId: 'variant', totalRequests: 2, successfulRequests: 2 };
  (redis.get as jest.Mock).mockImplementation(async (key: string) =>
    key === 'ab_tests:active' ? [{ id: 'synthetic', startDate: '2026-12-01', variants: [{ id: 'variant' }] }] : aggregate);
  const response = await getMetrics(request());
  expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toBe('private, no-store');
  await expect(response.json()).resolves.toEqual({ metrics: [aggregate] });
  expect(redis.get).toHaveBeenCalledWith('ab_metrics:synthetic:variant');
});

test('provider failures remain unknown and a reported zero remains a verified zero', async () => {
  signInAs('operator');
  jest.spyOn(globalThis, 'fetch').mockImplementation(async url => {
    const host = new URL(String(url)).hostname;
    if (host === 'openrouter.ai') return Response.json({ data: { total_credits: 0, total_usage: 0 } });
    if (host === 'api.imagerouter.io') return Response.json({ error: 'Fixture unavailable' }, { status: 503 });
    return Response.json({ unexpected: 1 });
  });
  const response = await getCredits();
  expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toBe('private, no-store');
  const { credits } = await response.json();
  expect(credits.openai).toMatchObject({ status: 'unknown', available: false });
  expect(credits.imagerouter).toMatchObject({ status: 'unknown', available: false });
  expect(credits.openrouter).toMatchObject({ status: 'available', available: true, balance: '$0.00' });
});
