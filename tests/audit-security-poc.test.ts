import crypto from 'crypto';
import { NextRequest } from 'next/server';

const mockAuthState: { userId: string | null } = { userId: null };
const mockUserRecords = new Map<string, { id: string; clerkId: string; organizationId: string; role: string }>();

jest.mock('@clerk/nextjs/server', () => ({
  auth: jest.fn(async () => ({ userId: mockAuthState.userId })),
}));

jest.mock('@/lib/db', () => {
  const userApi = {
    findUnique: jest.fn(async ({ where }: any) => {
      if (where?.clerkId) {
        return mockUserRecords.get(where.clerkId) ?? null;
      }
      return null;
    }),
  };
  const emptyList = jest.fn(async () => []);
  const dbObj = {
    $queryRaw: jest.fn(async () => []),
    user: userApi,
    document: { count: jest.fn(async () => 0), findMany: emptyList },
    personalSubscription: { findMany: emptyList },
    personalBill: { findMany: emptyList },
    personalWarranty: { findMany: emptyList },
    lifeAsset: { findMany: emptyList },
    lifeReminder: { findMany: emptyList },
  };
  return { prisma: dbObj, db: dbObj };
});

import { isAdmin, verifyAdminAccess } from '@/lib/auth/admin-auth';
import { POST as githubDiscordPost } from '@/app/api/webhooks/github-discord/route';
import { POST as uploadPost, OPTIONS as uploadOptions } from '@/app/api/v1/upload/route';
import { LifeAssistantOrchestrator } from '@/lib/ai/assistant/orchestrator';

