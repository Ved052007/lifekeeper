import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, symlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { browserReplay } from './phase-zero-browser.mjs';
import { localDatabase, seedDatabase } from './phase-zero-db.mjs';
import { fixtureEnvironment, fixtureIds, identityHeader, launch, localPort, replaceFixtureFile, snapshot, stop, until, waitForHTTP } from './phase-zero-local.mjs';
import { replayPolicy, requests } from './phase-zero-policy.mjs';
import { replayPhaseOne } from './phase-one-acceptance.mjs';
import { readLegacyDocument, replayRetiredRoutes } from './phase-two-acceptance.mjs';
import { replayPhaseThree } from './phase-three-acceptance.mjs';
import { replayPhaseFour } from './phase-four-acceptance.mjs';
import { replayEvidenceIntegrity } from './evidence-integrity-acceptance.mjs';
import { replayPhaseSix } from './phase-six-acceptance.mjs';

const context = snapshot(process.argv[2]);
const { project, output } = context;
const queueExe = process.env.PHASE0_INNGEST;
assert.ok(queueExe && path.isAbsolute(queueExe) && existsSync(queueExe), 'Set PHASE0_INNGEST to the Inngest executable');
const browserExe = process.env.PHASE0_CHROMIUM;
if (browserExe) assert.ok(path.isAbsolute(browserExe) && existsSync(browserExe), 'Use the full Chromium executable path');
const nonce = randomBytes(24).toString('hex');
const dev = path.join(output, `dev-${process.pid}`);
mkdirSync(dev);
const phase = process.argv[3];
const phaseSix = phase === '--phase-six';
const integrityReplay = phase === '--evidence-integrity' || phaseSix;
const retrievalReplay = phase === '--phase-four' || integrityReplay || phaseSix;
const captureReplay = phase === '--phase-three' || retrievalReplay;
const manifest = JSON.parse(readFileSync(`${project}-snapshot.json`, 'utf8'));
const runtimeFiles = Object.keys(manifest.files).filter(file =>
  /^(src\/|public\/|prisma\/|next\.config\.|tailwind\.config\.|postcss\.config\.|tsconfig(?:\.|\/)|package(?:-lock)?\.json$)/.test(file));
