import assert from 'node:assert/strict';

const day = 86_400_000;
const query = 'Capacity policy';

const tenants = [
  { name: 'small', actor: 'owner', organizationId: 'phase-zero-alpha', userId: 'phase-zero-owner',
    documents: 12, bills: 16, warranties: 8, reminders: 20 },
  { name: 'large', actor: 'foreign', organizationId: 'phase-zero-bravo', userId: 'phase-zero-foreign',
    documents: 720, bills: 480, warranties: 440, reminders: 620 },
];

function rows(count, create) {
  return Array.from({ length: count }, (_, index) => create(index));
}

async function seedCapacity(prisma, tenant, now) {
  const { organizationId, userId } = tenant;
  const id = (kind, index) => `${tenant.name}-capacity-${kind}-${String(index).padStart(4, '0')}`;
  const due = index => new Date(now.getTime() + ((index % 120) - 30) * day);
  await prisma.document.createMany({ data: rows(tenant.documents, index => ({
    id: id('document', index), organizationId, uploadedById: userId, name: `${query} ${index}`,
    size: 2048, mimeType: 'text/plain', filePath: `${organizationId}/capacity/${index}.txt`,
    uploadDate: due(index), lastModified: due(index), tags: [], workflowStatus: 'APPROVED', documentType: 'INSURANCE',
    extractedText: `Premium: USD ${200 + index}\nExpiry date: ${due(index).toISOString().slice(0, 10)}\n${'Synthetic policy terms. '.repeat(80)}`,
    content: {}, sharing: {}, revisions: {}, embeddings: {}, entities: {}, processing: {}, analysis: {},
  })) });
  await prisma.personalBill.createMany({ data: rows(tenant.bills, index => ({
    id: id('bill', index), organizationId, userId, provider: `Capacity provider ${index % 16}`,
    amount: 50 + (index % 21), dueDate: due(index),
  })) });
  await prisma.personalWarranty.createMany({ data: rows(tenant.warranties, index => ({
    id: id('warranty', index), organizationId, userId, product: `Capacity warranty ${index}`,
    expirationDate: due(index), receiptDocumentId: id('document', index % tenant.documents),
  })) });
  await prisma.lifeReminder.createMany({ data: rows(tenant.reminders, index => ({
    id: id('reminder', index), organizationId, userId, title: `Capacity expiry ${index}`,
    dueDate: due(index), documentId: id('document', index % tenant.documents),
    status: index % 5 === 0 ? 'COMPLETED' : 'UPCOMING',
  })) });
}

async function queryPlans(prisma, organizationId, through) {
  const pattern = `%${query}%`;
  const [openActions, textCandidates, insightBills] = await Promise.all([
    prisma.$queryRaw`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) SELECT id, title, "dueDate"
      FROM life_reminders WHERE "organizationId" = ${organizationId} AND status IN ('UPCOMING', 'DUE_SOON', 'OVERDUE')
      AND "dueDate" <= ${through} ORDER BY "dueDate", id LIMIT 121`,
    prisma.$queryRaw`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) SELECT id, name, "extractedText"
      FROM documents WHERE "organizationId" = ${organizationId} AND "deletedAt" IS NULL
      AND "workflowStatus" NOT IN ('ARCHIVED', 'REJECTED')
      AND (name ILIKE ${pattern} OR "extractedText" ILIKE ${pattern}) ORDER BY id LIMIT 101`,
    prisma.$queryRaw`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) SELECT id, provider, amount, "dueDate"
      FROM personal_bills WHERE "organizationId" = ${organizationId} AND "paymentStatus" <> 'CANCELLED'
      ORDER BY "dueDate" DESC, id LIMIT 401`,
  ]);
  return { openActions, textCandidates, insightBills };
}

const rounded = value => Number(value.toFixed(2));
function percentile(values, probability) {
  const ordered = [...values].sort((a, b) => a - b);
  return ordered.length ? rounded(ordered[Math.ceil(ordered.length * probability) - 1]) : null;
}

export async function measureCapacity({ request, database, report }) {
  const now = new Date();
  for (const tenant of tenants) await seedCapacity(database.prisma, tenant, now);
  await database.prisma.$executeRaw`ANALYZE`;
  report.tenants = [];
  for (const tenant of tenants) {
    const { organizationId, actor, name, ...fixture } = tenant;
    const summary = { name, fixture, routes: [], plans: await queryPlans(database.prisma, organizationId, new Date(now.getTime() + 90 * day)) };
    report.tenants.push(summary);
    const endpoints = [
      ['actions', '/api/v1/records/actions', undefined, data => assert.ok(Array.isArray(data.items))],
      ['insights', '/api/v1/records/insights', undefined, data => assert.ok(Array.isArray(data.items))],
      ['search', '/api/v1/search/global?' + new URLSearchParams({ q: query }), undefined, data => {
        assert.ok(data.results.length > 0);
        assert.ok(data.results.every(item => item.id.startsWith(`${name}-capacity-document-`)));
      }],
      ['evidence', '/api/v1/ai/document-chat', { organizationId, messages: [{ role: 'user', content: 'What is the premium?' }] }, data => {
        assert.equal(data.usage.totalTokens, 0);
        assert.ok(data.citations.length > 0);
        assert.ok(data.citations.every(item => item.documentId.startsWith(`${name}-capacity-document-`)));
        assert.equal(data.metadata.candidateLimitReached, name === 'large');
      }],
    ];
    for (const [route, endpoint, body, validate] of endpoints) {
      const measurements = { route, warm: [] };
      summary.routes.push(measurements);
      async function sample() {
        const start = performance.now();
        const response = await request(endpoint, { actor, body, raw: true });
        const payload = await response.text();
        validate(JSON.parse(payload));
        return { elapsedMs: performance.now() - start, bytes: Buffer.byteLength(payload) };
      }
      measurements.first = await sample();
      for (let warmup = 0; warmup < 2; warmup++) await sample();
      for (const concurrency of [1, 4, 8]) {
        const before = await database.count();
        const finished = [];
        const failures = [];
        const samples = 8;
        for (let index = 0; index < samples; index += concurrency) {
          const results = await Promise.allSettled(rows(concurrency, sample));
          for (const result of results) {
            if (result.status === 'fulfilled') finished.push(result.value);
            else failures.push(result.reason.message);
          }
        }
        const times = finished.map(item => item.elapsedMs);
        const bytes = finished.map(item => item.bytes);
        measurements.warm.push({ concurrency, samples, errors: failures.length, failures, p50Ms: percentile(times, 0.5),
          p95Ms: percentile(times, 0.95), p50Bytes: percentile(bytes, 0.5), statements: await database.count() - before });
      }
    }
    console.log(`Capacity measurements finished for ${name} tenant`);
  }
  assert.ok(report.tenants.every(tenant => tenant.routes.every(route => route.warm.every(sample => sample.errors === 0))),
    'A capacity sample failed. See the recorded HTTP results.');
}
