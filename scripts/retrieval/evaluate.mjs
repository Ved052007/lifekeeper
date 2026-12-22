import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import retrieval from '../../src/lib/ai/assistant/retrieval.ts';
import evidence from '../../src/lib/ai/vault-evidence.ts';
import { documents, development } from './corpus.mjs';
import { proxyIndex } from './proxy.mjs';
import { recency } from './baseline.mjs';

const { lexicalQuery, rankCandidates, selectPassage } = retrieval;
const { verifyEvidenceSpans, textDigest } = evidence;
const holdout = process.argv.includes('--holdout');
const challenge = process.argv.includes('--challenge');
const blind = process.argv.includes('--blind');
assert([holdout, challenge, blind].filter(Boolean).length <= 1, 'Choose one evaluation split');
const cases = blind ? (await import('./blind.mjs')).blind : challenge ? (await import('./challenge.mjs')).challenge
  : holdout ? (await import('./holdout.mjs')).holdout : development;
const k = 5;
const db = new PGlite();
const all = documents.map(([id, title, text, status]) => ({
  id,
  title,
  text,
  revision: textDigest(text),
  status,
  pages: [],
}));
const active = all.filter((source) => !source.status);
const allowed = new Set(active.map((row) => row.id));
const learned = process.argv.includes('--learned');
let model;
const proxy = proxyIndex(active);
const dense = question => learned ? model.rank(question) : proxy(question);
const dcg = (gains) => gains.reduce((sum, value, i) => sum + value / Math.log2(i + 2), 0);
const round = (n) => Number(n.toFixed(4));
const mean = (values) => round(values.reduce((a, b) => a + b, 0) / values.length);
function timing(samples) {
  samples.sort((a, b) => a - b);
  return {
    p50ms: round(samples[Math.ceil(samples.length * 0.5) - 1]),
    p95ms: round(samples[Math.ceil(samples.length * 0.95) - 1]),
  };
}

async function lexical(question) {
  const sql = lexicalQuery(question, 'owner');
  const { rows } = await db.query(sql.text, sql.values);
  return rows.map((row) => row.id);
}

async function fused(question, rerank) {
  const ids = await lexical(question);
  const denseIds = await dense(question);
  const fusedIds = rankCandidates(question, active, ids, denseIds, !learned && rerank && denseIds.length > 0).map(row => row.id);
  return learned && rerank ? model.rank(question, fusedIds.slice(0, 12)) : fusedIds;
}

async function evaluate(name, retrieve) {
  const rows = [];
  await retrieve('Warmup insurance');
  for (const [group, question, ...labels] of cases) {
    const expected = new Set(labels.map(([id]) => id));
    for (const [id, value] of labels)
      assert(
        active.some((row) => row.id === id && row.text.includes(value)),
        question,
      );
    const start = performance.now();
    const candidates = await retrieve(question);
    const ids = candidates.slice(0, k);
    const ms = performance.now() - start;
    assert.equal(new Set(ids).size, ids.length);
    const inactive = candidates.filter((id) => !allowed.has(id));
    if (name !== 'baseline') assert.deepEqual(inactive, [], question);
    const gains = ids.map((id) => Number(expected.has(id)));
    const n = gains.filter(Boolean).length;
    const spans = ids
      .filter((id) => allowed.has(id))
      .map((id) =>
        selectPassage(
          question,
          active.find((row) => row.id === id),
        ),
      )
      .filter(Boolean);
    assert.equal(verifyEvidenceSpans(spans, active).length, spans.length);
    const supports = ([id, value], span) => span.documentId === id && span.quote.includes(value);
    const matched = labels.filter((label) => spans.some((span) => supports(label, span))).length;
    const useful = spans.filter((span) => labels.some((label) => supports(label, span))).length;
    rows.push({
      group,
      question,
      ids,
      expected: expected.size,
      recall: expected.size ? n / expected.size : null,
      precision: n / k,
      rr: n ? 1 / (1 + gains.indexOf(1)) : 0,
      ndcg: expected.size ? dcg(gains) / dcg([...expected].map(() => 1)) : null,
      inactive: inactive.length,
      ms,
      spans: spans.length,
      unsupported: spans.length - useful,
      useful,
      matched,
      required: labels.length,
    });
  }
  const positive = rows.filter((row) => row.expected);
  const negative = rows.filter((row) => !row.expected);
  const sum = (field) => rows.reduce((total, row) => total + row[field], 0);
  if (process.argv.includes('--details')) console.table(rows);
  return {
    recall: mean(positive.map((r) => r.recall)),
    precision: mean(positive.map((r) => r.precision)),
    mrr: mean(positive.map((r) => r.rr)),
    ndcg: mean(positive.map((r) => r.ndcg)),
    complete: positive.filter(row => row.matched === row.required && !row.unsupported).length,
    conflict: rows.filter(row => row.group === 'conflict' && row.matched === row.required).length,
    operands: rows.filter(row => row.group === 'number' && row.matched === row.required).length,
    inactive: sum('inactive'),
    citePrecision: sum('spans') ? round(sum('useful') / sum('spans')) : null,
    unsupportedRate: mean(rows.map(row => Number(row.unsupported > 0))),
    coverage: round(sum('matched') / sum('required')),
    abstain: mean(negative.map((r) => Number(!r.spans))),
    ...timing(rows.map((r) => r.ms)),
  };
}

