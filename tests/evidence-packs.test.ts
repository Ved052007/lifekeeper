import { evidenceChange, evidenceChecklist } from '../src/lib/evidence-packs/contracts';
import { applyRedactions, redactionPreview } from '../src/lib/evidence-packs/redaction';

test('masks repeated literal phrases across line breaks and merges overlapping matches', () => {
  const text = 'Fixture 🧪\nSerial [A+12] expires. SERIAL\r\n[A+12] after June.';
  const preview = redactionPreview(text, ['serial [A+12]', '[A+12] expires']);
  expect(preview.text).toBe('Fixture 🧪\n[REDACTED]. [REDACTED] after June.');
  expect(applyRedactions(text, preview.ranges).removed).toEqual(['Serial [A+12] expires', 'SERIAL\r\n[A+12]']);
  expect(preview.token).not.toBe(redactionPreview(`${text} Updated.`, ['serial [A+12]', '[A+12] expires']).token);
});

test('rejects missing phrases, broad passage matches and invalid stored ranges', () => {
  expect(() => redactionPreview('Fixture receipt', ['not displayed'])).toThrow('not found');
  expect(() => redactionPreview('a '.repeat(501), ['a'])).toThrow('Too many passages');
  expect(() => applyRedactions('Receipt', [{ start: 2, end: 1 }])).toThrow('invalid');
  expect(() => applyRedactions('Receipt', [{ start: 1, end: 2 }, { start: 1, end: 3 }])).toThrow('invalid');
});

test('tracks distinct checklist categories and rejects invalid timeline and duplicate export IDs', () => {
  expect(evidenceChecklist('WARRANTY', ['PURCHASE', 'PURCHASE'])).toEqual([
    { purpose: 'PURCHASE', ready: true }, { purpose: 'WARRANTY', ready: false }, { purpose: 'PHOTO', ready: false },
  ]);
  const scope = { collectionId: 'ac70e301-2c8f-43fd-8b27-61e43b61a5cb', revision: 0 };
  expect(evidenceChange.safeParse({ ...scope, operation: 'details', overview: '', notes: '', draft: '', reviewed: false,
    timeline: [{ date: '2026-02-29', description: 'Impossible day' }] }).success).toBe(false);
  expect(evidenceChange.safeParse({ ...scope, operation: 'export', documentIds: ['one', 'one'], includeNarrative: false, originalsReviewed: false }).success).toBe(false);
});
