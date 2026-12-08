import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

// Reproduce the tracked working files, including staged and unstaged overlays.
// Ignored configuration, dependencies and local uploads never enter the snapshot.
const git = (...args) => execFileSync('git', args, { maxBuffer: 16 * 1024 * 1024 });
const root = git('rev-parse', '--show-toplevel').toString().trim();
const cache = path.join(root, '.cache', 'evolution');
const name = process.argv[2] ?? 'phase-zero';
assert.match(name, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const destination = path.join(cache, name);
assert.ok(!existsSync(destination), 'Use a new snapshot name for each run');
mkdirSync(destination, { recursive: true });

const digest = data => createHash('sha256').update(data).digest('hex');
const staged = git('-C', root, 'diff', '--cached', '--binary', '--no-ext-diff');
const unstaged = git('-C', root, 'diff', '--binary', '--no-ext-diff');
const paths = new Set(git('-C', root, 'ls-files', '-z').toString().split('\0').filter(Boolean));
const files = {};
const present = [...paths].sort().filter(file => existsSync(path.join(root, file)));
for (const file of present) {
  const parts = file.split('/');
  assert.ok(parts.every(part => !['.git', '.cache', 'node_modules', '.local-uploads'].includes(part)));
  assert.ok(parts.every(part => !/^\.env(?:\.|$)/i.test(part) || part === '.env.example'));
  for (let index = 1; index <= parts.length; index++) {
    assert.ok(!lstatSync(path.join(root, ...parts.slice(0, index))).isSymbolicLink(), file);
  }
  const content = readFileSync(path.join(root, file));
  const target = path.join(destination, file);
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, content);
  files[file] = digest(content);
}

assert.equal(digest(git('-C', root, 'diff', '--cached', '--binary', '--no-ext-diff')), digest(staged));
assert.equal(digest(git('-C', root, 'diff', '--binary', '--no-ext-diff')), digest(unstaged));
const manifest = { head: git('-C', root, 'rev-parse', 'HEAD').toString().trim(), staged: digest(staged),
  unstaged: digest(unstaged), trackedFiles: present.length, files };
const manifestPath = path.join(cache, `${name}-snapshot.json`);
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
console.log(`${manifest.head} · ${present.length} tracked files · ${manifestPath}`);