describe('Lifekeeper Security Audit & AI Grounding PoC Suite', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    jest.clearAllMocks();
    mockUserRecords.clear();
    mockAuthState.userId = null;
    process.env = {
      ...originalEnv,
      NODE_ENV: 'production',
      PLATFORM_ADMIN_USER_IDS: 'clerk_platform_admin',
    };

    mockUserRecords.set('clerk_alice', {
      id: 'usr_alice',
      clerkId: 'clerk_alice',
      organizationId: 'org_alice',
      role: 'OWNER',
    });
    mockUserRecords.set('clerk_bob', {
      id: 'usr_bob',
      clerkId: 'clerk_bob',
      organizationId: 'org_bob',
      role: 'OWNER',
    });
    mockUserRecords.set('clerk_member', {
      id: 'usr_member',
      clerkId: 'clerk_member',
      organizationId: 'org_alice',
      role: 'MEMBER',
    });
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  test('P0-1: Regular org OWNER cannot access global platform admin controls (isAdmin)', async () => {
    mockAuthState.userId = 'clerk_alice';
    expect(await isAdmin()).toBe(false);

    mockAuthState.userId = 'clerk_platform_admin';
    expect(await isAdmin()).toBe(true);
  });

  test('P0-1: Cross-tenant admin config access (IDOR) is blocked while own-org OWNER is allowed', async () => {
    mockAuthState.userId = 'clerk_alice';

    // Alice tries to access Bob's organization config -> 403 Forbidden
    const crossTenant = await verifyAdminAccess('org_bob');
    expect(crossTenant.authorized).toBe(false);
    expect(crossTenant.status).toBe(403);

    // Alice tries global config without organizationId -> 403 Forbidden
    const globalAttempt = await verifyAdminAccess(undefined);
    expect(globalAttempt.authorized).toBe(false);
    expect(globalAttempt.status).toBe(403);

    // Alice accesses her own organization config -> 200 Authorized
    const ownOrg = await verifyAdminAccess('org_alice');
    expect(ownOrg.authorized).toBe(true);
    expect(ownOrg.status).toBe(200);

    // Non-admin MEMBER in Alice's org -> 403 Forbidden
    mockAuthState.userId = 'clerk_member';
    const memberAttempt = await verifyAdminAccess('org_alice');
    expect(memberAttempt.authorized).toBe(false);
    expect(memberAttempt.status).toBe(403);

    // Platform admin can access any organization -> 200 Authorized
    mockAuthState.userId = 'clerk_platform_admin';
    const platformAttempt = await verifyAdminAccess('org_bob');
    expect(platformAttempt.authorized).toBe(true);
    expect(platformAttempt.status).toBe(200);
  });

  test('P0-2: GitHub-Discord webhook rejects unconfigured (503) and unsigned/forged requests (401)', async () => {
    delete process.env.GITHUB_WEBHOOK_SECRET;
    process.env.DISCORD_GITHUB_WEBHOOK_URL = 'https://discord.com/api/webhooks/123/abc';

    const unconfiguredReq = new NextRequest('http://localhost:3000/api/webhooks/github-discord', {
      method: 'POST',
      headers: { 'x-github-event': 'push', 'content-type': 'application/json' },
      body: JSON.stringify({ ref: 'refs/heads/main' }),
    });
    const unconfiguredRes = await githubDiscordPost(unconfiguredReq);
    expect(unconfiguredRes.status).toBe(503);

    process.env.GITHUB_WEBHOOK_SECRET = 'super-secret-signing-key';

    // Unsigned request -> 401
    const unsignedReq = new NextRequest('http://localhost:3000/api/webhooks/github-discord', {
      method: 'POST',
      headers: { 'x-github-event': 'push', 'content-type': 'application/json' },
      body: JSON.stringify({ ref: 'refs/heads/main' }),
    });
    const unsignedRes = await githubDiscordPost(unsignedReq);
    expect(unsignedRes.status).toBe(401);

    // Forged signature -> 401
    const forgedReq = new NextRequest('http://localhost:3000/api/webhooks/github-discord', {
      method: 'POST',
      headers: {
        'x-github-event': 'push',
        'x-hub-signature-256': 'sha256=' + '0'.repeat(64),
        'content-type': 'application/json',
      },
      body: JSON.stringify({ ref: 'refs/heads/main' }),
    });
    const forgedRes = await githubDiscordPost(forgedReq);
    expect(forgedRes.status).toBe(401);

    // Valid signature on non-push event -> 200 without forwarding
    const rawBody = JSON.stringify({ zen: 'Keep it logically awesome.' });
    const validSig = 'sha256=' + crypto.createHmac('sha256', 'super-secret-signing-key').update(rawBody, 'utf8').digest('hex');
    const validPingReq = new NextRequest('http://localhost:3000/api/webhooks/github-discord', {
      method: 'POST',
      headers: {
        'x-github-event': 'ping',
        'x-hub-signature-256': validSig,
        'content-type': 'application/json',
      },
      body: rawBody,
    });
    const validPingRes = await githubDiscordPost(validPingReq);
    expect(validPingRes.status).toBe(200);
  });

  test('P0-3: Legacy upload route blocks path traversal in type, rejects HTML/SVG XSS files, and avoids wildcard CORS', async () => {
    mockAuthState.userId = 'clerk_alice';

    // 1. Path traversal attempt in `type`
    const traversalForm = new FormData();
    traversalForm.append('file', new File(['safe'], 'avatar.png', { type: 'image/png' }));
    traversalForm.append('type', '../../org_bob/private');
    const traversalReq = new NextRequest('http://localhost:3000/api/v1/upload', {
      method: 'POST',
      body: traversalForm,
    });
    const traversalRes = await uploadPost(traversalReq);
    expect(traversalRes.status).toBe(400);
    const traversalJson = await traversalRes.json();
    expect(traversalJson.code).toBe('INVALID_UPLOAD_TYPE');

    // 2. HTML XSS upload attempt as `document`
    const htmlForm = new FormData();
    htmlForm.append('file', new File(['<script>alert(1)</script>'], 'payload.html', { type: 'text/html' }));
    htmlForm.append('type', 'document');
    const htmlReq = new NextRequest('http://localhost:3000/api/v1/upload', {
      method: 'POST',
      body: htmlForm,
    });
    const htmlRes = await uploadPost(htmlReq);
    expect(htmlRes.status).toBe(400);
    const htmlJson = await htmlRes.json();
    expect(htmlJson.code).toBe('INVALID_FILE_TYPE');

    // 3. SVG XSS upload attempt as `attachment`
    const svgForm = new FormData();
    svgForm.append('file', new File(['<svg onload="alert(1)"/>'], 'icon.svg', { type: 'image/svg+xml' }));
    svgForm.append('type', 'attachment');
    const svgReq = new NextRequest('http://localhost:3000/api/v1/upload', {
      method: 'POST',
      body: svgForm,
    });
    const svgRes = await uploadPost(svgReq);
    expect(svgRes.status).toBe(400);

    // 4. OPTIONS preflight does not return wildcard CORS '*'
    const optReq = new NextRequest('http://localhost:3000/api/v1/upload', { method: 'OPTIONS' });
    const optRes = await uploadOptions(optReq);
    expect(optRes.headers.get('Access-Control-Allow-Origin')).not.toBe('*');
  });

  test('AI Assistant grounding: missing-answer queries do not fabricate document facts or citations', async () => {
    delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    delete process.env.GEMINI_API_KEY;

    const result = await LifeAssistantOrchestrator.process({
      messages: [
        {
          role: 'user',
          content: 'What is the policy number and expiration date on my non-existent yacht insurance document?',
        },
      ],
      context: {
        organizationId: 'org_alice',
        userId: 'usr_alice',
      },
    });

    expect(result.citations).toEqual([]);
    expect(result.linkedRecords).toEqual([]);
    expect(result.reply.toLowerCase()).toMatch(/could not find|couldn't find|no .*found/);
  });
});