async function capacity() {
  let size = all.length;
  const results = [];
  for (const target of [100, 500, 2000]) {
    await db.query(
      `INSERT INTO documents (id, name, "extractedText", "organizationId", "workflowStatus")
      SELECT 'filler-' || i, 'Annual statement ' || i, repeat('Standard terms and conditions apply to the listed services. ', 8) || i,
        'owner', 'APPROVED' FROM generate_series($1::int,$2::int) i`,
      [size + 1, target],
    );
    size = target;
    const id = 'filler-' + size;
    const marker = 'freshnessprobe';
    await db.query('UPDATE documents SET "extractedText" = $1 WHERE id = $2', [marker, id]);
    assert.deepEqual(await lexical(marker), [id]);
    await db.query('UPDATE documents SET "workflowStatus" = $1 WHERE id = $2', ['ARCHIVED', id]);
    assert.deepEqual(await lexical(marker), []);
    await db.query('UPDATE documents SET "workflowStatus" = $1, "deletedAt" = now() WHERE id = $2', ['APPROVED', id]);
    assert.deepEqual(await lexical(marker), []);
    await db.query('UPDATE documents SET "deletedAt" = NULL, "extractedText" = $1 WHERE id = $2',
      ['Standard terms and conditions apply to the listed services. '.repeat(8) + size, id]);
    assert.deepEqual(await lexical(marker), []);
    await db.exec('VACUUM ANALYZE documents');
    for (const question of ['collision deductible', 'premium OR-3451']) {
      const times = { baseline: [], lexical: [] };
      for (let i = 0; i <= 10; i++) {
        const methods = Object.keys(times);
        if (i % 2) methods.reverse();
        for (const method of methods) {
          const start = performance.now();
          const ids = method === 'baseline' ? await recency(db, question) : await lexical(question);
          const elapsed = performance.now() - start;
          assert(ids.includes('auto'));
          if (i) times[method].push(elapsed);
        }
      }
      for (const method of Object.keys(times))
        results.push({ size, question, method, ...timing(times[method]) });
      const sql = lexicalQuery(question, 'owner');
      const { rows } = await db.query('EXPLAIN (ANALYZE, BUFFERS) ' + sql.text, sql.values);
      console.log(size, question, rows.map((row) => row['QUERY PLAN']).join('\n'));
    }
  }
  console.table(results);
}

try {
  await db.exec(`CREATE TABLE documents (id text PRIMARY KEY, name text, "organizationId" text, "folderId" text,
    "workflowStatus" text, "deletedAt" timestamp, "extractedText" text, description text, summary text, tags text[],
    analysis jsonb, "updatedAt" serial);
    CREATE INDEX ON documents ("organizationId","workflowStatus");`);
  for (const { id, title, text, status } of all) {
    await db.query(
      `INSERT INTO documents (id, name, "extractedText", "organizationId", "workflowStatus", "deletedAt")
      VALUES ($1,$2,$3,$4,$5,$6)`,
      [
        id,
        title,
        text,
        status === 'foreign' ? 'other' : 'owner',
        status === 'archived' ? 'ARCHIVED' : 'APPROVED',
        status === 'deleted' ? '2025-01-01' : null,
      ],
    );
  }
  if (learned) {
    assert(process.env.RETRIEVAL_MODELS, 'Set RETRIEVAL_MODELS to the isolated local ONNX directory');
    const { learnedIndex } = await import('./local-models.mjs');
    model = await learnedIndex(active, process.env.RETRIEVAL_MODELS);
  }
  const methods = {
    baseline: (q) => recency(db, q),
    [learned ? 'dense' : 'denseProxy']: dense,
    lexical,
    hybrid: (q) => fused(q, false),
    reranked: (q) => fused(q, true),
  };
  const result = { baseline: await evaluate('baseline', methods.baseline) };
  delete methods.baseline;
  await db.exec(
    await readFile(
      new URL(
        '../../prisma/migrations/20261222090000_assistant_lexical_index/migration.sql',
        import.meta.url,
      ),
      'utf8',
    ),
  );
  for (const [name, retrieve] of Object.entries(methods)) result[name] = await evaluate(name, retrieve);
  console.log(blind ? 'Blind' : challenge ? 'Challenge' : holdout ? 'Holdout' : 'Development', cases.length, 'questions');
  console.table(result);
  if (process.argv.includes('--json')) console.log(JSON.stringify(result));
  // Keep the offline lexical fallback reliable even without a dense provider.
  // These are fixture regression limits, not estimates of production quality.
  assert.equal(result.lexical.unsupportedRate, 0, 'Unexpected unsupported lexical citation');
  assert.equal(result.lexical.abstain, 1, 'Lexical fallback answered a negative fixture');
  if (cases === development) {
    assert(result.lexical.recall >= 0.9, 'Development lexical recall@5 dropped below 90%');
    assert(result.lexical.coverage >= 0.85, 'Development literal coverage dropped below 85%');
  }
  if (process.argv.includes('--scale')) await capacity();
} finally {
  model?.close();
  await db.close();
}
