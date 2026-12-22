import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { lexicalQuery, rankCandidates, selectPassage } from '../../src/lib/ai/assistant/retrieval';
import { rankEvidence, verifyEvidenceSpans, type EvidenceSource } from '../../src/lib/ai/vault-evidence';

function source(id: string, text: string): EvidenceSource {
  return { id, text, title: 'Policy', revision: 'v1', pages: [] };
}

test('indexed lexical retrieval respects tenant, folder and activity across overlapping windows', async () => {
  const db = new PGlite();
  try {
    await db.exec(`CREATE TABLE documents (
      id text PRIMARY KEY, name text, "organizationId" text, "folderId" text,
      "workflowStatus" text, "deletedAt" timestamp, "extractedText" text,
      description text, summary text, tags text[], analysis jsonb
    )`);
    const text = ' '.repeat(32020) + 'harbor ' + ' '.repeat(98) + 'lighthouse ' +
      ' '.repeat(33000) + 'semaphore QX-482';
    assert(text.indexOf('lighthouse') < 32128 && text.indexOf('lighthouse') + 10 > 32128);
    for (const [id, org, folder, status] of [
      ['root', 'a', null, 'APPROVED'],
      ['nested', 'a', 'f', 'DRAFT'],
      ['foreign', 'b', null, 'APPROVED'],
      ['archived', 'a', null, 'ARCHIVED'],
      ['rejected', 'a', null, 'REJECTED'],
      ['deleted', 'a', null, 'APPROVED'],
    ]) {
      await db.query(`INSERT INTO documents
        (id, name, "organizationId", "folderId", "workflowStatus", "deletedAt", "extractedText")
        VALUES ($1, 'Report', $2, $3, $4, $5, $6)`,
        [id, org, folder, status, id === 'deleted' ? '2020-02-01' : null, text]);
    }
    await db.exec(await readFile('prisma/migrations/20261222090000_assistant_lexical_index/migration.sql', 'utf8'));
    const find = async (question: string, folder?: string | null) => {
      const sql = lexicalQuery(question, 'a', folder);
      const { rows } = await db.query<{ id: string }>(sql.text, sql.values);
      return rows.map(row => row.id);
    };
    // A repeated overlap hit must be counted once, including after the index is updated.
    assert.deepEqual(await find('harbor'), ['nested', 'root']);
    assert.deepEqual(await find('lighthouse', null), ['root']);
    assert.deepEqual(await find('semaphore', 'f'), ['nested']);
    assert.deepEqual(await find('qx-482'), ['nested', 'root']);
    assert.deepEqual(await find('qx-483'), []);
    await db.exec(`INSERT INTO documents (id, name, "organizationId", "workflowStatus", "extractedText")
      SELECT 'collision-' || i, 'QX-4820', 'a', 'APPROVED', 'QX-482/A ZZ-QX-482 QX-482-Z'
      FROM generate_series(1, 60) i`);
    assert.deepEqual(await find('qx-482'), ['nested', 'root']);
    assert.deepEqual(await find('harbor', 'missing'), []);
    await db.exec(`UPDATE documents SET "workflowStatus"='ARCHIVED' WHERE id='root'`);
    assert.deepEqual(await find('harbor'), ['nested']);
    assert.deepEqual(await find('semaphore'), ['nested']);
  } finally {
    await db.close();
  }
});

test('fusion counts each document once per path and checks complete identifiers', () => {
  const docs = [source('one', 'QX-482'), source('two', 'QX-4820')];
  const ids = (dense: string[]) => rankCandidates('policy', docs, ['two'], dense, false).map(row => row.id);
  assert.deepEqual(ids(['one', 'one', 'one', 'two']), ['two', 'one']);
  assert.deepEqual(ids(['one', 'two']), ['two', 'one']);
  assert.deepEqual(rankCandidates('QX-482', docs, ['two'], ['one'], true), [docs[0]]);
  assert.equal(selectPassage('QX-482', docs[1]), null);
});

test('attribute questions require evidence in the same passage, even with a matching title or ID', () => {
  const doc = { ...source('one', 'Contract AX-49. Monthly rent USD 800.'), title: 'Maple lease' };
  assert.equal(selectPassage('What is the Maple lease deposit?', doc), null);
  assert.equal(selectPassage('Parking fee AX-49', doc), null);
  assert.equal(selectPassage('What is the annual rent for Maple?', doc), null);
  assert.equal(selectPassage('What is the monthly rent for Maple?', doc)?.quote, doc.text);
  assert.equal(selectPassage('What is the monthly fee?', { ...doc, text: doc.text + ' '.repeat(800) + 'Service fee USD 4.' }), null);
});

test('an unrelated first hit does not hide a later complete passage', () => {
  const intro = 'Monthly newsletter.' + ' '.repeat(900);
  const doc = source('plan', intro + 'Monthly fee USD 14.');
  doc.pages = [{ page: 1, start: 0, end: intro.length }, { page: 2, start: intro.length, end: doc.text.length }];
  const hit = selectPassage('What is the monthly fee?', doc);
  assert(hit);
  assert.equal(hit.page, 2);
  assert.equal(hit.quote, 'Monthly fee USD 14.');
  assert.deepEqual(verifyEvidenceSpans([hit], [doc]), [hit]);
  assert.equal(selectPassage('What is the monthly fee?', { ...doc, text: intro + 'Service fee USD 14.' }), null);
});

