import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { identityHeader, until } from './phase-zero-local.mjs';

const records = '/api/v1/records';
const compare = '/api/v1/documents/compare';
const packs = `${records}/evidence-packs`;
const vin = 'SYNTHVIN7134A';
const policyNumber = 'AG-426918';
const policyName = 'Synthetic vehicle policy.pdf';
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const withQuery = (endpoint, input) => `${endpoint}?${new URLSearchParams(input)}`;

export function requests(origin, nonce) {
  return async (endpoint, { body, method = body === undefined ? 'GET' : 'POST', status = 200, actor = 'owner', raw = false } = {}) => {
    const headers = actor ? { [identityHeader]: `${nonce}:${actor}` } : {};
    if (body !== undefined && !(body instanceof FormData)) headers['content-type'] = 'application/json';
    const response = await fetch(origin + endpoint, { method, headers, redirect: 'manual', signal: AbortSignal.timeout(90000),
      body: body instanceof FormData || body === undefined ? body : JSON.stringify(body) });
    const safeEndpoint = endpoint.replace(/\/shared\/[a-f0-9]{64}/, '/shared/[token]').split('?')[0];
    const json = response.headers.get('content-type')?.includes('application/json');
    const data = !raw && json ? await response.json() : null;
    assert.equal(response.status, status, `${actor ?? 'anonymous'} ${method} ${safeEndpoint}: ${String(data?.error ?? '')}`);
    if (raw) return response;
    if (!json) await response.body?.cancel();
    return data;
  };
}

