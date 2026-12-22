import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { gunzipSync } from 'node:zlib';
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, symlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { browserReplay } from './phase-zero-browser.mjs';
import { localDatabase, seedDatabase } from './phase-zero-db.mjs';
import { clerkKeys, fixtureEnvironment, fixtureIds, identityHeader, launch, localPort, replaceFixtureFile, snapshot, stop, until, waitForHTTP } from './phase-zero-local.mjs';
import { replayPolicy, requests } from './phase-zero-policy.mjs';
import { replayPhaseOne } from './phase-one-acceptance.mjs';
import { readLegacyDocument, replayRetiredRoutes } from './phase-two-acceptance.mjs';
import { replayPhaseThree } from './phase-three-acceptance.mjs';
import { replayPhaseFour } from './phase-four-acceptance.mjs';
import { replayEvidenceIntegrity } from './evidence-integrity-acceptance.mjs';
import { replayPhaseSix } from './phase-six-acceptance.mjs';
import { measureCapacity } from './phase-seven-capacity.mjs';

const context = snapshot(process.argv[2]);
const { project, output } = context;
const phase = process.argv[3];
const capacity = phase === '--phase-seven-capacity';
const phaseSeven = phase === '--phase-seven';
const stripeFixture = { STRIPE_SECRET_KEY: 'sk_test_lifekeeper_fixture', STRIPE_WEBHOOK_SECRET: 'whsec_lifekeeper_fixture' };
const queueExe = process.env.PHASE0_INNGEST;
if (!capacity) assert.ok(queueExe && path.isAbsolute(queueExe) && existsSync(queueExe), 'Set PHASE0_INNGEST to the Inngest executable');
const browserExe = process.env.PHASE0_CHROMIUM;
if (browserExe) assert.ok(path.isAbsolute(browserExe) && existsSync(browserExe), 'Use the full Chromium executable path');
const nonce = randomBytes(24).toString('hex');
const dev = path.join(output, `dev-${process.pid}`);
mkdirSync(dev);
const phaseSix = phase === '--phase-six' || phaseSeven;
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