test('policy supersession requires matching issuer and permits explicit history', () => {
  const policy = (id: string, year: number, issuer = 'Birch') =>
    source(id, 'Policy number: QX-482\nInsurer: ' + issuer + '\nEffective date: ' + year + '-02-10');
  const docs = [policy('old', 2020), policy('new', 2021), policy('other', 2019, 'Fir')];
  const ids = docs.map(row => row.id);
  assert.deepEqual(rankCandidates('QX-482', docs, ids, [], false), docs.slice(1));
  assert.deepEqual(rankCandidates('Compare QX-482 versions', docs, ids, [], false), docs);
});

test('current policy questions exclude future and expired terms without hiding comparison evidence', () => {
  const today = new Date().toISOString().slice(0, 10);
  const policy = (id: string, dates: string) =>
    source(id, 'Policy number: QX-482\nInsurer: Birch\n' + dates);
  const docs = [
    policy('future', 'Effective date: 9999-01-01'),
    policy('active', 'Effective date: ' + today + '\nExpiry date: ' + today),
    policy('expired', 'Expiry date: 2000-12-31'),
  ];
  const ids = docs.map(doc => doc.id);
  for (const rerank of [false, true]) {
    assert.deepEqual(rankCandidates('Current policy premium QX-482', docs, ids, [], rerank), [docs[1]]);
    assert.deepEqual(rankCandidates('QX-482 active today?', docs, [], ids, rerank), [docs[1]]);
    assert.deepEqual(rankCandidates('Compare current and future QX-482', docs, ids, [], rerank), docs);
  }
  for (const label of ['Expiry date: 2000-02-30', 'Expiry date: 2000-01-01\nExpiry date: 9999-01-01',
    'Passport expires: 2000-01-01']) {
    const unknown = policy('unknown', label);
    assert.deepEqual(rankCandidates('Current QX-482', [unknown], ['unknown'], [], false), [unknown]);
  }
});

test('passages retain actual page and offsets and reject changed quotes or revisions', () => {
  const prefix = 'General terms\n';
  const doc = source('one', prefix + 'Deductible USD 370');
  doc.pages = [{ page: 8, start: prefix.length, end: doc.text.length }];
  const span = selectPassage('deductible', doc);
  assert(span);
  assert.equal(span.page, 8);
  assert.equal(span.start, prefix.length);
  assert.equal(span.quote, doc.text.slice(span.start, span.end));
  assert.deepEqual(verifyEvidenceSpans([span], [doc]), [span]);
  assert.deepEqual(verifyEvidenceSpans([{ ...span, quote: 'Deductible USD 1' }], [doc]), []);
  assert.deepEqual(verifyEvidenceSpans([span], [{ ...doc, revision: 'v2' }]), []);
  assert.equal(selectPassage('deductible', { ...doc, pages: [] })?.page, null);
});

test('a reference in a multi-invoice packet binds amounts to the correct page', () => {
  const first = 'Invoice QX-4820\nTotal USD 900.\n';
  const second = 'Invoice QX-482\nTotal USD 12.';
  const doc = source('packet', first + second);
  doc.pages = [{ page: 4, start: 0, end: first.length }, { page: 5, start: first.length, end: doc.text.length }];
  const question = 'What is the total for QX-482?';
  const selected = selectPassage(question, doc);
  assert(selected);
  assert.equal(selected.page, 5);
  assert.equal(selected.start, first.length);
  assert.equal(selected.quote, second);
  assert.deepEqual(verifyEvidenceSpans([selected], [doc]), [selected]);
  const chat = rankEvidence(question, [doc]);
  assert.equal(chat.length, 1);
  assert.equal(chat[0].page, 5);
  assert.match(chat[0].quote, /USD 12/);
  const missing = { ...doc, text: doc.text.replace('Total USD 12.', 'No data here.') };
  assert.equal(selectPassage(question, missing), null);
  assert.deepEqual(rankEvidence(question, [missing]), []);
});

test('plural queries select the page with the actual term and reject incidental substrings', () => {
  const prefix = 'Policyholder overview\n' + ' '.repeat(950);
  const doc = { ...source('renewal', prefix + 'Policy limit 42'), title: 'renewal.pdf',
    pages: [{ page: 2, start: prefix.length, end: prefix.length + 15 }] };
  const passage = selectPassage('policies', doc);
  assert.equal(passage?.page, 2);
  assert.equal(passage?.quote, 'Policy limit 42');
  assert.equal(selectPassage('car', source('card', 'Membership card')), null);
  const titled = { ...source('plan', 'Recurring charge'), title: '07_ai_subscription.pdf' };
  assert.equal(selectPassage('how many are subscriptions', titled)?.quote, 'Recurring charge');
});

test('repeated terms on separate pages cannot jointly support a fee', () => {
  const text = 'Monthly '.repeat(60) + 'fee '.repeat(120);
  const doc = source('schedule', text.repeat(25));
  doc.pages = Array.from({ length: 50 }, (_, i) => ({ page: i + 1, start: i * 480, end: (i + 1) * 480 }));
  assert.equal(selectPassage('What is the monthly fee?', doc), null);
});

test('first-offset optimization keeps exact terms ahead of synonyms on distant pages', () => {
  const early = 'Annual charge 200. ' + 'Synthetic note. '.repeat(3000);
  const late = 'Yearly charge 175.';
  const doc = source('rates', early + late);
  doc.pages = [{ page: 1, start: 0, end: early.length }, { page: 2, start: early.length, end: doc.text.length }];
  assert.equal(selectPassage('yearly', doc)?.quote, late);
  assert.equal(selectPassage('annual', doc)?.page, 1);
  assert.equal(selectPassage('annual charge', doc)?.start, 0);
});
