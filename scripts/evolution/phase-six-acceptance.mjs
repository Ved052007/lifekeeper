import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { readFile, realpath, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

const endpoint = '/api/v1/records/evidence-packs';
const organizationId = 'phase-zero-alpha';
const digest = bytes => createHash('sha256').update(bytes).digest('hex');

export async function replayPhaseSix({ request, database, require, dev, anchor, browser, report }) {
  const db = database.prisma;
  const day = offset => new Date(Date.parse(anchor) + offset * 86400000).toISOString().slice(0, 10);
  const policies = await db.document.findMany({ where: { organizationId, deletedAt: null, extractedText: { contains: 'AG-426918' } } });
  const earlier = policies.find(row => row.extractedText.includes(day(-30)));
  const current = policies.find(row => row.extractedText.includes(day(-2)));
  assert.ok(earlier && current, 'The two captured fixture terms are required');
  assert.notEqual(earlier.id, current.id);
  const reminder = await db.lifeReminder.findFirstOrThrow({ where: { organizationId, documentId: current.id } });
  assert.equal(reminder.dueDate.toISOString().slice(0, 10), day(25));
  const collectionId = randomUUID();
  const cases = [];
  report.cases = cases;
  const operation = (name, values, options = {}) => request(endpoint, { actor: 'editor', body: { collectionId, operation: name, ...values }, ...options });
  const details = query => request(`${endpoint}?${new URLSearchParams({ collectionId, ...query })}`, { actor: 'editor' });
  const created = await operation('create', { kind: 'INSURANCE', title: 'Synthetic incident coverage review' });
  let revision = created.revision;
  const select = async (name, values, options) => {
    const response = await operation(name, { revision, ...values }, options);
    if (response.revision !== undefined) revision = response.revision;
    return response;
  };
  const receipt = await db.document.create({ data: {
    id: 'phase-six-synthetic-receipt', organizationId, uploadedById: 'phase-zero-owner',
    name: 'Synthetic receipt REVIEWCANARY620', filePath: '/documents/phase-six-synthetic-receipt', size: 0, mimeType: 'text/html',
    extractedText: 'Synthetic receipt. Total 32.50. Private reference REVIEWCANARY620.',
    uploadDate: new Date(anchor), lastModified: new Date(anchor), content: {}, embeddings: {}, entities: {},
    sharing: {}, revisions: {}, processing: {}, analysis: {},
  } });
  const masked = 'REVIEWCANARY620';
  const preview = await operation('preview', { documentId: receipt.id, terms: [masked] });
  await select('text-copy', { documentId: receipt.id, purpose: 'PURCHASE', terms: [masked], token: preview.token });
  const includeOriginal = documentId => select('original', { documentId, purpose: 'POLICY' });
  await includeOriginal(earlier.id);
  await includeOriginal(current.id);
  const readSelections = () => db.lifeEvidenceDocument.findMany({ where: { organizationId, collectionId }, orderBy: { documentId: 'asc' } });
  const retained = (await readSelections()).find(row => row.documentId === receipt.id);
  async function check(name, earlyReason, currentReason) {
    const result = await details({ source: current.id });
    const reasons = new Map(result.documents.map(row => [row.id, row.review.reason]));
    assert.equal(reasons.get(earlier.id), earlyReason, name);
    assert.equal(reasons.get(current.id), currentReason, name);
    assert.equal(reasons.get(receipt.id), null, name);
    assert.deepEqual((await readSelections()).find(row => row.documentId === receipt.id), retained, name);
    cases.push({ name, earlier: earlyReason, renewal: currentReason, unaffectedReceipt: true });
    return result;
  }
  const unchanged = await check('No incident date and unchanged sources', null, null);
  assert.equal(unchanged.reviewSource.id, current.id);
  for (const row of unchanged.documents.filter(row => row.purpose === 'POLICY')) {
    assert.ok(row.review.term.startSpan?.end > row.review.term.startSpan?.start);
    assert.ok(row.review.term.endSpan?.end > row.review.term.endSpan?.start);
  }
  const outside = 'outside-term';
  for (const [name, offset, oldReason, renewedReason] of [
    ['Before both terms', -40, outside, outside],
    ['Effective day of the earlier policy', -30, null, outside],
    ['Incident before renewal', -5, null, outside],
    ['Last day before renewal starts', -3, null, outside],
    ['Renewal effective day overlaps earlier policy', -2, null, null],
    ['Both recorded terms apply', 0, null, null],
    ['Last day of earlier term', 9, null, null],
    ['Earlier expiry boundary', 10, outside, null],
    ['Only the renewed term applies', 15, outside, null],
    ['Last day of renewed term', 24, outside, null],
    ['Renewed expiry boundary', 25, outside, outside],
    ['After both terms', 26, outside, outside],
  ]) {
    await select('incident-date', { date: day(offset) });
    await check(name, oldReason, renewedReason);
    const entries = await readSelections();
    assert.equal(entries.find(row => row.documentId === earlier.id).staleReason, oldReason);
    assert.equal(entries.find(row => row.documentId === current.id).staleReason, renewedReason);
  }
  await select('incident-date', { date: null });
  await check('Cleared incident restores source applicability', null, null);
  const update = (id, data) => db.document.update({ where: { id, organizationId }, data });
  await update(earlier.id, { workflowStatus: 'ARCHIVED' });
  await check('Earlier policy archived', 'unavailable', null);
  await update(earlier.id, { workflowStatus: earlier.workflowStatus });
  await update(current.id, { deletedAt: new Date(anchor) });
  await check('Renewal soft deleted', null, 'unavailable');
  await update(current.id, { deletedAt: null });
  await update(earlier.id, { extractedText: earlier.extractedText + '\nA recorded correction.' });
  await check('Earlier policy text corrected without updating its approval', 'source-changed', null);
  await update(earlier.id, { extractedText: earlier.extractedText });
  await update(current.id, { processing: { ...current.processing, capture: true, runId: 'phase-six-fixture-run', currentStatus: 'QUEUED' } });
  await check('Renewal capture pending', null, 'source-pending');
  await update(current.id, { processing: current.processing });

  const object = await realpath(path.join(dev, '.local-uploads', current.filePath));
  const workspace = await realpath(path.join(dev, '.local-uploads', organizationId, 'docs'));
  assert.equal(path.dirname(object), workspace);
  const fixture = await readFile(object);
  const replacement = Buffer.from(fixture);
  replacement[7] = fixture[7] === 54 ? 55 : 54;
  assert.equal(replacement.length, fixture.length);
  assert.notEqual(digest(replacement), digest(fixture));
  const exportPack = (documentIds, options) => operation('export', { revision, documentIds, includeNarrative: false, originalsReviewed: true }, options);
  const archive = async response => require('jszip').loadAsync(Buffer.from(await response.arrayBuffer()), { checkCRC32: true });
  try {
    await writeFile(object, replacement);
    await exportPack([current.id], { status: 409 });
    await check('Equal-length original substitution', null, 'original-changed');
  } finally {
    await writeFile(object, fixture);
  }
  await includeOriginal(current.id);
  const missing = object + '.phase-six-fixture';
  await rename(object, missing);
  try {
    await exportPack([current.id], { status: 422 });
    await check('Missing original', null, 'original-unavailable');
    const safe = await archive(await exportPack([receipt.id], { raw: true }));
    assert.deepEqual(Object.keys(safe.files).sort(), ['case-overview.txt', 'evidence/01-text-copy.txt']);
    for (const item of Object.values(safe.files)) assert.doesNotMatch(await item.async('string'), /REVIEWCANARY620/);
    assert.match(await safe.files['evidence/01-text-copy.txt'].async('string'), /\[REDACTED\]/);
  } finally {
    await rename(missing, object);
  }
  assert.equal(cases.length, 20);
  const oldRevision = revision;
  await includeOriginal(current.id);
  await operation('export', { revision: oldRevision, documentIds: [current.id], originalsReviewed: true, includeNarrative: false }, { status: 409 });
  const restored = await archive(await exportPack([current.id], { raw: true }));
  const original = await restored.file(/original\.pdf$/)[0].async('nodebuffer');
  assert.equal(digest(original), digest(fixture));
  await select('incident-date', { date: day(-5) });
  await request(`${endpoint}?${new URLSearchParams({ collectionId, source: current.id })}`, { actor: 'foreign', status: 404 });
  report.originalSha256 = digest(original);
  report.redactionCanaryAbsent = true;
  report.staleRevisionRejected = true;
  if (browser) report.browser = await browser({ collectionId, earlierId: earlier.id, currentId: current.id, reminderId: reminder.id });
}