// The isolated copy uses fixture identity. The release artifact and standalone smoke use the untouched snapshot.
if (capacity) {
  replaceFixtureFile(dev, 'next.config.mjs', "const useClerkStubs = process.env.NODE_ENV !== 'production' && !hasClerkKeys;",
    'const useClerkStubs = true;');
}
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
let database, next, queue, fixtureBuild;
async function cleanup() {
  stop(fixtureBuild);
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
  if (phaseSeven) Object.assign(environment, stripeFixture);
  const nextBin = path.join(project, 'node_modules', 'next', 'dist', 'bin', 'next');
  let args = [nextBin, 'dev', '--webpack', '-H', 'localhost', '-p', String(port)];
  let serverDir = dev;
  if (capacity) {
    Object.assign(environment, clerkKeys, { NODE_ENV: 'production', HOSTNAME: 'localhost', PORT: String(port) });
    fixtureBuild = launch(process.execPath, [nextBin, 'build', '--webpack'], dev,
      { ...environment, NODE_OPTIONS: '--max-old-space-size=4096' }, path.join(output, 'capacity-build.log'));
    const [code] = await once(fixtureBuild, 'exit');
    assert.equal(code, 0, 'Production capacity fixture build failed');
    const standalone = path.join(dev, '.next', 'standalone');
    serverDir = [standalone, path.join(standalone, path.relative(process.cwd(), dev))]
      .find(dir => existsSync(path.join(dir, 'server.js')));
    assert.ok(serverDir, 'Capacity fixture standalone output missing');
    for (const folder of ['.next/static', 'public']) {
      cpSync(path.join(dev, folder), path.join(serverDir, folder), { recursive: true });
    }
    args = [path.join(serverDir, 'server.js')];
  }
  const nextLog = path.join(output, 'dev-next.log');
  next = launch(process.execPath, args, serverDir, environment, capacity ? path.join(output, 'capacity-next.log') : nextLog);
  await waitForHTTP(next, `${origin}/api/v1/health`);
  const request = requests(origin, nonce);
  if (capacity) {
    runReport.capacity = { visual: [], visualFailures: [] };
    async function visual(capacitySurfaces) {
      if (!browserExe) return;
      try {
        runReport.capacity.visual.push(...await browserReplay({ executable: browserExe, output, origin, nonce, capacitySurfaces }));
      } catch (error) {
        runReport.capacity.visualFailures.push(error.message);
        process.exitCode = 1;
      }
    }
    await visual([
      { name: 'first-use', route: '/', marker: 'Your life, organized and understood', expectedImages: ['/images/evolution/policy-reminder.webp'] },
      { name: 'empty-vault', route: '/documents', marker: 'Add your first document', expectedImages: ['/images/evolution/archive-documents.webp'] },
    ]);
    await measureCapacity({ request, database, report: runReport.capacity });
    await visual([
      { name: 'populated-vault', route: '/documents', marker: 'Capacity policy', expectedImages: [] },
    ]);
  } else {
    queue = launch(queueExe, ['dev', '--no-discovery', '--no-poll', '--sdk-url', `${origin}/api/inngest`, '--host', '127.0.0.1',
      '--port', String(queuePort), '--connect-gateway-port', String(gatewayPort), '--retry-interval', '1'], dev,
      fixtureEnvironment(), path.join(output, 'inngest.log'));
    await until('Inngest registration', () => {
      assert.ok(queue.pid && queue.exitCode === null, 'Inngest process exited');
      return /PUT \/api\/inngest 200/.test(readFileSync(nextLog, 'utf8'));
    });
    async function checkApproval(anchorDate) {
      const body = new FormData();
      body.append('file', new File(['Synthetic invoice\nTotal: USD 123.00\nReference: BILL-73194'], 'Synthetic deadlines.txt', { type: 'text/plain' }));
      const { id } = await request('/api/v1/documents/upload', { body, actor: 'editor' });
      await until('Deadline fixture extraction', async () => {
        const detail = await request('/api/v1/documents/' + encodeURIComponent(id));
        assert.notEqual(detail.processing.currentStatus, 'FAILED');
        return detail.processing.currentStatus === 'COMPLETED';
      });
      const dates = [14, 28, 42].map(days => new Date(Date.parse(anchorDate) + days * 86400000).toISOString().slice(0, 10));
      runReport.approval = await browserReplay({ executable: browserExe, output, origin, nonce, approval: { id, dates } });
      const rows = await database.prisma.lifeReminder.findMany({ where: { documentId: id }, orderBy: { dueDate: 'asc' } });
      assert.deepEqual(rows.map(row => row.dueDate.toISOString().slice(0, 10)), dates);
      console.log('Three independent deadlines survived retry and document edit');
    }
    async function checkIntake() {
      const pdf = await context.require('pdf-lib').PDFDocument.create();
      pdf.addPage().drawText('Synthetic intake receipt. Reference LK-77193. Total USD 21.35.');
      const names = ['Intake-retry.pdf', 'Batch-A.txt', 'Batch-B.txt'];
      const intake = names.map(name => path.join(output, name));
      writeFileSync(intake[0], await pdf.save());
      for (const i of [1, 2]) writeFileSync(intake[i], 'Synthetic batch receipt ' + i + ' Total USD ' + (31 + i) + '.00');
      runReport.intake = await browserReplay({ executable: browserExe, output, origin, nonce, intake });
      await until('Three distinct completed uploads', async () => {
        const rows = await database.prisma.document.findMany({
          where: { organizationId: 'phase-zero-alpha', uploadedById: 'phase-zero-editor', name: { in: names } },
          select: { name: true, processing: true, extractedText: true },
        });
        assert.ok(rows.length <= 3, 'Unexpected duplicate intake records');
        if (rows.length !== 3 || !rows.every(row => row.processing.currentStatus === 'COMPLETED')) return false;
        assert.deepEqual(rows.map(row => row.name).sort(), [...names].sort());
        return rows.every(row => row.extractedText?.includes('Synthetic'));
      });
      console.log('Onboarding retry, dashboard and two-file Vault upload passed with three persisted extractions');
      const readUpload = () => database.prisma.document.findFirstOrThrow({
        where: { organizationId: 'phase-zero-alpha', uploadedById: 'phase-zero-editor', name: names[0] },
        select: { id: true, workflowStatus: true, extractedText: true, deletedAt: true },
      });
      const before = await readUpload();
      const endpoint = '/api/v1/documents/' + encodeURIComponent(before.id);
      await request(endpoint, { actor: 'editor', method: 'PATCH', body: { workflowStatus: 'ARCHIVED' } });
      assert.equal((await readUpload()).workflowStatus, 'ARCHIVED');
      await request(endpoint, { actor: 'editor', method: 'PATCH', body: { restore: true } });
      assert.deepEqual(await readUpload(), before);
      runReport.intake.archiveRestore = true;

      const subscriptions = '/api/v1/records/subscriptions';
      const create = async (currency, price, billingFrequency) => {
        const { item } = await request(subscriptions, { status: 201,
          body: { name: 'Fixture ' + currency, provider: 'Synthetic', currency, price, billingFrequency } });
        assert.ok(item.id);
        return subscriptions + '/' + encodeURIComponent(item.id);
      };
      const totals = async () => (await request('/api/v1/records/summary')).metrics.monthlySubscriptionSpend
        .filter(row => row.amount !== 0);
      const annual = await create('USD', 120, 'ANNUAL');
      await create('INR', 850.25, 'MONTHLY');
      await request(annual, { actor: 'foreign', status: 404 });
      assert.deepEqual(await totals(), [{ currency: 'INR', amount: 850.25 }, { currency: 'USD', amount: 10 }]);
      await request(annual, { method: 'PATCH', body: { status: 'PAUSED' } });
      assert.equal((await request(annual)).item.status, 'PAUSED');
      assert.deepEqual(await totals(), [{ currency: 'INR', amount: 850.25 }]);
      runReport.intake.subscriptionEditAndTotals = true;
      console.log('Archive and restore, private subscription edits and currency-separated spending passed');
    }
    if (phase === '--intake-only') {
      assert.ok(browserExe, 'Intake requires Chromium');
      await checkIntake();
    } else if (phase === '--approval-only') {
      assert.ok(browserExe, 'Approval requires Chromium');
      await checkApproval(new Date().toISOString().slice(0, 10));
    } else {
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
      if (phaseSeven) runReport.phaseSeven = await replayReleaseBoundaries({ origin, request, prisma: database.prisma, require: context.require });
      if (phaseSeven && browserExe) {
        await checkApproval(runReport.fixture.anchorDate);
        await checkIntake();
      }
      if (!browser) console.log('Chromium unverified. Set PHASE0_CHROMIUM to replay the browser.');
    }
  }
} catch (error) {
  runReport.failure = error.message;
  console.error(error.stack);
  process.exitCode = 1;
} finally {
  await cleanup();
  // Next starts its router in a child process. Record each process peak without storing arguments.
  runReport.devProcesses = readdirSync(dev).filter(file => /^dev-metrics-\d+\.json$/.test(file))
    .map(file => JSON.parse(readFileSync(path.join(dev, file), 'utf8')));
  writeFileSync(path.join(output, capacity ? 'capacity.json' : 'policy.json'), JSON.stringify(runReport, null, 2));
}

