import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

export const identityHeader = 'x-lifekeeper-phase-zero';
export const fixtureIds = Object.fromEntries(['owner', 'editor', 'viewer', 'foreign', 'platform'].map(role => [role, `user_phase_zero_${role}`]));

export function fixtureEnvironment(extra = {}) {
  const os = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
    /^(PATH|PATHEXT|SystemRoot|TEMP|TMP|HOME|USERPROFILE|APPDATA|LOCALAPPDATA|COMSPEC|OS|NUMBER_OF_PROCESSORS|SYSTEMDRIVE|WINDIR)$/i.test(key)));
  return { ...os, NEXT_TELEMETRY_DISABLED: '1', DOCLING_ENABLED: 'false',
    PLATFORM_ADMIN_CLERK_IDS: fixtureIds.platform, ...extra };
}

export const clerkKeys = {
  NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: `pk_test_${Buffer.from('phase-zero.example.test$').toString('base64url')}`,
  CLERK_SECRET_KEY: 'sk_test_phase_zero_local_synthetic_only',
};

export function snapshot(name) {
  assert.match(name ?? '', /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  const base = realpathSync('.cache/evolution');
  const project = path.join(base, name);
  assert.equal(realpathSync(project), project);
  assert.ok(existsSync(path.join(base, `${name}-snapshot.json`)), 'Create the snapshot first');
  for (const file of ['.env', '.env.local', '.env.development', '.env.development.local', '.env.production', '.env.production.local']) {
    assert.ok(!existsSync(path.join(project, file)), `Unexpected configuration in snapshot: ${file}`);
  }
  const output = path.join(base, `${name}-evidence`);
  mkdirSync(output, { recursive: true });
  return { project, output, require: createRequire(path.join(project, 'package.json')) };
}

export function launch(executable, args, cwd, env, log) {
  const fd = openSync(log, 'w');
  const child = spawn(executable, args, { cwd, env, windowsHide: true, stdio: ['ignore', fd, fd] });
  child.on('error', error => console.error(`${path.basename(executable)}: ${error.code}`));
  closeSync(fd);
  return child;
}

export function stop(child) {
  if (!child?.pid || child.exitCode !== null) return;
  if (process.platform === 'win32') {
    const result = spawnSync('taskkill.exe', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
    if (result.status !== 0) child.kill();
  } else {
    child.kill();
  }
}

export async function localPort(host = '127.0.0.1') {
  const listener = createServer();
  await new Promise((resolve, reject) => listener.once('error', reject).listen(0, host, resolve));
  const port = listener.address().port;
  await new Promise((resolve, reject) => listener.close(error => error ? reject(error) : resolve()));
  return port;
}

export async function until(label, callback, timeout = 90000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const result = await callback();
    if (result) return result;
    await delay(400);
  }
  assert.fail(`Timed out waiting for ${label}`);
}

export async function waitForHTTP(child, url) {
  return until(url, async () => {
    assert.ok(child.pid && child.exitCode === null, 'Server process exited');
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(2000), redirect: 'manual' });
      await response.body?.cancel();
      return response.ok;
    } catch (error) {
      if (error.name !== 'TimeoutError' && error.cause?.code !== 'ECONNREFUSED') throw error;
      return false;
    }
  });
}

export function replaceFixtureFile(project, relative, oldText, replacement) {
  const file = path.join(project, relative);
  const contents = readFileSync(file, 'utf8').replaceAll('\r\n', '\n');
  assert.ok(contents.includes(oldText), `Fixture anchor missing in ${relative}`);
  writeFileSync(file, contents.replace(oldText, replacement));
}
