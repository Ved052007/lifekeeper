import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fixtureIds } from './phase-zero-local.mjs';

export async function localDatabase({ project, require }) {
  const { PGlite } = require('@electric-sql/pglite');
  const { pg_stat_statements } = require('@electric-sql/pglite/contrib/pg_stat_statements');
  const socketModule = process.env.PHASE0_PGLITE_SOCKET;
  assert.ok(socketModule && path.isAbsolute(socketModule), 'Set PHASE0_PGLITE_SOCKET to the pinned socket module entry');
  const { PGLiteSocketServer } = require(socketModule);
  const { PrismaClient } = require('@prisma/client');
  const db = await PGlite.create({ extensions: { pg_stat_statements } });
  const socket = new PGLiteSocketServer({ db, host: '127.0.0.1', port: 0, maxConnections: 20 });
  let prisma;
  async function close() {
    await Promise.race([prisma?.$disconnect(), delay(3000, null, { ref: false })]);
    await Promise.race([socket.stop(), delay(3000, null, { ref: false })]);
    await Promise.race([db.close(), delay(3000, null, { ref: false })]);
  }

  try {
    await db.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE EXTENSION pg_stat_statements;');
    const migrations = path.join(project, 'prisma', 'migrations');
    const directories = readdirSync(migrations, { withFileTypes: true }).filter(entry => entry.isDirectory());
    for (const name of directories.map(entry => entry.name).sort()) {
      const sql = readFileSync(path.join(migrations, name, 'migration.sql'), 'utf8');
      await db.transaction(tx => tx.exec(sql));
    }
    await socket.start();
    const address = socket.getServerConn();
    assert.match(address, /^127\.0\.0\.1:\d+$/);
    const url = `postgresql://postgres:fixture@${address}/postgres?sslmode=disable&connection_limit=1&connect_timeout=4&pgbouncer=true`;
    prisma = new PrismaClient({ datasources: { db: { url } } });
    const count = async () => Number((await db.query(`SELECT coalesce(sum(calls),0) AS count
      FROM pg_stat_statements WHERE query NOT ILIKE '%pg_stat_statements%'`)).rows[0].count);
    const version = (await db.query('SHOW server_version')).rows[0].server_version;
    return { url, prisma, count, close, migrations: directories.length, version };
  } catch (error) {
    await close();
    throw error;
  }
}

export async function seedDatabase(prisma) {
  const first = 'phase-zero-alpha';
  const second = 'phase-zero-bravo';
  for (const id of [first, second]) {
    await prisma.organization.create({ data: { id, slug: id, name: `Synthetic ${id}` } });
  }
  for (const [role, access] of Object.entries({ owner: 'OWNER', editor: 'MEMBER', viewer: 'VIEWER', foreign: 'OWNER', platform: 'VIEWER' })) {
    await prisma.user.create({ data: { id: `phase-zero-${role}`, clerkId: fixtureIds[role], role: access,
      organizationId: role === 'foreign' || role === 'platform' ? second : first,
      firstName: 'Synthetic', lastName: role, email: `${role}@example.test` } });
  }
  const owner = { organizationId: first, userId: 'phase-zero-owner' };
  await prisma.personalSubscription.create({ data: { ...owner, name: 'Fixture zero price', provider: 'Fixture', price: 0 } });
  await prisma.personalBill.create({ data: { ...owner, provider: 'Fixture foreign currency', amount: 17.5, currency: 'EUR', dueDate: new Date('2034-06-30') } });
  await prisma.document.create({ data: { id: 'phase-zero-legacy', organizationId: first, uploadedById: owner.userId,
    name: 'Legacy policy', size: 9, mimeType: 'text/plain', filePath: 'phase-zero-alpha/docs/legacy.txt',
    uploadDate: new Date('2000-01-01'), lastModified: new Date('2000-01-01'), deletedAt: new Date('2001-01-01'), workflowStatus: 'ARCHIVED',
    content: {}, sharing: {}, revisions: {}, embeddings: {}, entities: {}, processing: {}, analysis: {} } });
}
