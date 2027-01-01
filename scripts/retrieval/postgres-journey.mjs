import { randomBytes } from "node:crypto";
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { PrismaClient } from "@prisma/client";
import {
  fixtureEnvironment,
  localPort,
} from "../evolution/local-fixtures.mjs";
import { seedDatabase } from "../evolution/fixture-database.mjs";

// Optional test-only dependencies. Never accept a database connection string here.
const tools = path.resolve(".cache/ck3tools");
const pg = createRequire(path.join(tools, "package.json"))("pg");
const env = fixtureEnvironment({ NODE_ENV: "test" });
for (const key of Object.keys(process.env))
  if (!(key in env)) delete process.env[key];
Object.assign(process.env, env);
const base = mkdtempSync(path.resolve(".cache/ck3tools/db-"));
const data = path.join(base, "cluster");
const pw = path.join(base, "secret");
const port = await localPort();
const password = randomBytes(20).toString("hex");
writeFileSync(pw, password, { mode: 0o600 });
const run = (bin, args) =>
  execFileSync(
    path.resolve(
      ".cache/ck3tools/node_modules/@embedded-postgres/windows-x64/native/bin/" +
        bin +
        ".exe",
    ),
    args,
    { windowsHide: true, env, stdio: "inherit" },
  );
run("initdb", [
  "-D",
  data,
  "-A",
  "scram-sha-256",
  "--pwfile=" + pw,
  "-U",
  "postgres",
  "--locale=C",
  "-E",
  "UTF8",
]);
const config = {
  host: "127.0.0.1",
  port,
  user: "postgres",
  database: "postgres",
  password,
};
run("pg_ctl", [
  "-D",
  data,
  "-l",
  path.join(base, "server.log"),
  "-o",
  "-h 127.0.0.1 -p " + port,
  "-w",
  "start",
]);
const admin = new pg.Client(config),
  alter = new pg.Client(config);
const url =
  "postgresql://postgres:" +
  password +
  "@127.0.0.1:" +
  port +
  "/postgres?connection_limit=10";
process.env.DATABASE_URL = process.env.DIRECT_URL = url;
const db = new PrismaClient({ datasources: { db: { url } } });
globalThis.prisma = db;
try {
  await Promise.all([admin.connect(), alter.connect()]);
  await admin.query("CREATE ROLE anon; CREATE ROLE authenticated;");
  const migrations = readdirSync("prisma/migrations", { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .sort();
  const index = migrations.pop();
  assert.equal(index, "20261222090000_assistant_lexical_index");
  const migrate = (name) =>
    admin.query(
      readFileSync("prisma/migrations/" + name + "/migration.sql", "utf8"),
    );
  for (const name of migrations) await migrate(name);
  await seedDatabase(db);
  const owner = {
    userId: "phase-zero-owner",
    organizationId: "phase-zero-alpha",
    role: "OWNER",
  };
  const sample = await db.document.findUniqueOrThrow({
    where: { id: "phase-zero-legacy" },
  });
  const common = {
    ...sample,
    workflowStatus: "APPROVED",
    deletedAt: null,
    processing: { currentStatus: "COMPLETED" },
  };
  for (let i = 0; i < 10; i++)
    await db.document.createMany({
      data: Array.from({ length: 100 }, (_, n) => {
        const id = "doc-" + (i * 100 + n);
        return {
          ...common,
          id,
          filePath: "fixture/" + id,
          name: "Agreement " + id,
          extractedText:
            "Common item. ".repeat(n === 0 ? 9000 : 40) +
            (n === 0 ? "Sapphire indemnity USD 416." : ""),
        };
      }),
    });
  const start = performance.now();
  await admin.query("BEGIN");
  await migrate(index);
  console.log("Index creation ms", performance.now() - start);
  console.log(
    (
      await admin.query(
        "SELECT mode FROM pg_locks WHERE pid=pg_backend_pid() AND relation='documents'::regclass",
      )
    ).rows,
  );
  await alter.query("SET lock_timeout='200ms'");
  await assert.rejects(
    alter.query("UPDATE documents SET name='test' WHERE id='doc-1'"),
    { code: "55P03" },
  );
  await admin.query("COMMIT");
  await alter.query("UPDATE documents SET name='test' WHERE id='doc-1'");
  await alter.query("RESET lock_timeout");
  const { searchVault } = await import("../../src/lib/ai/assistant/search.ts");
  const begin = performance.now();
  const r = await searchVault(
    "Sapphire indemnity",
    owner.organizationId,
    undefined,
    8,
  );
  assert(
    r.citations.some((c) => c.start > 100000 && c.snippet.includes("416")),
  );
  console.log(
    "Search across 1000 including ten long tails ms",
    performance.now() - begin,
  );
  const { processDueReminders } = await import(
    "../../src/lib/reminders/scheduler.ts"
  );
  const { prepareAssistantWrite, confirmAssistantWrite } = await import(
    "../../src/lib/ai/assistant/write-intents.ts"
  );
  const propose = () =>
    prepareAssistantWrite(owner, "create_reminder", {
      title: "Annual fee",
      documentId: "doc-1",
      dueDate: "2033-01-02T09:00:00.000Z",
      deadlineKind: "due_date",
      category: "PERSONAL",
      priority: "MEDIUM",
    });
  const confirm = (intent) =>
    confirmAssistantWrite(owner, intent.id, intent.toolName, intent.payload);
  const old = await propose();
  await db.document.update({
    where: { id: "doc-1" },
    data: { name: "changed" },
  });
  await assert.rejects(confirm(old), { status: 409 });
  const intent = await propose();
  const attempts = await Promise.allSettled(
    Array.from({ length: 5 }, () => confirm(intent)),
  );
  assert(attempts.some((r) => r.status === "fulfilled"));
  console.log(
    "Concurrent confirmations",
    attempts.map((r) =>
      r.status === "fulfilled" ? "ok" : (r.reason.code ?? r.reason.status),
    ),
  );
  assert.equal(await db.lifeReminder.count(), 1);
  const workers = await Promise.all(
    Array.from({ length: 6 }, () =>
      processDueReminders({ now: new Date("2033-01-03") }),
    ),
  );
  console.log(
    "Worker deliveries",
    workers.map((w) => w.notificationsCreated),
  );
  assert(workers.every((w) => w.success));
  assert.equal(await db.notification.count(), 1);
  console.log("Concurrent worker and stale edit checks passed");
  const { approveDocumentIntelligence } = await import(
    "../../src/lib/ai/intelligence/approval-service.ts"
  );
  const approve = () => approveDocumentIntelligence("doc-2", owner.organizationId, owner.userId, {
    dueDate: "2033-01-02", renewalDate: "2033-01-02", expirationDate: "2034-02-01",
    createReminder: true, createAsset: false,
  });
  const approvals = await Promise.allSettled(Array.from({ length: 5 }, approve));
  console.log("Concurrent approvals", approvals.map(result =>
    result.status === "fulfilled" ? result.value.createdReminders.length : result.reason.code ?? result.reason.name,
  ));
  assert(approvals.every(result => result.status === "fulfilled"));
  assert.equal(approvals.filter(result => result.value.createdReminders.length === 3).length, 1);
  assert.equal(approvals.filter(result => result.value.alreadyApproved).length, 4);
  assert.equal(await db.lifeReminder.count({ where: { documentId: "doc-2" } }), 3);
} finally {
  await Promise.allSettled([admin.end(), alter.end(), db.$disconnect()]);
  run("pg_ctl", ["-D", data, "-m", "fast", "-w", "stop"]);
}
