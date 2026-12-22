// Frozen extractSearchTerms and recency ordering from ca41deb, assistant/tools.ts.
const SEARCH_STOP_WORDS = new Set([
  'how',
  'many',
  'are',
  'there',
  'what',
  'which',
  'who',
  'where',
  'when',
  'why',
  'all',
  'any',
  'our',
  'the',
  'and',
  'for',
  'with',
  'from',
  'this',
  'that',
  'these',
  'those',
  'have',
  'has',
  'had',
  'did',
  'does',
  'can',
  'could',
  'would',
  'should',
  'you',
  'your',
  'tell',
  'show',
  'list',
  'find',
  'check',
  'count',
  'give',
  'please',
  'uploaded',
  'upload',
  'vault',
  'documents',
  'document',
  'files',
  'file',
  'records',
  'record',
  'one',
  'ones',
  'much',
  'about',
  'into',
  'currently',
  'non',
  'existent',
]);

const TERM_SYNONYMS = {
  subscriptions: ['subscription', 'recurring', 'membership'],
  subscription: ['recurring', 'membership'],
  warranties: ['warranty'],
  policies: ['policy'],
  invoices: ['invoice'],
  receipts: ['receipt'],
  bills: ['bill'],
  taxes: ['tax'],
  statements: ['statement'],
};

export function extractSearchTerms(rawQuery) {
  const tokens = rawQuery
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 2);
  const terms = new Set();

  for (const token of tokens) {
    if (SEARCH_STOP_WORDS.has(token)) continue;
    terms.add(token);
    if (TERM_SYNONYMS[token]) {
      for (const alt of TERM_SYNONYMS[token]) terms.add(alt);
    } else if (token.length > 4 && token.endsWith('ies')) {
      terms.add(`${token.slice(0, -3)}y`);
    } else if (token.length > 4 && token.endsWith('s') && !token.endsWith('ss')) {
      terms.add(token.slice(0, -1));
    }
  }
  return Array.from(terms).slice(0, 12);
}
export async function recency(db, question) {
  const terms = extractSearchTerms(question);
  const conditions = terms
    .map((_, i) =>
      ['name', '"extractedText"', 'description', 'summary']
        .map((field) => field + ' ILIKE $' + (i + 1))
        .join(' OR '),
    )
    .join(' OR ');
  // Synthetic rows have no tags. Baseline included archived rows and ignored workflowStatus.
  const { rows } = await db.query(
    'SELECT id FROM documents WHERE "organizationId" = \'owner\' AND "deletedAt" IS NULL AND (' +
      (conditions || 'true') +
      ') ORDER BY "updatedAt" DESC LIMIT 5',
    terms.map((term) => '%' + term + '%'),
  );
  return rows.map((row) => row.id);
}
