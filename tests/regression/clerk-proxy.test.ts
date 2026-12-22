import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NextRequest, type NextFetchEvent } from 'next/server';

test('Clerk proxy enforces the canonical host and excludes deployment credentials', async (t) => {
  const origin = 'https://example.vercel.app';
  process.env.NEXT_PUBLIC_APP_URL = origin;
  process.env.NEXT_PUBLIC_CLERK_PROXY_URL = origin + '/__clerk';
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY = 'pk_live_' + Buffer.from('clerk.example.org$').toString('base64');
  process.env.CLERK_SECRET_KEY = 'sk_live_synthetic_fixture';
  const { proxy, config } = await import('../../src/proxy');
  assert.ok(config.matcher.includes('/__clerk/(.*)'));
  const event = {} as NextFetchEvent;
  const fetchSpy = t.mock.method(globalThis, 'fetch', async () => new Response('ok'));
  const path = '/__clerk/npm/@clerk/clerk-js@6/dist/clerk.browser.js';
  const rejected = await proxy(new NextRequest(origin + path, { headers: { host: 'other.example.org' } }), event);
  assert.ok(rejected instanceof Response);
  assert.equal(rejected.status, 404);
  assert.equal(fetchSpy.mock.callCount(), 0);
  const response = await proxy(new NextRequest(origin + path + '?version=6&x-vercel-protection-bypass=private', {
    headers: {
      host: 'example.vercel.app',
      'x-forwarded-host': 'other.example.org',
      'x-forwarded-proto': 'http',
      'x-vercel-protection-bypass': 'private',
      authorization: 'Bearer private',
      referer: origin + '/?x-vercel-protection-bypass=private',
      cookie: '_vercel_jwt=private; __client=fixture; unrelated=private',
    },
  }), event);
  assert.ok(response instanceof Response);
  assert.equal(response.status, 200);
  assert.equal(fetchSpy.mock.callCount(), 1);
  const [url, options] = fetchSpy.mock.calls[0].arguments;
  assert.equal(String(url), 'https://frontend-api.clerk.dev' + path.slice('/__clerk'.length) + '?version=6');
  const headers = new Headers(options?.headers);
  assert.equal(headers.get('clerk-proxy-url'), origin + '/__clerk');
  assert.equal(headers.get('cookie'), '__client=fixture');
  assert.doesNotMatch(JSON.stringify([...headers]), /private|other\.example/);
  const posted = await proxy(new NextRequest(origin + '/__clerk/v1/client/sign_ins', {
    method: 'POST', body: 'fixture=1', headers: { host: 'example.vercel.app' },
  }), event);
  assert.ok(posted instanceof Response);
  assert.equal(posted.status, 200);
  assert.equal(await new Response(fetchSpy.mock.calls[1].arguments[1]?.body).text(), 'fixture=1');
});
