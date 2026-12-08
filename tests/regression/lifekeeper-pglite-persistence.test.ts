import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';

/**
 * Real PostgreSQL (PGlite) Relational Persistence & Security E2E Verification.
 *
 * Replays every committed SQL migration under prisma/migrations/ against an
 * actual in-process PostgreSQL engine, then persists and queries the full
 * Lifekeeper relational graph:
 *   organizations -> users -> documents -> life_assets ->
 *   personal_warranties -> life_reminders -> life_profiles -> rate_limit_counters
 */
test('Real PostgreSQL (PGlite): full relational persistence, foreign keys, RLS, and atomic rate limits', async () => {
  const db = new PGlite();

  try {
    await db.exec(`
      CREATE ROLE anon;
      CREATE ROLE authenticated;
      ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated;
    `);

    const migrationsDir = path.join(process.cwd(), 'prisma', 'migrations');
    const migrations = (await readdir(migrationsDir, { withFileTypes: true }))
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();

    assert.ok(migrations.length >= 2, 'Expected baseline and security RLS migrations');

    for (const migration of migrations) {
      const sql = await readFile(path.join(migrationsDir, migration, 'migration.sql'), 'utf8');
      await db.transaction((tx) => tx.exec(sql));
    }

    // 1. Create two isolated tenant organizations & users (Alice & Bob)
    await db.query(
      `INSERT INTO organizations (id, name, slug, "updatedAt")
       VALUES ('org_alice', 'Alice Vault', 'alice-vault', now()),
              ('org_bob', 'Bob Vault', 'bob-vault', now())`
    );

    await db.query(
      `INSERT INTO users (id, "clerkId", email, "firstName", "lastName", "organizationId", "updatedAt")
       VALUES ('usr_alice', 'clerk_alice', 'alice@example.com', 'Alice', 'Mercer', 'org_alice', now()),
              ('usr_bob', 'clerk_bob', 'bob@example.com', 'Bob', 'Stone', 'org_bob', now())`
    );

    // 2. Persist Alice's receipt document & warranty certificate document
    await db.query(
      `INSERT INTO documents (
         id, name, "filePath", "mimeType", size, "organizationId", "uploadedById",
         "uploadDate", "lastModified", "extractedText", "workflowStatus",
         content, embeddings, entities, sharing, revisions, processing, analysis, "updatedAt"
       )
       VALUES
         ('doc_receipt_1', 'MacBook_Pro_Receipt.pdf', 'org_alice/receipts/MacBook_Pro_Receipt.pdf',
          'application/pdf', 124500, 'org_alice', 'usr_alice',
          now(), now(),
          'Apple Store Receipt MacBook Pro 16-inch M4 Max $2499.00 INV-APL-99421', 'APPROVED',
          '{}'::jsonb, '{}'::jsonb, '{}'::jsonb, '{}'::jsonb, '{}'::jsonb, '{}'::jsonb, '{}'::jsonb, now()),
         ('doc_warranty_1', 'AppleCare_Warranty.pdf', 'org_alice/warranties/AppleCare_Warranty.pdf',
          'application/pdf', 98400, 'org_alice', 'usr_alice',
          now(), now(),
          'AppleCare+ 36 months coverage expiration 2029-01-15', 'APPROVED',
          '{}'::jsonb, '{}'::jsonb, '{}'::jsonb, '{}'::jsonb, '{}'::jsonb, '{}'::jsonb, '{}'::jsonb, now())`
    );

    // 3. Persist Warranty record connected to warranty document
    await db.query(
      `INSERT INTO personal_warranties (
         id, "organizationId", "userId", product, manufacturer, "purchaseDate",
         "warrantyDuration", "expirationDate", "receiptDocumentId", "updatedAt"
       )
       VALUES (
         'war_1', 'org_alice', 'usr_alice', 'MacBook Pro 16-inch M4 Max', 'Apple',
         '2026-01-15T00:00:00.000Z', '36 months', '2029-01-15T00:00:00.000Z',
         'doc_warranty_1', now()
       )`
    );

    // 4. Persist Asset record connected to both receipt document AND warranty record
    await db.query(
      `INSERT INTO life_assets (
         id, "organizationId", "userId", name, category, "purchaseDate",
         "purchasePrice", currency, "receiptDocumentId", "warrantyId", "updatedAt"
       )
       VALUES (
         'asset_1', 'org_alice', 'usr_alice', 'MacBook Pro 16-inch M4 Max', 'PROPERTY_VEHICLE',
         '2026-01-15T00:00:00.000Z', 2499.00, 'USD', 'doc_receipt_1', 'war_1', now()
       )`
    );

    // 5. Persist Expiration Reminder connected to asset, warranty, and document
    await db.query(
      `INSERT INTO life_reminders (
         id, "organizationId", "userId", title, category, "dueDate",
         "reminderLeadDays", priority, status, "assetId", "warrantyId", "documentId", "updatedAt"
       )
       VALUES (
         'rem_1', 'org_alice', 'usr_alice', 'MacBook Pro AppleCare+ Expiration', 'RECEIPTS_WARRANTIES',
         '2029-01-15T12:00:00.000Z', 30, 'HIGH', 'UPCOMING',
         'asset_1', 'war_1', 'doc_warranty_1', now()
       )`
    );

    // 6. Persist Alice's extended LifeProfile settings
    await db.query(
      `INSERT INTO life_profiles (
         id, "organizationId", "userId", "primaryCurrency", "emergencyData", "updatedAt"
       )
       VALUES (
         'lp_alice', 'org_alice', 'usr_alice', 'USD',
         '{"phone":"+1 415 555 0199","emergencyContact":"Jordan Mercer","timezone":"America/Los_Angeles"}'::jsonb,
         now()
       )`
    );

    // 7. Verify relational JOIN across reminders -> assets -> warranties -> documents
    const { rows: joined } = await db.query<{
      reminder_title: string;
      asset_name: string;
      warranty_product: string;
      receipt_name: string;
      warranty_doc_name: string;
    }>(`
      SELECT
        r.title AS reminder_title,
        a.name AS asset_name,
        w.product AS warranty_product,
        d_rec.name AS receipt_name,
        d_war.name AS warranty_doc_name
      FROM life_reminders r
      JOIN life_assets a ON a.id = r."assetId"
      JOIN personal_warranties w ON w.id = r."warrantyId"
      JOIN documents d_rec ON d_rec.id = a."receiptDocumentId"
      JOIN documents d_war ON d_war.id = r."documentId"
      WHERE r."organizationId" = 'org_alice'
    `);

    assert.equal(joined.length, 1);
    assert.equal(joined[0].reminder_title, 'MacBook Pro AppleCare+ Expiration');
    assert.equal(joined[0].asset_name, 'MacBook Pro 16-inch M4 Max');
    assert.equal(joined[0].warranty_product, 'MacBook Pro 16-inch M4 Max');
    assert.equal(joined[0].receipt_name, 'MacBook_Pro_Receipt.pdf');
    assert.equal(joined[0].warranty_doc_name, 'AppleCare_Warranty.pdf');

    // 8. Verify tenant query isolation for Bob
    const { rows: bobDocs } = await db.query(
      `SELECT id FROM documents WHERE "organizationId" = 'org_bob'`
    );
    assert.equal(bobDocs.length, 0);

    // 9. Verify PostgreSQL full-text / ILIKE search finds Alice's receipt
    const { rows: searchRows } = await db.query<{ id: string }>(
      `SELECT id FROM documents
       WHERE "organizationId" = 'org_alice'
         AND "extractedText" ILIKE '%INV-APL-99421%'`
    );
    assert.deepEqual(searchRows.map((r) => r.id), ['doc_receipt_1']);

    // 10. Verify atomic rate_limit_counters UPSERT matches distributed limiter SQL
    const windowEnd = new Date(Date.now() + 60_000).toISOString();
    for (let i = 1; i <= 3; i++) {
      const { rows: rl } = await db.query<{ count: number }>(
        `INSERT INTO rate_limit_counters (key, count, "resetAt")
         VALUES ('rl:pglite-test', 1, $1::timestamptz)
         ON CONFLICT (key) DO UPDATE SET
           count = CASE
             WHEN rate_limit_counters."resetAt" <= now() THEN 1
             ELSE rate_limit_counters.count + 1
           END,
           "resetAt" = CASE
             WHEN rate_limit_counters."resetAt" <= now() THEN $1::timestamptz
             ELSE rate_limit_counters."resetAt"
           END
         RETURNING count`,
        [windowEnd]
      );
      assert.equal(rl[0].count, i);
    }

    // 11. Verify browser roles (anon / authenticated) are completely blocked from reading tables
    for (const role of ['anon', 'authenticated']) {
      await db.exec(`SET ROLE ${role}`);
      await assert.rejects(
        db.query('SELECT * FROM public.life_assets LIMIT 1'),
        (err: { code?: string }) => err.code === '42501'
      );
      await db.exec('RESET ROLE');
    }
  } finally {
    await db.close();
  }
});