async function replayReleaseBoundaries({ origin, request, prisma, require }) {
  await request('/api/uploadthing', { actor: null, status: 410 });
  await request('/api/uploadthing', { actor: null, body: {}, status: 410 });
  const revoked = { id: 'phase-zero-viewer' };
  await request('/api/v1/records/actions', { actor: 'viewer' });
  await prisma.user.update({ where: revoked, data: { deletedAt: new Date() } });
  try {
    await request('/api/v1/records/actions', { actor: 'viewer', status: 403 });
    await request('/api/v1/documents', { actor: 'viewer', status: 401 });
  } finally {
    await prisma.user.update({ where: revoked, data: { deletedAt: null } });
  }

  const Stripe = require('stripe');
  const sdk = new Stripe(stripeFixture.STRIPE_SECRET_KEY);
  const event = { id: 'evt_phase_seven_fixture', type: 'fixture.verified', data: { object: { id: 'fixture' } } };
  const body = JSON.stringify(event);
  const signature = sdk.webhooks.generateTestHeaderString({ payload: body, secret: stripeFixture.STRIPE_WEBHOOK_SECRET });
  await request('/api/v1/webhooks/stripe', { actor: null, body: event, status: 400 });
  const deliver = async () => {
    const response = await fetch(origin + '/api/v1/webhooks/stripe', { method: 'POST', body,
      headers: { 'Content-Type': 'application/json', 'Stripe-Signature': signature }, signal: AbortSignal.timeout(30000) });
    assert.equal(response.status, 200, 'Synthetic signed webhook');
    assert.deepEqual(await response.json(), { received: true });
  };
  const where = { stripeEventId: event.id };
  await deliver();
  const first = await prisma.billingEvent.findUniqueOrThrow({ where });
  assert.ok(first.processed && first.processedAt);
  await deliver();
  assert.deepEqual(await prisma.billingEvent.findUniqueOrThrow({ where }), first);
  return { retiredUpload: true, revokedAccount: true, signedWebhookAndReplay: true };
}
