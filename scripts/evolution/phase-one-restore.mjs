import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { snapshot } from './phase-zero-local.mjs';

const { project, output, require } = snapshot(process.argv[2]);
const { PGlite } = require('@electric-sql/pglite');
const migrationsRoot = path.join(project, 'prisma', 'migrations');
const migrations = readdirSync(migrationsRoot, { withFileTypes: true }).filter(file => file.isDirectory())
  .map(file => ({ name: file.name, sql: readFileSync(path.join(migrationsRoot, file.name, 'migration.sql'), 'utf8') }))
  .sort((a, b) => a.name.localeCompare(b.name));
const forward = migrations.pop();
assert.match(forward.name, /_assistant_write_intents$/);
const digest = data => createHash('sha256').update(data).digest('hex');
const tableCount = async (db, table) => Number((await db.query(`SELECT count(*) FROM ${table}`)).rows[0].count);
const counts = async db => Promise.all(['organizations', 'users', 'documents', 'life_assets', 'life_graph_nodes',
  'life_graph_edges', 'life_reminders'].map(table => tableCount(db, table)));
const constraints = async db => (await db.query(`SELECT conname, convalidated FROM pg_constraint WHERE conname IN (
  'personal_warranties_receiptDocumentId_fkey','life_assets_receiptDocumentId_fkey','life_reminders_documentId_fkey') ORDER BY conname`)).rows;

const originals = path.join(output, 'restore-private-objects');
const restored = path.join(output, 'restored-private-objects');
mkdirSync(originals, { recursive: true });
mkdirSync(restored, { recursive: true });
const sourceFile = path.join(originals, 'policy.txt');
const restoredFile = path.join(restored, 'policy.txt');
const original = Buffer.from('Synthetic policy restore fixture\n');
writeFileSync(sourceFile, original);

let db = await PGlite.create();
try {
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated;`);
  for (const migration of migrations) await db.transaction(tx => tx.exec(migration.sql));
  await db.exec(`INSERT INTO organizations (id, name, slug, "updatedAt") VALUES ('restore-org','Synthetic restore','restore-fixture',now());
    INSERT INTO users (id,"clerkId",email,"organizationId","updatedAt") VALUES ('restore-actor','restore-clerk','restore@example.test','restore-org',now());
    INSERT INTO life_assets (id,"organizationId","userId",name,category,"updatedAt") VALUES
      ('restore-asset','restore-org','restore-actor','Synthetic vehicle','PROPERTY_VEHICLE',now());
    INSERT INTO life_graph_nodes (id,"organizationId",kind,"assetId",label) VALUES
      ('node-a','restore-org','ASSET','restore-asset',NULL),('node-b','restore-org','PERSON',NULL,'Synthetic owner');
    INSERT INTO life_graph_edges (id,"organizationId","fromId","toId",type) VALUES
      ('restore-edge','restore-org','node-a','node-b','ASSOCIATED_PERSON');`);
  await db.query(`INSERT INTO documents (id,"organizationId","uploadedById",name,size,"mimeType","filePath",
    "uploadDate","lastModified","updatedAt",content,embeddings,entities,sharing,revisions,processing,analysis)
    VALUES ('restore-doc','restore-org','restore-actor','Synthetic policy',$1,'text/plain','restore-org/docs/policy.txt',
      now(),now(),now(),'{}','{}','{}','{}','{}','{}','{}')`, [original.length]);
  const initialCounts = await counts(db);
  assert.deepEqual(initialCounts, [1, 1, 1, 1, 2, 1, 0]);
  const oldConstraints = await constraints(db);
  assert.equal(oldConstraints.length, 3);
  assert.ok(oldConstraints.every(row => row.convalidated));
  const backup = await db.dumpDataDir('gzip');
  const backupBytes = Buffer.from(await backup.arrayBuffer());

  for (const round of ['forward', 'restore and reapply']) {
    if (round !== 'forward') {
      await db.close();
      db = await PGlite.create({ loadDataDir: new Blob([backupBytes], { type: 'application/gzip' }) });
      assert.equal((await db.query("SELECT to_regclass('public.assistant_write_intents') AS table_name")).rows[0].table_name, null);
      assert.deepEqual(await counts(db), initialCounts);
    }
    await db.transaction(tx => tx.exec(forward.sql));
    assert.deepEqual(await counts(db), initialCounts);
    assert.deepEqual(await constraints(db), oldConstraints);
    const indexes = (await db.query("SELECT indexname FROM pg_indexes WHERE schemaname='public' AND tablename='assistant_write_intents'")).rows;
    assert.equal(indexes.length, 3);
    assert.equal((await db.query("SELECT relrowsecurity AS enabled FROM pg_class WHERE relname='assistant_write_intents'")).rows[0].enabled, true);
    for (const role of ['anon', 'authenticated']) {
      await db.exec(`SET ROLE ${role}`);
      await assert.rejects(db.query('SELECT * FROM public.assistant_write_intents'), error => error.code === '42501');
      await db.exec('RESET ROLE');
    }
    const relation = (await db.query(`SELECT d."filePath" FROM documents d JOIN users u ON u.id = d."uploadedById"
      WHERE d.id = 'restore-doc' AND d."organizationId" = u."organizationId"`)).rows[0];
    assert.equal(relation.filePath, 'restore-org/docs/policy.txt');
    copyFileSync(sourceFile, restoredFile);
    assert.equal(digest(readFileSync(restoredFile)), digest(original));
    console.log(`${round}: protected rows, relationships, private fixture bytes, indexes and role denials matched`);
  }
  writeFileSync(path.join(output, 'phase-one-restore.json'), JSON.stringify({ checksums: [...migrations, forward]
    .map(migration => ({ name: migration.name, sha256: digest(migration.sql) })), initialCounts, oldConstraints,
  backupBytes: backupBytes.length, backupSha256: digest(backupBytes), objectSha256: digest(original) }, null, 2));
} finally {
  await db.close();
}
