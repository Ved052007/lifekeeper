import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';

function readConfig(host: string, mode = 'live', secretMode = mode, proxyUrl = '') {
  const encoded = Buffer.from(host + '$').toString('base64').replace(/=+$/, '');
  return spawnSync(process.execPath, ['--input-type=module', '-e', `
    import config from './next.config.mjs';
    const [rule] = await config.headers();
    console.log(rule.headers.find(h => h.key === 'Content-Security-Policy').value);
  `], {
    encoding: 'utf8',
    env: {
      NODE_ENV: 'production',
      NEXT_PUBLIC_APP_URL: 'https://example.vercel.app',
      NEXT_PUBLIC_CLERK_PROXY_URL: proxyUrl,
      NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: 'pk_' + mode + '_' + encoded,
      CLERK_SECRET_KEY: 'sk_' + secretMode + '_synthetic_fixture',
    },
  });
}

for (const [mode, host] of [['live', 'clerk.example.org'], ['test', 'fixture.clerk.accounts.dev']]) {
  test(mode + ' Clerk policy allows the configured frontend and protection services', () => {
    const { status, stdout, stderr } = readConfig(host, mode);
    assert.equal(status, 0, stderr);
    const policy = new Map(stdout.trim().split('; ').map(rule => {
      const [directive, ...sources] = rule.split(' ');
      return [directive, sources] as const;
    }));
    for (const directive of ['script-src', 'script-src-elem', 'connect-src', 'frame-src', 'style-src']) {
      assert.ok(policy.get(directive)?.includes('https://' + host), directive);
    }
    for (const directive of ['script-src', 'script-src-elem', 'frame-src']) {
      assert.ok(policy.get(directive)?.includes('https://challenges.cloudflare.com'));
      assert.ok(policy.get(directive)?.includes('https://*.protect.clerk.com'));
    }
    assert.ok(policy.get('connect-src')?.includes('https://*.protect.clerk.com:*'));
    assert.ok(policy.get('worker-src')?.includes("'self'"));
    assert.ok(policy.get('worker-src')?.includes('blob:'));
    assert.doesNotMatch(stdout, /\*\.clerk\.accounts\.dev/);
    if (mode === 'live') assert.doesNotMatch(stdout, /clerk\.accounts\.dev|clerk\.dev/);
  });
}

test('production rejects malformed origins, development hosts with live keys and mismatched modes', () => {
  for (const host of ['clerk.example.org; script-src *', 'clerk.example.org/path', '*.example.org',
    'user@clerk.example.org', 'clerk.example.org:444', 'clerk..example.org', 'fixture.clerk.accounts.dev']) {
    assert.match(readConfig(host).stderr, /Configure matching Clerk/);
  }
  assert.match(readConfig('clerk.example.org', 'live', 'test').stderr, /Configure matching Clerk/);
});

test('Clerk proxy requires live credentials and the exact HTTPS app origin and path', () => {
  const valid = 'https://example.vercel.app/__clerk';
  assert.equal(readConfig('clerk.example.org', 'live', 'live', valid).status, 0);
  assert.match(readConfig('fixture.clerk.accounts.dev', 'test', 'test', valid).stderr, /Clerk proxy requires/);
  for (const proxy of ['https://other.example.org/__clerk', valid + '?other', valid + '/extra', valid.replace('https:', 'http:')]) {
    assert.match(readConfig('clerk.example.org', 'live', 'live', proxy).stderr, /Clerk proxy requires/);
  }
});
