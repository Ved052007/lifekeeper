import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { until } from './phase-zero-local.mjs';

const org = 'phase-zero-alpha';
const user = 'phase-zero-owner';
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const upload = '/api/v1/documents/upload';
const terminal = ['COMPLETED', 'FAILED'];

export async function replayPhaseThree({ request, database, require, queueOrigin, dev, png }) {
  const { prisma } = database;
  const passed = [];
  const pass = name => { passed.push(name); console.log(name); };
  const details = id => `/api/v1/documents/${id}`;
  const intelligence = id => `${details(id)}/intelligence`;
  const read = (id, status = 200) => request(details(id), { status });
  const finish = id => until(`capture ${id}`, async () => {
    const doc = await read(id);
    return terminal.includes(doc.processing.currentStatus) && doc;
  });
  async function queue(name, data = {}) {
    const res = await fetch(`${queueOrigin}/e/phase-zero-local`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, data, id: randomUUID() }), signal: AbortSignal.timeout(15000),
    });
    assert.equal(res.status, 200);
    await res.body?.cancel();
  }
  function form(contents, mime, filename, toInbox = false) {
    const fields = new FormData();
    fields.append('file', new File([contents], filename, { type: mime }));
    if (toInbox) fields.append('inbox', 'true');
    return fields;
  }
  const text = Buffer.from('Invoice from Synthetic Supply\nInvoice number: CAP-1150\nAmount due: USD 247.00\nDue date: 2034-06-30\nLK_CAPTURE_CONTENT_CANARY');

  const accepted = await request(upload, { body: form(text, 'text/plain', 'invoice.txt') });
  assert.equal(accepted.processingStatus, 'QUEUED');
  assert.equal(accepted.url, `${details(accepted.id)}/download`);
  const ready = await finish(accepted.id);
  const first = ready.content.capture.generation;
  const snapshot = await request(`${intelligence(accepted.id)}?generation=${first}`);
  assert.equal(snapshot.snapshot.text, text.toString());
  assert.equal(snapshot.snapshot.textHash, hash(text));
  assert.deepEqual(snapshot.snapshot.evidence.pages, []);
  assert.equal(snapshot.snapshot.evidence.observations.amount.value, 247);
  assert.equal(snapshot.snapshot.evidence.observations.policyNumber.status, 'absent');
  const ledger = await prisma.documentCapture.findUnique({ where: { id: first } });
  assert.equal(ledger.sourceHash, hash(text));
  assert.equal(ledger.state, 'DONE');
  await request(`${intelligence(accepted.id)}?generation=${first}`, { actor: 'foreign', status: 404 });
  await request(intelligence(accepted.id), { actor: 'viewer', method: 'POST', status: 403 });
  const next = await request(intelligence(accepted.id), { method: 'POST', status: 202 });
  assert.notEqual(next.runId, first);
  await queue('document/inbox.requested', { documentId: accepted.id, organizationId: org, runId: first });
  assert.equal((await finish(accepted.id)).content.capture.generation, next.runId);
  assert.deepEqual((await request(`${intelligence(accepted.id)}?generation=${first}`)).snapshot, snapshot.snapshot);

  const approval = `${intelligence(accepted.id)}/approve`;
  const change = { sourceGeneration: next.runId, classification: 'INVOICE', amount: 249, dueDate: '2034-06-30', createAsset: false };
  await request(approval, { body: { ...change, sourceGeneration: first }, status: 409 });
  await Promise.all([request(approval, { body: change }), request(approval, { body: change })]);
  assert.equal(await prisma.lifeReminder.count({ where: { documentId: accepted.id } }), 1);
  const approved = await read(accepted.id);
  assert.equal(approved.analysis.intelligenceReview.sourceGeneration, next.runId);
  assert.ok(approved.analysis.intelligenceReview.overriddenFields.includes('amount'));
  pass('Shared Vault capture, scoped immutable evidence, duplicate event and simultaneous approval');

  const { PDFDocument } = require('pdf-lib');
  const pdf = await PDFDocument.create();
  pdf.addPage().drawText('Synthetic policy summary. Retain the second page for review.');
  pdf.addPage().drawText('Policy expiry date: 2034-06-30\nPremium: USD 470.00', { x: 50, y: 715 });
  const pdfBytes = await pdf.save();
  const uploadedPDF = await request(upload, { body: form(pdfBytes, 'application/pdf', 'text-policy.pdf', true), status: 202 });
  const policy = await finish(uploadedPDF.id);
  const policyEvidence = (await request(`${intelligence(uploadedPDF.id)}?generation=${policy.content.capture.generation}`)).snapshot;
  assert.equal(policy.workflowStatus, 'REVIEW');
  assert.deepEqual(policyEvidence.evidence.pages.map(page => page.page), [1, 2]);
  const second = policyEvidence.evidence.pages[1];
  assert.match(policyEvidence.text.slice(second.start, second.end), /Policy expiry date: 2034-06-30/);
  const quote = policyEvidence.evidence.fields.expirationDate;
  assert.equal(quote.page, 2);
  assert.match(policyEvidence.text.slice(quote.start, quote.end), /2034-06-30/);
  const duplicate = await request(upload, { body: form(pdfBytes, 'application/pdf', 'copy.pdf', true) });
  assert.deepEqual(duplicate, { id: uploadedPDF.id, duplicate: true });
  const otherOrg = await request(upload, { actor: 'foreign', body: form(pdfBytes, 'application/pdf', 'copy.pdf', true), status: 202 });
  assert.notEqual(otherOrg.id, duplicate.id);
  pass('PDF evidence retains page offsets and Inbox duplicates are scoped per workspace');

  const JSZip = require('jszip');
  const zip = new JSZip();
  zip.file('[Content_Types].xml', '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
  zip.file('_rels/.rels', '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
  zip.file('word/document.xml', '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Synthetic DOCX renewal note</w:t></w:r></w:p></w:body></w:document>');
  const docx = await request(upload, { body: form(await zip.generateAsync({ type: 'nodebuffer' }),
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'note.docx'), status: 200 });
  assert.match((await finish(docx.id)).extractedText, /Synthetic DOCX renewal note/);
  if (png) {
    const receipt = await request(upload, { body: form(png, 'image/png', 'receipt.png') });
    const image = await finish(receipt.id);
    assert.match(image.extractedText, /Synthetic Capture Receipt/i);
    const scan = await PDFDocument.create();
    const scanImage = await scan.embedPng(png);
    scan.addPage().drawImage(scanImage, { x: 15, y: 500, width: 550, height: 132 });
    const uploaded = await request(upload, { body: form(await scan.save(), 'application/pdf', 'scan.pdf', true), status: 202 });
    const failed = await finish(uploaded.id);
    assert.equal(failed.processing.currentStatus, 'FAILED');
    const result = await request(`${intelligence(uploaded.id)}?generation=${failed.content.capture.generation}`);
    assert.equal(result.snapshot.evidence.provider, 'unavailable');
    assert.equal(result.snapshot.evidence.textStatus, 'unreadable');
  }
  const broken = await request(upload, { body: form(Buffer.from('%PDF-1.4\ncorrupt'), 'application/pdf', 'unreadable.pdf', true), status: 202 });
  assert.equal((await finish(broken.id)).processing.currentStatus, 'FAILED');
  await request(upload, { body: form('unsupported', 'application/octet-stream', 'sample.bin'), status: 400 });
  pass('DOCX, corrupt PDF and unsupported media handling; local OCR fixtures when configured');

  // Seed durable states at crash boundaries without weakening the app's authorization or storage checks.
  const expired = new Date(0);
  const recoveries = [];
  for (const [state, attempts] of [['QUEUED', 0], ['DELIVERED', 1], ['RUNNING', 1]]) {
    const id = `phase-three-${randomUUID()}`;
    const runId = `run_${randomUUID()}`;
    const key = `${org}/docs/capture_${runId}.bin`;
    const object = path.join(dev, '.local-uploads', key);
    mkdirSync(path.dirname(object), { recursive: true });
    writeFileSync(object, text);
    await prisma.$transaction(async tx => {
      await tx.document.create({ data: {
        id, organizationId: org, uploadedById: user, name: 'Interrupted capture', filePath: key,
        size: text.length, mimeType: 'text/plain', uploadDate: new Date(), lastModified: new Date(),
        processing: { capture: true, currentStatus: state === 'RUNNING' ? 'PROCESSING' : 'QUEUED', runId },
        content: {}, analysis: {}, sharing: {}, entities: {}, embeddings: {}, revisions: {},
      } });
      await tx.documentCapture.create({ data: {
        id: runId, organizationId: org, targetId: id, documentId: id, mode: 'vault', objectKey: key,
        sourceHash: hash(text), backend: 'local', state, leaseToken: state === 'RUNNING' ? 'expired-worker' : null,
        dueAt: expired, attempts,
      } });
    });
    recoveries.push({ id, runId, object, attempts });
  }
  const orphanRun = `run_${randomUUID()}`;
  const orphanKey = `${org}/docs/capture_${orphanRun}.bin`;
  const orphan = path.join(dev, '.local-uploads', orphanKey);
  writeFileSync(orphan, text);
  await prisma.documentCapture.create({ data: {
    id: orphanRun, organizationId: org, targetId: 'uncommitted-capture', mode: 'vault', objectKey: orphanKey,
    sourceHash: hash(text), backend: 'local', state: 'STORING', dueAt: expired,
  } });
  await queue('document/capture.reconcile');
  for (const { id, runId, object, attempts } of recoveries) {
    assert.equal((await finish(id)).processing.currentStatus, 'COMPLETED');
    assert.ok(existsSync(object));
    const recovered = await prisma.documentCapture.findUnique({ where: { id: runId } });
    assert.equal(recovered.attempts, attempts + 1);
    assert.equal(recovered.state, 'DONE');
    assert.equal(recovered.textHash, hash(text));
    assert.equal(await prisma.documentCapture.count({ where: { organizationId: org, documentId: id, state: 'DONE' } }), 1);
  }
  await until('orphan original removed', () => !existsSync(orphan));
  await request(details(uploadedPDF.id), { method: 'DELETE' });
  await request(upload, { body: form(pdfBytes, 'application/pdf', 'archived-copy.pdf', true), status: 409 });
  await request(`${details(accepted.id)}?permanent=true`, { method: 'DELETE' });
  assert.equal(await prisma.documentCapture.count({ where: { documentId: accepted.id } }), 0);
  await request(`${intelligence(accepted.id)}?generation=${first}`, { status: 404 });
  pass('Reconciler recovers commit, dispatch and extraction interruptions, reaps the orphan, and preserves archive rules');
  return { passed, imageAndScanFixtures: Boolean(png) };
}
