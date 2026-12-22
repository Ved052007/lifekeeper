import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { snapshot } from './phase-zero-local.mjs';

const { project, output, require } = snapshot(process.argv[2]);
const { PGlite } = require('@electric-sql/pglite');
const migrationsRoot = path.join(project, 'prisma', 'migrations');
const migrations = readdirSync(migrationsRoot, { withFileTypes: true })
  .filter(entry => entry.isDirectory()).map(entry => entry.name).sort().map(name => ({
    name, sql: readFileSync(path.join(migrationsRoot, name, 'migration.sql'), 'utf8'),
  }));
const firstReview = migrations.findIndex(m => m.name === '20261209110000_evidence_source_reviews');
assert.ok(firstReview > 0);
const forward = migrations.splice(firstReview);
assert.ok(forward.some(m => m.name === '20261222090000_assistant_lexical_index'));
const indexes = async db => (await db.query(`SELECT indexname FROM pg_indexes
  WHERE schemaname = 'public' AND tablename = 'documents'
    AND indexname IN ('documents_assistant_long','documents_assistant_terms') ORDER BY indexname`))
  .rows.map(row => row.indexname);
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const fixture = Buffer.from('Synthetic incident policy\nRecorded expiry date: 2027-03-31\n');
const hash = digest(fixture);
const storage = path.join(output, 'restore-synthetic-original');
mkdirSync(storage, { recursive: true });
const sourceFile = path.join(storage, 'source.txt');
const backupFile = path.join(storage, 'backup.txt');
writeFileSync(sourceFile, fixture);
writeFileSync(backupFile, readFileSync(sourceFile));

const readSelections = async db => (await db.query(`SELECT p.reviewed, p.revision, d."documentId", d.mode, d.purpose, d."sourceHash", d.ranges
  FROM life_evidence_packs p JOIN life_evidence_documents d USING ("organizationId", "collectionId")
  WHERE p."organizationId" = 'restore-review' ORDER BY d."documentId"`)).rows;

let db = await PGlite.create();
try {
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated;`);
  for (const migration of migrations) await db.transaction(tx => tx.exec(migration.sql));
  await db.exec(`INSERT INTO organizations (id, name, slug, "updatedAt") VALUES ('restore-review','Synthetic restore','restore-review',now());
    INSERT INTO users (id,"clerkId",email,"organizationId","updatedAt") VALUES ('restore-owner','restore-clerk','restore@example.test','restore-review',now());
    INSERT INTO life_graph_nodes (id,"organizationId",kind,label) VALUES ('restore-pack','restore-review','EVIDENCE_COLLECTION','Synthetic pack');
    INSERT INTO life_evidence_packs ("organizationId","collectionId",kind,reviewed,revision)
      VALUES ('restore-review','restore-pack','INSURANCE',true,2);`);
  for (const [document, mode, ranges] of [['original', 'ORIGINAL', []], ['redacted', 'TEXT_COPY', [{ start: 9, end: 17 }]]]) {
    await db.query(`INSERT INTO documents (id,"organizationId","uploadedById",name,size,"mimeType","filePath",
      "uploadDate","lastModified","updatedAt",content,embeddings,entities,sharing,revisions,processing,analysis,"extractedText")
      VALUES ($1,'restore-review','restore-owner','Synthetic policy',$2,'text/plain','restore-review/docs/' || $1 || '.txt',
        now(),now(),now(),'{}','{}','{}','{}','{}','{}','{}',$3)`, [document, fixture.length, fixture.toString()]);
    await db.query(`INSERT INTO life_evidence_documents ("organizationId","collectionId","documentId",purpose,mode,"sourceHash",ranges)
      VALUES ('restore-review','restore-pack',$1,'POLICY',$2,$3,$4)`, [document, mode, hash, JSON.stringify(ranges)]);
  }
  const selections = await readSelections(db);
  assert.equal(selections.length, 2);
  const backup = await db.dumpDataDir('gzip');
  const archive = Buffer.from(await backup.arrayBuffer());
  for (const step of ['forward', 'restore and reapply']) {
    if (step === 'restore and reapply') {
      await db.close();
      db = await PGlite.create({ loadDataDir: new Blob([archive], { type: 'application/gzip' }) });
      await assert.rejects(db.query('SELECT "incidentDate" FROM life_evidence_packs'), { code: '42703' });
      assert.deepEqual(await readSelections(db), selections);
    }
    assert.deepEqual(await indexes(db), []);
    for (const migration of forward) await db.transaction(tx => tx.exec(migration.sql));
    assert.deepEqual(await indexes(db), ['documents_assistant_long', 'documents_assistant_terms']);
    assert.deepEqual(await readSelections(db), selections);
    const { rows } = await db.query(`SELECT "incidentDate", "reviewedSource", "staleReason" FROM life_evidence_packs
      JOIN life_evidence_documents USING ("organizationId", "collectionId")`);
    assert.ok(rows.every(row => Object.values(row).every(value => value === null)));
    await assert.rejects(db.query(`UPDATE life_evidence_documents SET "staleReason" = 'invalid'`), { code: '23514' });
    await db.exec('SET ROLE authenticated');
    await assert.rejects(db.query('SELECT * FROM life_evidence_documents'), { code: '42501' });
    await db.exec('RESET ROLE');
    assert.equal(digest(readFileSync(backupFile)), hash);
    console.log(`${step}: selections, redaction ranges, original digest and role restrictions passed`);
  }
  writeFileSync(path.join(output, 'phase-seven-restore.json'), JSON.stringify({
    migrations: forward.map(m => ({ name: m.name, sha256: digest(m.sql) })),
    schemaBackupBytes: archive.length, schemaBackupSha256: digest(archive),
    originalSha256: hash, selectionsPreserved: selections.length }, null, 2));
} finally {
  await db.close();
}
