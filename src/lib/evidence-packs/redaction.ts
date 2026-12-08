import { createHash } from 'node:crypto';
import { z } from 'zod';

const maxPassages = 500;
const rangeList = z.array(z.object({ start: z.number().int().nonnegative(), end: z.number().int().positive() })).max(maxPassages);
type Range = z.infer<typeof rangeList>[number];
export const textHash = (text: string) => createHash('sha256').update(text).digest('hex');

export function literalPattern(phrase: string) {
  return phrase.trim().split(/\s+/).map(part => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+');
}

export class EvidenceError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

export function applyRedactions(text: string, saved: unknown) {
  const ranges = rangeList.safeParse(saved);
  if (!ranges.success) throw new EvidenceError('The saved redaction is invalid. Review this copy again.', 409);
  const output: string[] = [];
  const removed: string[] = [];
  let cursor = 0;
  for (const { start, end } of ranges.data) {
    if (start < cursor || end <= start || end > text.length) {
      throw new EvidenceError('The saved redaction is invalid. Review this copy again.', 409);
    }
    output.push(text.slice(cursor, start), '[REDACTED]');
    removed.push(text.slice(start, end));
    cursor = end;
  }
  output.push(text.slice(cursor));
  return { text: output.join(''), removed };
}

export function redactionPreview(text: string, terms: string[]) {
  const ranges: Range[] = [];
  for (const term of new Set(terms)) {
    let found = false;
    for (const match of text.matchAll(new RegExp(literalPattern(term), 'giu'))) {
      found = true;
      if (ranges.length >= maxPassages) throw new EvidenceError('Too many passages match. Use more specific redaction phrases.', 422);
      ranges.push({ start: match.index, end: match.index + match[0].length });
    }
    if (!found) throw new EvidenceError('At least one redaction phrase was not found in the recorded text.', 422);
  }
  const merged: Range[] = [];
  for (const range of ranges.sort((a, b) => a.start - b.start || b.end - a.end)) {
    const last = merged.at(-1);
    if (last && last.end > range.start) last.end = Math.max(last.end, range.end);
    else merged.push(range);
  }
  const sourceHash = textHash(text);
  return { sourceHash, ranges: merged, text: applyRedactions(text, merged).text,
    token: textHash(JSON.stringify({ sourceHash, ranges: merged })) };
}
