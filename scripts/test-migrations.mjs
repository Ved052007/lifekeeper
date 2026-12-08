import { PGlite } from '@electric-sql/pglite';
import { readdir, readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const db = new PGlite();
const evidenceHashMigration = '20261209100000_evidence_original_hashes';
try {
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated;`);
  const migrations = (await readdir('prisma/migrations', { withFileTypes: true }))
    .filter(entry => entry.isDirectory()).map(entry => entry.name).sort();
  assert.ok(migrations.length > 0, 'No tracked migrations to replay');
  let originalEvidenceGuard;
  let expandEvidenceGuard;
  for (const migration of migrations) {
    const sql = await readFile(`prisma/migrations/${migration}/migration.sql`, 'utf8');
    if (migration === evidenceHashMigration) {
      const { rows } = await db.query(`SELECT pg_get_constraintdef(oid) AS definition FROM pg_constraint
        WHERE conrelid = 'life_evidence_documents'::regclass AND conname = 'life_evidence_documents_check'`);
      assert.equal(rows.length, 1);
      originalEvidenceGuard = rows[0].definition;
      expandEvidenceGuard = sql;
    }
    await db.transaction(tx => tx.exec(sql));
  }
  const { rows: unsafe } = await db.query(`SELECT relname FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND relkind='r' AND (NOT relrowsecurity OR
      has_table_privilege('anon',c.oid,'SELECT') OR has_table_privilege('authenticated',c.oid,'SELECT'))`);
  assert.deepEqual(unsafe, [], 'All application tables must be private');
  for (const role of ['anon', 'authenticated']) {
    await db.exec(`SET ROLE ${role}`);
    await assert.rejects(db.query('SELECT * FROM public.documents LIMIT 1'), error => error.code === '42501');
    await assert.rejects(db.query('SELECT * FROM public.life_graph_edges LIMIT 1'), error => error.code === '42501');
    await assert.rejects(db.query('SELECT * FROM public.document_comparisons LIMIT 1'), error => error.code === '42501');
    await assert.rejects(db.query('SELECT * FROM public.life_insights LIMIT 1'), error => error.code === '42501');
    await assert.rejects(db.query('SELECT * FROM public.life_actions LIMIT 1'), error => error.code === '42501');
    await assert.rejects(db.query('SELECT * FROM public.life_readiness_plans LIMIT 1'), error => error.code === '42501');
    await assert.rejects(db.query('SELECT * FROM public.life_evidence_packs LIMIT 1'), error => error.code === '42501');
    await assert.rejects(db.query('SELECT * FROM public.life_evidence_documents LIMIT 1'), error => error.code === '42501');
    await assert.rejects(db.query('SELECT * FROM public.assistant_write_intents LIMIT 1'), error => error.code === '42501');
    await db.exec('RESET ROLE');
  }
  await db.query('SELECT "processingStartedAt" FROM billing_events LIMIT 1');
  await db.query('SELECT "acknowledgedAt" FROM security_incidents LIMIT 1');
  await db.query('SELECT revision FROM conversations LIMIT 1');
  await db.query('SELECT filters FROM saved_searches LIMIT 1');
  await db.query('SELECT "assetId" FROM documents LIMIT 1');
  await db.query(`SELECT 'RECEIPTS_WARRANTIES'::"DocumentType"`);
  for (const table of [
    'personal_subscriptions', 'personal_bills', 'personal_warranties',
    'life_reminders', 'life_assets', 'life_profiles',
    '_PersonalSubscriptionDocuments', '_PersonalBillDocuments',
  ]) {
    await db.query(`SELECT * FROM "${table}" LIMIT 1`);
  }
  for (let i = 1; i <= 10; i++) {
    const { rows } = await db.query(`INSERT INTO rate_limit_counters (key, count, "resetAt")
      VALUES ('migration-test', 1, now() + interval '1 minute')
      ON CONFLICT (key) DO UPDATE SET count=rate_limit_counters.count+1 RETURNING count`);
    assert.equal(rows[0].count, i);
  }
  await db.exec(`
    INSERT INTO organizations (id, name, slug, "updatedAt") VALUES
      ('graph-org-a', 'Fixture Workspace A', 'fixture-a', now()),
      ('graph-org-b', 'Fixture Workspace B', 'fixture-b', now());
    INSERT INTO users (id, "clerkId", email, "organizationId", "updatedAt") VALUES
      ('graph-member', 'fixture-member', 'graph@example.test', 'graph-org-a', now());
    INSERT INTO life_assets (id, "organizationId", "userId", name, category, "updatedAt") VALUES
      ('graph-asset', 'graph-org-a', 'graph-member', 'Fixture vehicle', 'PROPERTY_VEHICLE', now());
    INSERT INTO life_graph_nodes (id, "organizationId", kind, "assetId", label) VALUES
      ('node-a', 'graph-org-a', 'ASSET', 'graph-asset', NULL),
      ('node-b', 'graph-org-a', 'PERSON', NULL, 'Fixture driver'),
      ('node-c', 'graph-org-b', 'PERSON', NULL, 'Foreign fixture');
  `);
  await assert.rejects(db.query(`INSERT INTO life_graph_nodes (id, "organizationId", kind, "assetId")
    VALUES ('foreign-asset', 'graph-org-b', 'ASSET', 'graph-asset')`), error => error.code === '23503');
  await assert.rejects(db.query(`INSERT INTO life_graph_nodes (id, "organizationId", kind, "assetId")
    VALUES ('wrong-kind', 'graph-org-a', 'PERSON', 'graph-asset')`), error => error.code === '23514');
  const insertEdge = (from, to) => db.query(`INSERT INTO life_graph_edges (id, "organizationId", "fromId", "toId", type)
    VALUES ('edge-test', 'graph-org-a', $1, $2, 'ASSOCIATED_PERSON')`, [from, to]);
  await assert.rejects(insertEdge('node-b', 'node-a'), error => error.code === '23514');
  await assert.rejects(insertEdge('node-a', 'node-a'), error => error.code === '23514');
  await assert.rejects(insertEdge('node-a', 'node-c'), error => error.code === '23503');
  await insertEdge('node-a', 'node-b');
  await db.query(`DELETE FROM life_assets WHERE id = 'graph-asset'`);
  assert.deepEqual((await db.query(`SELECT id FROM life_graph_nodes WHERE id = 'node-a'`)).rows, []);
  assert.deepEqual((await db.query(`SELECT id FROM life_graph_edges WHERE id = 'edge-test'`)).rows, []);
  await db.exec(`
    INSERT INTO documents (id, "organizationId", "uploadedById", name, size, "mimeType", "filePath",
      "uploadDate", "lastModified", "updatedAt", content, embeddings, entities, sharing, revisions, processing, analysis)
    SELECT id, org, 'graph-member', 'Fixture', 20, 'text/plain', '/fixture',
      now(), now(), now(), '{}', '{}', '{}', '{}', '{}', '{}', '{}'
    FROM (VALUES ('doc-a', 'graph-org-a'), ('doc-b', 'graph-org-a'), ('doc-c', 'graph-org-b')) AS fixtures(id, org);
  `);
  const compare = (first, second) => db.query(`INSERT INTO document_comparisons
    ("organizationId", "firstId", "secondId", "firstIsEarlier") VALUES ('graph-org-a', $1, $2, true)`, [first, second]);
  await assert.rejects(compare('doc-a', 'doc-a'), error => error.code === '23514');
  await assert.rejects(compare('doc-b', 'doc-a'), error => error.code === '23514');
  await assert.rejects(compare('doc-a', 'doc-c'), error => error.code === '23503');
  await compare('doc-a', 'doc-b');
  await db.query("DELETE FROM documents WHERE id = 'doc-b'");
  assert.deepEqual((await db.query('SELECT * FROM document_comparisons')).rows, []);
  await db.query(`INSERT INTO life_insights ("organizationId", id) VALUES ('graph-org-a', 'fixture-insight')`);
  await db.query(`INSERT INTO life_insights ("organizationId", id) VALUES ('graph-org-b', 'fixture-insight')`);
  await assert.rejects(db.query(`INSERT INTO life_insights ("organizationId", id) VALUES ('graph-org-a', 'fixture-insight')`),
    error => error.code === '23505');
  await assert.rejects(db.query(`UPDATE life_insights SET status = 'SNOOZED' WHERE id = 'fixture-insight'`),
    error => error.code === '23514');
  await db.query(`INSERT INTO life_actions ("organizationId", id) VALUES ('graph-org-a', 'fixture-action'), ('graph-org-b', 'fixture-action')`);
  await assert.rejects(db.query(`INSERT INTO life_actions ("organizationId", id) VALUES ('graph-org-a', 'fixture-action')`),
    error => error.code === '23505');
  await assert.rejects(db.query(`UPDATE life_actions SET revision = -1 WHERE id = 'fixture-action'`),
    error => error.code === '23514');
  await db.query(`INSERT INTO life_graph_nodes (id, "organizationId", kind, label) VALUES ('fixture-event', 'graph-org-a', 'EVENT', 'Fixture event')`);
  const plan = (org, event) => db.query(`INSERT INTO life_readiness_plans ("organizationId", "eventId", kind, "targetDate")
    VALUES ($1, $2, 'TRAVEL', '2027-01-01')`, [org, event]);
  await assert.rejects(plan('graph-org-a', 'node-b'), error => error.code === '23503');
  await assert.rejects(plan('graph-org-b', 'fixture-event'), error => error.code === '23503');
  await plan('graph-org-a', 'fixture-event');
  await assert.rejects(plan('graph-org-a', 'fixture-event'), error => error.code === '23505');
  await assert.rejects(db.query(`UPDATE life_readiness_plans SET completed = ARRAY['made-up-step']`), error => error.code === '23514');
  await db.query(`DELETE FROM life_graph_nodes WHERE id = 'fixture-event'`);
  assert.deepEqual((await db.query('SELECT * FROM life_readiness_plans')).rows, []);
  await db.query(`INSERT INTO life_graph_nodes (id, "organizationId", kind, label)
    VALUES ('fixture-collection', 'graph-org-a', 'EVIDENCE_COLLECTION', 'Fixture collection')`);
  const pack = (org, collection) => db.query(`INSERT INTO life_evidence_packs ("organizationId", "collectionId", kind)
    VALUES ($1, $2, 'WARRANTY')`, [org, collection]);
  await assert.rejects(pack('graph-org-a', 'node-b'), error => error.code === '23503');
  await assert.rejects(pack('graph-org-b', 'fixture-collection'), error => error.code === '23503');
  await pack('graph-org-a', 'fixture-collection');
  const selection = (document, mode) => db.query(`INSERT INTO life_evidence_documents
    ("organizationId", "collectionId", "documentId", purpose, mode)
    VALUES ('graph-org-a', 'fixture-collection', $1, 'PURCHASE', $2)`, [document, mode]);
  await assert.rejects(selection('doc-c', 'ORIGINAL'), error => error.code === '23503');
  await assert.rejects(selection('doc-a', 'TEXT_COPY'), error => error.code === '23514');
  await selection('doc-a', 'ORIGINAL');
  assert.ok(originalEvidenceGuard && expandEvidenceGuard);
  // Test the forward step with a saved selection from the previous schema.
  await db.transaction(async tx => {
    await tx.exec(`ALTER TABLE life_evidence_documents DROP CONSTRAINT life_evidence_documents_mode_check,
      ADD CONSTRAINT life_evidence_documents_check ${originalEvidenceGuard}`);
    const before = await tx.query('SELECT * FROM life_evidence_documents');
    await tx.exec(expandEvidenceGuard);
    assert.deepEqual((await tx.query('SELECT * FROM life_evidence_documents')).rows, before.rows);
  });
  await assert.rejects(db.query(`UPDATE life_evidence_documents SET "sourceHash" = 'invalid' WHERE "documentId" = 'doc-a'`),
    error => error.code === '23514');
  await db.query(`UPDATE life_evidence_documents SET "sourceHash" = $1 WHERE "documentId" = 'doc-a'`, ['a'.repeat(64)]);
  await assert.rejects(db.query(`UPDATE life_evidence_documents SET ranges = '[{"start":0,"end":1}]' WHERE "documentId" = 'doc-a'`),
    error => error.code === '23514');
  await db.query(`DELETE FROM life_graph_nodes WHERE id = 'fixture-collection'`);
  assert.deepEqual((await db.query('SELECT * FROM life_evidence_packs')).rows, []);
  assert.deepEqual((await db.query('SELECT * FROM life_evidence_documents')).rows, []);
  assert.equal((await db.query(`SELECT id FROM documents WHERE id = 'doc-a'`)).rows.length, 1);
  console.log(`Passed ${migrations.length} migrations, browser-role isolation, atomic counters, and graph, comparison, insight, action, readiness and evidence pack integrity.`);
} finally { await db.close(); }
