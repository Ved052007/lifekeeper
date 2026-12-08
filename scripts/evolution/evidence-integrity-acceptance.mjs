import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { readFile, realpath, writeFile } from 'node:fs/promises';
import path from 'node:path';

const endpoint = '/api/v1/records/evidence-packs';
const organizationId = 'phase-zero-alpha';
const digest = bytes => createHash('sha256').update(bytes).digest('hex');

export async function replayEvidenceIntegrity({ request, database, require, dev, report, browser }) {
  const db = database.prisma;
  const [original, textSource] = await db.document.findMany({
    where: { organizationId, deletedAt: null, extractedText: { contains: 'AG-426918' } },
    orderBy: { id: 'asc' }, take: 2,
  });
  assert.ok(original && textSource, 'Two captured synthetic policies are required');
  assert.match(original.filePath, /^phase-zero-alpha\/docs\/capture_[\w-]+\.bin$/);
  const object = await realpath(path.join(dev, '.local-uploads', original.filePath));
  const workspace = await realpath(path.join(dev, '.local-uploads', organizationId, 'docs'));
  assert.equal(path.dirname(object), workspace, 'Only modify the disposable policy fixture');
  const fixture = await readFile(object);
  const replacement = Buffer.from(fixture);
  assert.match(fixture.subarray(0, 8).toString(), /^%PDF-1\.[4-7]$/);
  replacement[7] = fixture[7] === 54 ? 55 : 54;
  assert.equal(fixture.length, replacement.length);
  assert.notEqual(digest(fixture), digest(replacement));
  const { PDFDocument } = require('pdf-lib');
  assert.equal((await PDFDocument.load(replacement)).getPageCount(), (await PDFDocument.load(fixture)).getPageCount());

  const collectionId = randomUUID();
  const selectionKey = { organizationId, collectionId, documentId: original.id };
  const selection = () => db.lifeEvidenceDocument.findUniqueOrThrow({ where: { organizationId_collectionId_documentId: selectionKey } });
  const operation = (operation, body, options = {}) => request(endpoint, { body: { collectionId, operation, ...body }, ...options });
  const created = await operation('create', { kind: 'INSURANCE', title: 'Synthetic byte verification' });
  const old = await operation('original', { revision: created.revision, documentId: original.id, purpose: 'POLICY' });
  const preview = await operation('preview', { documentId: textSource.id, terms: ['AG-426918'] });
  const saved = await operation('text-copy', { revision: old.revision, documentId: textSource.id, purpose: 'POLICY',
    terms: ['AG-426918'], token: preview.token });
  const zip = (revision, documentIds, options = {}) => operation('export',
    { revision, documentIds, includeNarrative: false, originalsReviewed: true }, options);
  const archive = async response => require('jszip').loadAsync(Buffer.from(await response.arrayBuffer()), { checkCRC32: true });

  const downloaded = await archive(await zip(saved.revision, [original.id], { raw: true }));
  assert.equal(digest(await downloaded.file(/original\.pdf$/)[0].async('nodebuffer')), digest(fixture));
  report.originalBytes = fixture.length;
  report.equalLengthReplacementStatus = null;
  try {
    await writeFile(object, replacement);
    const refusal = await zip(saved.revision, [original.id], { status: 409 });
    report.equalLengthReplacementStatus = 409;
    assert.match(refusal.error, /changed/i);
    await operation('original', { revision: saved.revision, documentId: original.id, purpose: 'POLICY' }, { status: 409 });
    const redacted = await archive(await zip(saved.revision, [textSource.id], { raw: true }));
    assert.deepEqual(Object.keys(redacted.files).sort(), ['case-overview.txt', 'evidence/01-text-copy.txt']);
    for (const item of Object.values(redacted.files)) assert.doesNotMatch(await item.async('string'), /AG-426918/);
  } finally {
    await writeFile(object, fixture);
  }

  assert.equal((await selection()).sourceHash, digest(fixture), 'Capture and review hashes agree');
  await db.lifeEvidenceDocument.update({ where: { organizationId_collectionId_documentId: selectionKey }, data: { sourceHash: null } });
  const detail = await request(`${endpoint}?${new URLSearchParams({ collectionId })}`);
  assert.equal(detail.documents.find(row => row.id === original.id).originalReviewRequired, true);
  await zip(saved.revision, [original.id], { status: 409 });
  if (browser) report.browser = await browser(collectionId);
  const reselection = await operation('original', { revision: saved.revision, documentId: original.id, purpose: 'POLICY' });
  assert.equal((await selection()).sourceHash, digest(fixture));
  await zip(saved.revision, [original.id], { status: 409 });
  const accepted = await archive(await zip(reselection.revision, [original.id], { raw: true }));
  assert.equal(digest(await accepted.file(/original\.pdf$/)[0].async('nodebuffer')), digest(fixture));
  const legacy = 'integrity-legacy-original';
  const legacyPath = `${organizationId}/docs/${legacy}.pdf`;
  await writeFile(path.join(workspace, `${legacy}.pdf`), fixture, { flag: 'wx' });
  await db.document.create({ data: {
    id: legacy, organizationId, uploadedById: 'phase-zero-owner', name: 'Synthetic legacy original.pdf',
    filePath: legacyPath, mimeType: 'application/pdf', size: fixture.length, uploadDate: new Date(0), lastModified: new Date(0),
    content: {}, embeddings: {}, entities: {}, sharing: {}, revisions: {}, processing: {}, analysis: {},
  } });
  const legacySelection = await operation('original', { revision: reselection.revision, documentId: legacy, purpose: 'POLICY' });
  const legacyZip = await archive(await zip(legacySelection.revision, [legacy], { raw: true }));
  assert.equal(digest(await legacyZip.file(/original\.pdf$/)[0].async('nodebuffer')), digest(fixture));
  report.passed = ['Exact original ZIP bytes', 'Same-length replacement refused', 'Changed managed capture cannot be reselected',
    'Unaffected redacted copy exported with no original or canary', 'Legacy selection required reselection',
    'Legacy original without a capture exported after a verified read', 'Stale pack revision denied'];
}
