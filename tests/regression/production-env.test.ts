import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

// The validator only inspects configuration. No credential or host is real.
const fixture = {
  DATABASE_URL: 'postgresql://localhost/fixture', DIRECT_URL: 'postgresql://localhost/fixture',
  ENCRYPTION_KEY: 'x'.repeat(32), NEXT_PUBLIC_APP_URL: 'https://app.invalid',
  CLERK_SECRET_KEY: 'sk_live_fixture', NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: 'pk_live_fixture',
  CLERK_WEBHOOK_SECRET: 'fixture', SUPABASE_SERVICE_ROLE_KEY: 'fixture',
  NEXT_PUBLIC_SUPABASE_URL: 'https://storage.invalid', PINECONE_API_KEY: 'fixture',
  PINECONE_INDEX_NAME: 'fixture', INNGEST_EVENT_KEY: 'fixture', INNGEST_SIGNING_KEY: 'fixture',
  CRON_SECRET: 'fixture', STRIPE_SECRET_KEY: 'rk_live_fixture', STRIPE_WEBHOOK_SECRET: 'fixture',
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: 'pk_live_fixture', INTERNAL_API_KEY: 'fixture',
  DOCLING_ENABLED: 'true', DOCLING_SERVICE_URL: 'https://ocr.invalid', DOCLING_API_TOKEN: 'fixture',
  UPSTASH_REDIS_REST_URL: 'https://cache.invalid', UPSTASH_REDIS_REST_TOKEN: 'fixture',
};

test('production validation rejects test billing keys and unsafe service URLs without printing credentials', () => {
  const run = (overrides: Record<string, string>) => spawnSync(process.execPath, ['scripts/validate-production-env.mjs'], {
    env: { ...fixture, ...overrides, NODE_ENV: 'production' }, encoding: 'utf8',
  });
  assert.equal(run({}).status, 0);
  for (const [key, value] of Object.entries({
    STRIPE_SECRET_KEY: 'sk_test_private', NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: 'pk_test_private',
    DOCLING_SERVICE_URL: 'http://ocr.invalid', UPSTASH_REDIS_REST_URL: 'https://private@cache.invalid',
  })) {
    const result = run({ [key]: value });
    assert.equal(result.status, 1);
    assert.doesNotMatch(result.stdout + result.stderr, /private|fixture/);
  }
});
