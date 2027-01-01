import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { clerkKeys, fixtureEnvironment, launch, localPort, snapshot, stop, waitForHTTP } from './local-fixtures.mjs';
import { localDatabase } from './fixture-database.mjs';

const context = snapshot(process.argv[2]);
const { project, output, require } = context;
const built = path.join(project, '.next');
const standalone = path.join(built, 'standalone');
const serverDir = [standalone, path.join(standalone, path.relative(process.cwd(), project))]
  .find(dir => existsSync(path.join(dir, 'server.js')));
assert.ok(serverDir, 'Run the successful standalone build first');
const server = path.join(serverDir, 'server.js');

function bytes(dir) {
  return readdirSync(dir, { recursive: true, withFileTypes: true }).reduce((total, entry) =>
    total + (entry.isFile() ? statSync(path.join(entry.parentPath, entry.name)).size : 0), 0);
}
for (const folder of ['.next/static', 'public']) {
  cpSync(path.join(project, folder), path.join(serverDir, folder), { recursive: true });
}
const report = { artifact: { packagedBytes: bytes(standalone), staticBytes: bytes(path.join(built, 'static')),
  publicBytes: bytes(path.join(project, 'public')) }, probes: [] };
let database, child;

try {
  database = await localDatabase(context);
  const port = await localPort('localhost');
  const origin = `http://localhost:${port}`;
  const started = performance.now();
  const environment = fixtureEnvironment({ ...clerkKeys, NODE_ENV: 'production', HOSTNAME: 'localhost', PORT: String(port),
    DATABASE_URL: database.url, DIRECT_URL: database.url, NEXT_PUBLIC_APP_URL: origin });
  child = launch(process.execPath, [server], serverDir, environment, path.join(output, 'standalone.log'));
  await waitForHTTP(child, `${origin}/api/v1/health`);
  report.startupMs = Math.round(performance.now() - started);
  async function probe(resource, status, method = 'GET') {
    const start = performance.now();
    const response = await fetch(origin + resource, { method, redirect: 'manual', signal: AbortSignal.timeout(18000) });
    const body = Buffer.from(await response.arrayBuffer());
    report.probes.push({ resource, status: response.status, bytes: body.length, elapsedMs: Math.round(performance.now() - start) });
    assert.equal(response.status, status, resource);
    return { body, headers: response.headers };
  }
  const samples = [
    async () => {
      const { body } = await probe('/', 200);
      const html = body.toString();
      assert.match(html, /Your life, organized and understood/);
      const chunk = html.match(/\/_next\/static\/[^"'\s]+?\.js(?:\?[^"']+)?/)?.[0];
      assert.ok(chunk, 'Landing references a JavaScript chunk');
      assert.match((await probe(chunk, 200)).headers.get('content-type'), /javascript/);
      assert.equal((await probe('/site.webmanifest', 200)).body.length, statSync(path.join(project, 'public', 'site.webmanifest')).size);
      if (existsSync(path.join(project, 'public/images/evolution/policy-reminder.webp'))) {
        assert.match(html, /From a vehicle policy to a renewal reminder/);
        for (const asset of ['policy-reminder.webp', 'archive-documents.webp']) {
          const resource = '/images/evolution/' + asset;
          const actual = await probe(resource, 200);
          assert.match(actual.headers.get('content-type'), /image\/webp/);
          assert.deepEqual(actual.body, readFileSync(path.join(project, 'public', resource)));
        }
        await probe('/records/actions', 307);
        await probe('/records', 307);
      }
      for (let sample = 0; sample < 3; sample++) await probe('/', 200);
    },
    async () => {
      const { body } = await probe('/api/v1/health/db', 200);
      assert.deepEqual(Object.keys(JSON.parse(body.toString())).sort(), ['status', 'timestamp']);
    },
    async () => { await probe('/documents/inbox', 307); },
    async () => { await probe('/api/v1/inbox', 401); },
    async () => { await probe('/api/v1/account/export', 401); },
    async () => { await probe('/api/v1/ai/document-chat', 401, 'POST'); },
    async () => { await probe('/api/v1/records/evidence-packs', 401); },
    async () => {
      if (!['--phase-seven', '--release-completion'].includes(process.argv[3])) return;
      for (const method of ['GET', 'POST']) {
        const retired = await probe('/api/uploadthing', 410, method);
        assert.equal(retired.headers.get('cache-control'), 'private, no-store');
      }
    },
    async () => {
      if (process.argv[3] !== '--release-completion') return;
      const packedRequire = createRequire(server);
      const excelPath = packedRequire.resolve('exceljs');
      assert.ok(excelPath.startsWith(standalone + path.sep), 'ExcelJS must load from the packaged artifact');
      const { Workbook } = packedRequire('exceljs');
      const workbook = new Workbook();
      workbook.addWorksheet('Synthetic').getCell('A1').value = 247;
      const reopened = new Workbook();
      await reopened.xlsx.load(await workbook.xlsx.writeBuffer());
      assert.equal(reopened.getWorksheet('Synthetic').getCell('A1').value, 247);
      report.workbook = { packagedRoundTrip: true };
    },
    async () => { await ocr(); },
  ];
  report.failures = [];
  for (const sample of samples) {
    try { await sample(); }
    catch (error) { report.failures.push(error.message); console.error(error.message); }
  }
  if (report.failures.length) process.exitCode = 1;
} catch (error) {
  report.startupFailure = error.message;
  console.error(error.stack);
  process.exitCode = 1;
} finally {
  stop(child);
  await database?.close();
  writeFileSync(path.join(output, 'standalone.json'), JSON.stringify(report, null, 2));
  console.log(`Standalone report in ${path.join(output, 'standalone.json')}`);
}

async function ocr() {
  const language = process.env.PHASE0_OCR_LANGUAGE;
  assert.ok(language && path.isAbsolute(language), 'Set PHASE0_OCR_LANGUAGE to the offline eng.traineddata.gz fixture');
  assert.equal(createHash('sha256').update(readFileSync(language)).digest('hex'),
    '45b4cb346724ac1774f1c36f42f182b887bcdb28ebe63e6fff90ac41f3fcff91', 'English OCR fixture checksum');
  const folder = path.join(output, 'ocr');
  mkdirSync(folder, { recursive: true });
  copyFileSync(language, path.join(folder, 'eng.traineddata.gz'));
  const png = path.join(folder, 'synthetic.png');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="240"><rect width="1000" height="240" fill="white"/>
<text x="55" y="108" font-family="Arial" font-size="54">Synthetic Policy Receipt</text>
<text x="55" y="182" font-family="Arial" font-size="48">Premium USD 470.00</text></svg>`;
  await require('sharp')(Buffer.from(svg)).png().toFile(png);
  const requireArtifact = createRequire(server);
  const workerPath = requireArtifact.resolve('tesseract.js/src/worker-script/node/index.js');
  const corePath = path.dirname(requireArtifact.resolve('tesseract.js-core/package.json'));
  for (const asset of [workerPath, corePath]) assert.ok(!path.relative(standalone, asset).startsWith('..'), 'OCR asset must come from the standalone output');
  assert.ok(existsSync(workerPath), 'Standalone OCR worker is traced');
  const wasm = readdirSync(corePath).filter(file => file.endsWith('.wasm'));
  assert.ok(wasm.length > 0, 'Standalone OCR WASM is traced');
  const script = `const {createWorker} = require(${JSON.stringify(requireArtifact.resolve('tesseract.js'))});
  (async () => {
    const worker = await createWorker('eng', 1, ${JSON.stringify({ workerPath, corePath, langPath: folder, cacheMethod: 'none' })});
    try {
      const start = performance.now();
      const {data} = await worker.recognize(${JSON.stringify(png)});
      require('node:assert/strict').match(data.text, /Synthetic Policy Receipt/i);
      require('node:assert/strict').ok(data.text.includes('470.00'), 'OCR read the exact premium');
      console.log(JSON.stringify({ recognizeMs: Math.round(performance.now()-start), confidence: data.confidence, maxRSSKiB: process.resourceUsage().maxRSS }));
    } finally { await worker.terminate(); }
  })().catch(error => { console.error(error.message); process.exitCode = 1; });`;
  const start = performance.now();
  const result = execFileSync(process.execPath, ['-e', script], { cwd: serverDir, env: fixtureEnvironment(), timeout: 90000, encoding: 'utf8' });
  report.ocr = { ...JSON.parse(result), startupAndRecognizeMs: Math.round(performance.now() - start), wasmFiles: wasm.length,
    boundary: 'Direct Node worker from traced standalone artifacts with offline language data' };
}
