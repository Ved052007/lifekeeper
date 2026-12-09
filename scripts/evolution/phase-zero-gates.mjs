import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { closeSync, openSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { clerkKeys, fixtureEnvironment, snapshot } from './phase-zero-local.mjs';

const { project, output } = snapshot(process.argv[2]);
const mode = process.argv[3];
const npm = process.platform === 'win32'
  ? [process.execPath, path.join(path.dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js')]
  : ['npm'];
const node = process.execPath;
const env = fixtureEnvironment({ ...clerkKeys, NODE_OPTIONS: '--max-old-space-size=4096' });
if (process.env.PHASE0_FONT_FIXTURE) env.NEXT_FONT_GOOGLE_MOCKED_RESPONSES = path.resolve(process.env.PHASE0_FONT_FIXTURE);
if (process.env.PHASE0_PRISMA_SCHEMA_ENGINE) env.PRISMA_SCHEMA_ENGINE_BINARY = path.resolve(process.env.PHASE0_PRISMA_SCHEMA_ENGINE);
if (process.env.PHASE0_PRISMA_QUERY_ENGINE) env.PRISMA_QUERY_ENGINE_LIBRARY = path.resolve(process.env.PHASE0_PRISMA_QUERY_ENGINE);
const gates = {
  prepare: [
    ['prisma', [...npm, 'run', 'db:generate']],
    ['routes', [node, 'node_modules/next/dist/bin/next', 'typegen']],
  ],
  checks: [
    ['type-check', [...npm, 'run', 'type-check', '--', '--incremental', 'false', '--pretty', 'false']],
    ['type-check-all', [...npm, 'run', 'type-check:all', '--', '--incremental', 'false', '--pretty', 'false']],
    ['lint', [...npm, 'run', 'lint', '--', '--format', 'json', '--output-file', path.join(output, 'eslint.json')]],
    ['jest', [...npm, 'test', '--', '--runInBand', '--silent']],
    ['regressions', [...npm, 'run', 'test:regression']],
    ['migrations', [...npm, 'run', 'test:migrations']],
    ['src-jest', [node, 'node_modules/jest/bin/jest.js', '--roots', 'src', '--runInBand', '--silent']],
  ],
  build: [['build', [...npm, 'run', 'build']]],
};
assert.ok(Object.hasOwn(gates, mode), 'Choose prepare, checks or build');
const results = [];
for (const [name, [executable, ...args]] of gates[mode]) {
  const log = path.join(output, `${name}.log`);
  const fd = openSync(log, 'w');
  const started = performance.now();
  const result = spawnSync(executable, args, { cwd: project, env, windowsHide: true, stdio: ['ignore', fd, fd] });
  closeSync(fd);
  if (result.error) throw result.error;
  results.push({ name, executable, args, exit: result.status, signal: result.signal, elapsedMs: Math.round(performance.now() - started), log });
  console.log(`${name}: exit ${result.status} · ${log}`);
}
writeFileSync(path.join(output, `gates-${mode}.json`), JSON.stringify(results, null, 2));
process.exitCode = results.some(result => result.exit !== 0) ? 1 : 0;