export async function replayPolicy({ require, request, database, report, browser }) {
  const { PDFDocument, StandardFonts } = require('pdf-lib');
  const JSZip = require('jszip');
  const anchor = process.env.PHASE0_FIXTURE_DATE ?? new Date().toISOString().slice(0, 10);
  assert.match(anchor, /^\d{4}-\d{2}-\d{2}$/);
  const baseline = new Date(`${anchor}T00:00:00Z`);
  assert.equal(baseline.toISOString().slice(0, 10), anchor);
  const day = offset => new Date(baseline.valueOf() + offset * 86400000).toISOString().slice(0, 10);
  const step = name => { report.passed.push(name); console.log(name); };
  report.fixture = { revision: 1, anchorDate: day(0), policyNumber, policyName };
  const read = id => withQuery('/api/v1/inbox', { id });
  async function policy(start, expiry, premium, deductible) {
    const doc = await PDFDocument.create({ updateMetadata: false });
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const lines = ['Vehicle insurance policy', 'Insurer: Fixture Mutual', `Policy number: ${policyNumber}`, `VIN: ${vin}`,
      `Effective date: ${start}`, `Policy expiry date: ${expiry}`, `Premium: USD ${premium}`, `Deductible: USD ${deductible}`,
      'Benefit: Roadside assistance'];
    doc.addPage().drawText(lines.join('\n'), { x: 50, y: 724, font, size: 13, lineHeight: 21 });
    return Buffer.from(await doc.save({ useObjectStreams: false }));
  }
  const upload = '/api/v1/documents/upload';
  function form(bytes, name = policyName) {
    const fields = new FormData();
    fields.append('inbox', 'true');
    fields.append('file', new File([bytes], name, { type: 'application/pdf' }));
    return fields;
  }
  async function capture(label, bytes, actor = 'editor') {
    const started = performance.now();
    const { id } = await request(upload, { body: form(bytes), status: 202, actor });
    const ackMs = Math.round(performance.now() - started);
    const detail = await until(`${label} review`, async () => {
      const { detail: item } = await request(read(id), { actor });
      assert.notEqual(item.processing.currentStatus, 'FAILED', `${label} extraction failed`);
      return item.workflowStatus === 'REVIEW' && item;
    });
    report.capture.push({ label, bytes: bytes.length, sha256: digest(bytes), ackMs, reviewReadyMs: Math.round(performance.now() - started) });
    return detail;
  }

  await request('/api/v1/inbox', { actor: null, status: 401 });
  await request('/api/v1/admin/organizations', { status: 403 });
  await request('/api/v1/admin/organizations', { actor: 'platform' });
  await request('/api/v1/documents/phase-zero-legacy/intelligence', { status: 404 });
  const subscriptions = (await request(`${records}/subscriptions`)).items;
  const bills = (await request(`${records}/bills`)).items;
  assert.equal(subscriptions.find(row => row.name === 'Fixture zero price').price, 0);
  assert.equal(bills.find(row => row.provider === 'Fixture foreign currency').currency, 'EUR');
  step('Legacy archived document stayed excluded, zero price and EUR bill remained intact');
  const asset = (await request(`${records}/assets`, { body: { name: 'Synthetic vehicle', identifier: vin, currency: 'USD' }, status: 201 })).item;
  const foreignAsset = (await request(`${records}/assets`, { body: { name: 'Synthetic vehicle', identifier: vin, currency: 'USD' }, actor: 'foreign', status: 201 })).item;
  assert.notEqual(asset.id, foreignAsset.id);
  const firstBytes = await policy(day(-30), day(10), '420.00', '500.00');
  const currentBytes = await policy(day(-2), day(25), '470.00', '700.00');
  const original = await capture('earlier', firstBytes);
  function accept(item, options = {}, body = {}) {
    return request(read(item.id), { body: { action: 'accept', runId: item.processing.runId, classification: 'INSURANCE', policyAssetId: asset.id, ...body }, actor: 'editor', ...options });
  }
  await accept(original);
  const current = await capture('renewal', currentBytes);
  assert.equal(current.suggestions.policyExpiry, day(25));
  assert.equal(current.policyAsset.id, asset.id);
  assert.match(current.policyAsset.excerpt, /SYNTHVIN7134A/);
  assert.deepEqual(current.versions.map(row => row.id), [original.id]);
  const duplicate = await request(upload, { body: form(currentBytes, 'Synthetic retry.pdf') });
  assert.deepEqual(duplicate, { duplicate: true, id: current.id });
  const foreign = await capture('same bytes in second tenant', currentBytes, 'foreign');
  assert.notEqual(foreign.id, current.id);
  await request(read(current.id), { actor: 'foreign', status: 404 });
  await request(read(current.id), { actor: 'platform', status: 404 });
  await request(read(current.id), { actor: 'viewer' });
  await accept(current, { actor: 'viewer', status: 403 });
  await accept(current, { status: 409 }, { policyAssetId: foreignAsset.id });
  step('Capture, queue extraction, deduplication and review role checks');

  if (browser) {
    try { report.browser = await browser(current.id); }
    catch (error) { report.browser = { error: error.message }; }
  }
  const reminder = { title: 'Synthetic renewal due', date: day(20), warranty: false };
  await accept(current, {}, { reminder });
  await accept(current, {}, { reminder });
  const approved = (await request(read(current.id))).detail;
  assert.deepEqual(approved.policyVehicles.map(row => row.id), [asset.id]);
  const reminderId = approved.intelligence.linkedRecords.find(row => row.type === 'IMPORTANT_DATE').id;
  const native = `/api/v1/reminders/${reminderId}`;
  assert.equal((await request(native)).item.documentId, current.id);
  assert.equal((await request(native)).item.assetId, asset.id);
  assert.equal((await request(native)).item.dueDate.slice(0, 10), day(20));
  const pair = { earlierId: original.id, currentId: current.id };
  const comparison = withQuery(compare, pair);
  const reportData = await request(comparison);
  assert.ok(reportData.differences.some(row => JSON.stringify(row).includes('470.00')));
  assert.ok(reportData.differences.some(row => JSON.stringify(row).includes('700.00')));
  assert.ok(reportData.matched >= 1);
  await request(compare, { body: pair, actor: 'editor' });
  await request(compare, { body: pair, actor: 'editor' });
  assert.equal((await request(withQuery(compare, { documentId: current.id }))).history.length, 1);
  await request(comparison, { actor: 'foreign', status: 404 });
  const actions = `${records}/actions`;
  const versionAction = (await request(`${actions}?view=review`)).items.find(row => row.source === 'Version comparison' && row.href.includes(current.id));
  assert.ok(versionAction?.href.includes(original.id));
  await request(actions, { body: { id: versionAction.id, version: versionAction.version, operation: 'resolve' } });
  assert.ok((await request(`${actions}?view=resolved`)).items.some(row => row.id === versionAction.id));
  await request(native, { method: 'PATCH', body: { dueDate: day(25) }, actor: 'viewer', status: 403 });
  await request(native, { method: 'PATCH', body: { dueDate: day(25) }, actor: 'editor' });
  assert.equal((await request(native)).item.dueDate.slice(0, 10), day(25));
  assert.equal(await database.prisma.lifeReminder.count({ where: { documentId: current.id } }), 1);
  step('Linked vehicle, saved comparison, action resolution and persisted reminder correction');

  const collectionId = randomUUID();
  const packChange = (operation, fields = {}, options = {}) => request(packs, { body: { operation, collectionId, ...fields }, ...options });
  const created = await packChange('create', { kind: 'INSURANCE', title: 'Synthetic insurance evidence' });
  const preview = await packChange('preview', { documentId: original.id, terms: [policyNumber] });
  assert.match(preview.text, /\[REDACTED\]/);
  const textCopy = await packChange('text-copy', { revision: created.revision, documentId: original.id, purpose: 'POLICY', terms: [policyNumber], token: preview.token });
  const selected = await packChange('original', { revision: textCopy.revision, documentId: current.id, purpose: 'POLICY' });
  const selection = { revision: selected.revision, documentIds: [original.id, current.id], includeNarrative: false, originalsReviewed: true };
  await packChange('export', { ...selection, originalsReviewed: false }, { status: 422 });
  await packChange('export', selection, { actor: 'viewer', status: 403 });
  await packChange('export', selection, { actor: 'foreign', status: 404 });
  const response = await packChange('export', selection, { raw: true });
  assert.match(response.headers.get('content-type'), /application\/zip/);
  assert.match(response.headers.get('cache-control'), /no-store/);
  const archiveBytes = Buffer.from(await response.arrayBuffer());
  const archive = await JSZip.loadAsync(archiveBytes, { checkCRC32: true });
  const entries = Object.keys(archive.files).sort();
  assert.equal(entries.length, 3);
  assert.ok(entries.includes('case-overview.txt'));
  const copy = await archive.file(/-text-copy\.txt$/)[0].async('string');
  assert.match(copy, /\[REDACTED\]/);
  assert.ok(!copy.includes(policyNumber));
  assert.equal(digest(await archive.file(/-original\.pdf$/)[0].async('nodebuffer')), digest(currentBytes));
  report.archive = { bytes: archiveBytes.length, entries };
  step('Evidence ZIP review gates, redaction, private cache policy and byte-for-byte original');

  const share = `/api/v1/documents/${current.id}/share`;
  const { share: { shareToken } } = await request(share, { body: { allowPreview: true, allowDownload: false } });
  const shared = `/api/v1/shared/${shareToken}`;
  assert.match((await request(shared, { body: {}, actor: null })).text, /Fixture Mutual/);
  await request(shared, { body: { download: true }, actor: null, status: 403 });
  await request(share, { method: 'DELETE' });
  await request(shared, { body: {}, actor: null, status: 404 });
  await request(`/api/v1/documents/${current.id}/download`, { actor: 'foreign', status: 403 });
  const download = await request(`/api/v1/documents/${current.id}/download`, { raw: true });
  assert.equal(digest(Buffer.from(await download.arrayBuffer())), digest(currentBytes));
  step('Anonymous share preview, download denial, explicit revocation and owner original retention');

  const broken = await request(upload, { body: form(Buffer.from('%PDF-broken-phase-zero-fixture'), 'Unusable fixture.pdf'), status: 202 });
  const failed = () => until('failed extraction', async () => {
    const { detail } = await request(read(broken.id));
    return detail.processing.currentStatus === 'FAILED' && detail;
  });
  const failedRun = await failed();
  await request(read(broken.id), { body: { action: 'retry' } });
  assert.notEqual((await failed()).processing.runId, failedRun.processing.runId);
  step('Unreadable upload persisted a failed job and retried with a new run');

  const lexical = withQuery('/api/v1/search/global', { q: policyNumber });
  const expected = new Set([original.id, current.id]);
  report.lexical = { endpoint: '/api/v1/search/global', ranking: 'first five results, exact identifier', samples: [] };
  for (let index = 0; index < 6; index++) {
    const before = await database.count();
    const started = performance.now();
    const result = await request(lexical);
    const elapsedMs = Math.round(performance.now() - started);
    const queryCount = await database.count() - before;
    const ids = result.results.slice(0, 5).map(row => row.id);
    const hits = ids.filter(id => expected.has(id)).length;
    assert.ok(!ids.includes(foreign.id));
    report.lexical.samples.push({ temperature: index === 0 ? 'first search after workflow' : 'warm', elapsedMs, queryCount,
      hits, returned: ids.length, relevant: expected.size, precision: ids.length ? hits / ids.length : 0, recall: hits / expected.size });
  }
  if (report.browser?.error) throw new Error(`Browser replay: ${report.browser.error}`);
}