for (const relative of runtimeFiles) {
  const file = path.join(dev, relative);
  mkdirSync(path.dirname(file), { recursive: true });
  copyFileSync(path.join(project, relative), file);
}
symlinkSync(realpathSync(path.join(project, 'node_modules')), path.join(dev, 'node_modules'), process.platform === 'win32' ? 'junction' : 'dir');
let png;
if (captureReplay && process.env.PHASE0_OCR_LANGUAGE) {
  writeFileSync(path.join(dev, 'eng.traineddata'), gunzipSync(readFileSync(process.env.PHASE0_OCR_LANGUAGE)));
  png = await context.require('sharp')(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="240">
<rect width="1000" height="240" fill="white"/><text x="55" y="105" font-family="Arial" font-size="54">Synthetic Capture Receipt</text>
<text x="55" y="180" font-family="Arial" font-size="50">Amount USD 247.00</text></svg>`)).png().toBuffer();
}

function fontFixture() {
  if (process.env.PHASE0_FONT_FIXTURE) return path.resolve(process.env.PHASE0_FONT_FIXTURE);
  const staticRoot = path.join(project, '.next', 'static');
  const css = path.join(staticRoot, 'css');
  assert.ok(existsSync(css), 'Build before running the policy harness, or supply PHASE0_FONT_FIXTURE');
  const faces = readdirSync(css).filter(file => file.endsWith('.css'))
    .flatMap(file => readFileSync(path.join(css, file), 'utf8').match(/@font-face\{[^}]+\}/g) ?? []);
  const media = path.join(staticRoot, 'media').split(path.sep).join('/').replace(/^[a-z]:/i, '');
  const responses = Object.fromEntries(['DM Sans', 'DM Serif Display'].map(family => {
    const styles = faces.filter(face => face.includes('.p.woff2') && (face.includes(`font-family:${family};`) || face.includes(`font-family:"${family}";`)))
      .map(face => `/* latin */\n${face.replace('src:url', 'src: url').replace('/_next/static/media/', `${media}/`)}`);
    assert.ok(styles.length, `Built font faces missing for ${family}`);
    return [family, [...new Set(styles)].join('\n')];
  }));
  const file = path.join(dev, 'font-fixture.cjs');
  writeFileSync(file, `const responses = ${JSON.stringify(responses)};\n` +
    `module.exports = new Proxy({}, { get: (_, url) => typeof url === 'string' ? responses[new URL(url).searchParams.get('family')?.split(':')[0]] : undefined });\n`);
  return file;
}

// Only this development copy uses the fixture identity. The build and smoke use the untouched snapshot.
replaceFixtureFile(dev, 'src/lib/stubs/clerk-server.ts', 'export async function auth() {\n  return {\n    userId: null as string | null,',
  `export async function auth() {\n  const { headers, cookies } = await import('next/headers');\n` +
  `  const token = (await headers()).get('${identityHeader}') || (await cookies()).get('${identityHeader}')?.value;\n` +
  `  const ids: Record<string, string> = ${JSON.stringify(fixtureIds)};\n` +
  `  const identity = token?.startsWith('${nonce}:') ? token.slice(${nonce.length + 1}) : '';\n` +
  '  return {\n    userId: Object.hasOwn(ids, identity) ? ids[identity] : null,');
replaceFixtureFile(dev, 'src/lib/stubs/clerk-client.tsx', 'export function useUser() {\n  return {\n    isLoaded: true,\n    isSignedIn: false,\n    user: null as any,',
  `export function useUser() {\n  return {\n    isLoaded: true,\n    isSignedIn: true,\n` +
  `    user: { id: '${fixtureIds.editor}', fullName: 'Synthetic Editor', firstName: 'Synthetic', emailAddresses: [{ emailAddress: 'editor@example.test' }] },`);
replaceFixtureFile(dev, 'src/lib/stubs/clerk-client.tsx', 'isSignedIn: false,\n    userId: null as string | null,',
  `isSignedIn: true,\n    userId: '${fixtureIds.editor}',`);

const telemetry = path.join(dev, 'dev-process-metrics.cjs');
writeFileSync(telemetry, `const fs = require('node:fs');\n` +
  `const output = ${JSON.stringify(dev)};\n` +
  `const originalFetch = globalThis.fetch;\nlet blockedFetches = 0;\n` +
  `globalThis.fetch = (request, options) => {\n` +
  `  const url = new URL(typeof request === 'string' || request instanceof URL ? request : request.url);\n` +
  `  if (['http:', 'https:'].includes(url.protocol) && !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) {\n` +
  `    blockedFetches++;\n    return Promise.reject(new Error('External fetch unavailable in Phase 0 runtime'));\n  }\n` +
  `  return originalFetch(request, options);\n};\n` +
  `setInterval(() => {\n` +
  `  const file = require('node:path').join(output, 'dev-metrics-'+process.pid+'.json');\n` +
  `  fs.writeFileSync(file+'.tmp', JSON.stringify({ pid: process.pid, maxRSSKiB: process.resourceUsage().maxRSS, blockedFetches }));\n` +
  `  fs.renameSync(file+'.tmp', file);\n` +
  `}, 500).unref();\n`);

const runReport = { revision: manifest.head, passed: [], capture: [], browser: null, provider: { configured: false,
  externalCalls: 0, inputTokens: 0, outputTokens: 0, boundary: 'No provider credentials. Node global fetch blocked external HTTP(S). Hosted usage unmeasured.' } };
let database, next, queue;
async function cleanup() {
  stop(queue);
  stop(next);
  await database?.close();
}
for (const [signal, exit] of [['SIGINT', 130], ['SIGTERM', 143]]) {
  process.once(signal, () => cleanup().finally(() => process.exit(exit)));
}

try {
  database = await localDatabase(context);
  await seedDatabase(database.prisma);
  runReport.database = { version: database.version, migrations: database.migrations };
  const port = await localPort('localhost');
  const queuePort = await localPort();
  const gatewayPort = await localPort();
  assert.notEqual(queuePort, gatewayPort);
  const origin = `http://localhost:${port}`;
  const queueOrigin = `http://127.0.0.1:${queuePort}`;
  const environment = fixtureEnvironment({ NODE_ENV: 'development', DATABASE_URL: database.url, DIRECT_URL: database.url,
    NEXT_PUBLIC_APP_URL: origin, NEXT_PUBLIC_API_URL: `${origin}/api`, INNGEST_DEV: 'true', INNGEST_BASE_URL: queueOrigin,
    INNGEST_EVENT_KEY: 'phase-zero-local', NODE_OPTIONS: `--require="${telemetry.split(path.sep).join('/')}" --max-old-space-size=4096` });
  environment.NEXT_FONT_GOOGLE_MOCKED_RESPONSES = fontFixture();
  const nextLog = path.join(output, 'dev-next.log');
  next = launch(process.execPath, [path.join(project, 'node_modules', 'next', 'dist', 'bin', 'next'),
    'dev', '--webpack', '-H', 'localhost', '-p', String(port)], dev, environment, nextLog);
  await waitForHTTP(next, `${origin}/api/v1/health`);
  queue = launch(queueExe, ['dev', '--no-discovery', '--no-poll', '--sdk-url', `${origin}/api/inngest`, '--host', '127.0.0.1',
    '--port', String(queuePort), '--connect-gateway-port', String(gatewayPort), '--retry-interval', '1'], dev,
  fixtureEnvironment(), path.join(output, 'inngest.log'));
  await until('Inngest registration', () => {
    assert.ok(queue.pid && queue.exitCode === null, 'Inngest process exited');
    return /PUT \/api\/inngest 200/.test(readFileSync(nextLog, 'utf8'));
  });
  const request = requests(origin, nonce);
  if (phaseSix && browserExe) {
    runReport.emptyVault = await browserReplay({ executable: browserExe, output, origin, nonce, emptyVault: true });
  }
  const phaseTwo = phase === '--phase-two' || phase === '--phase-two-baseline' || captureReplay;
  const legacy = phaseTwo ? await readLegacyDocument({ request, database }) : undefined;
  const browser = browserExe && (documentId => browserReplay({ executable: browserExe, output, origin, nonce, documentId, legacy }));
  await replayPolicy({ require: context.require, request, database, report: runReport, browser });
  if (phase === '--phase-one' || phaseTwo) runReport.phaseOne = await replayPhaseOne({ request, database });
  const retiredRoutes = phase === '--phase-two' || captureReplay;
  if (retiredRoutes) await replayRetiredRoutes(request);
  if (phaseTwo) runReport.phaseTwo = { legacyDownload: true, retiredRoutes };
  if (captureReplay) runReport.phaseThree = await replayPhaseThree({
    request, database, require: context.require, queueOrigin, dev, png,
  });
  if (retrievalReplay) runReport.phaseFour = await replayPhaseFour({ request, database });
  if (integrityReplay) {
    runReport.evidenceIntegrity = {};
    const packBrowser = browserExe && (evidencePack => browserReplay({ executable: browserExe, output, origin, nonce, evidencePack }));
    await replayEvidenceIntegrity({ request, database, require: context.require, dev, report: runReport.evidenceIntegrity, browser: packBrowser });
  }
  if (phaseSix) {
    runReport.phaseSix = {};
    const integratedBrowser = browserExe && (integrated => browserReplay({ executable: browserExe, output, origin, nonce, integrated }));
    await replayPhaseSix({ request, database, require: context.require, dev, anchor: runReport.fixture.anchorDate,
      report: runReport.phaseSix, browser: integratedBrowser });
  }
  if (!browser) console.log('Chromium unverified. Set PHASE0_CHROMIUM to replay the browser.');
} catch (error) {
  runReport.failure = error.message;
  console.error(error.stack);
  process.exitCode = 1;
} finally {
  await cleanup();
  // Next starts its router in a child process. Record each process peak without storing arguments.
  runReport.devProcesses = readdirSync(dev).filter(file => /^dev-metrics-\d+\.json$/.test(file))
    .map(file => JSON.parse(readFileSync(path.join(dev, file), 'utf8')));
  writeFileSync(path.join(output, 'policy.json'), JSON.stringify(runReport, null, 2));
}
