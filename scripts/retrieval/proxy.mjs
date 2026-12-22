import { createHash } from 'node:crypto';

// Offline experimental control. Deterministic random projection of token counts,
// with the same small alias dictionary as phase-four-evaluate.mjs. No learned weights.
const concepts = [
  ['premium', 'price', 'cost'],
  ['deductible', 'excess'],
  ['lodging', 'housing', 'hotel'],
  ['refunded', 'reimbursed'],
  ['paid', 'payment'],
  ['deadline', 'due'],
  ['waiting', 'delay'],
];
const aliases = new Map(concepts.flatMap((group) => group.map((word) => [word, group[0]])));
const ignore = new Set(
  'what which did does how much with from show find the for and are when was'.split(' '),
);
const columns = new Map();
function encode(text) {
  const vector = new Float64Array(384);
  for (const word of text.toLowerCase().match(/[a-z0-9]{2,}/g) ?? []) {
    if (ignore.has(word)) continue;
    const token = aliases.get(word) ?? word;
    if (!columns.has(token)) {
      const bytes = createHash('sha512').update(token).digest();
      columns.set(
        token,
        vector.map((_, j) => (bytes[j >> 3] & (1 << j % 8) ? 1 : -1)),
      );
    }
    const column = columns.get(token);
    for (let j = 0; j < vector.length; j++) vector[j] += column[j];
  }
  const norm = Math.hypot(...vector) || 1;
  return vector.map((v) => v / norm);
}

export function proxyIndex(sources) {
  const vectors = sources.map(({ id, title, text }) => ({ id, vector: encode(title + ' ' + text) }));
  return (question) => {
    const query = encode(question);
    return vectors
      .map(({ id, vector }) => {
        let score = 0;
        for (let i = 0; i < query.length; i++) score += query[i] * vector[i];
        return { id, score };
      })
      .filter((row) => row.score >= 0.25)
      .sort((a, b) => b.score - a.score)
      .slice(0, 15)
      .map((row) => row.id);
  };
}
