import { policyTerms, samePolicy } from '../src/lib/documents/policy-terms';
import { detectInsights, type ScanInput } from '../src/lib/insights/detect';

const older = 'Policy number: VX-765432\nInsurer: Example Mutual\nVIN: VX8376C012\nEffective date: 2026-06-01\nPolicy expiry date: 2026-12-15\nBenefit: Roadside assistance';
const newer = older.replace('2026-06-01', '2026-11-01').replace('2026-12-15', '2027-06-01');

test('requires a matching recorded policy number with corroborating issuer or vehicle', () => {
  expect(samePolicy(policyTerms(older), policyTerms(newer))).toBe(true);
  expect(samePolicy(policyTerms(older), policyTerms(newer.replace('Example Mutual', 'Other Mutual')))).toBe(false);
  expect(samePolicy(policyTerms(older), policyTerms(newer.replace('VX8376C012', 'VX8376C013')))).toBe(false);
  expect(policyTerms(older + '\nEffective date: 2026-07-01').effective).toBeNull();
  expect(policyTerms(older).expiry?.value).toBe('2026-12-15');
});

test('does not treat active editions of the same policy as overlapping policies', () => {
  const document = (id: string, text: string) => ({ id, name: id, text, policy: true, assetIds: ['vehicle'] });
  const input: ScanInput = { bills: [], warranties: [], subscriptions: [], reminders: [], events: [],
    documents: [document('older', older), document('newer', newer)] };
  const now = new Date('2026-11-29');
  expect(detectInsights(input, now).some(item => item.kind === 'overlap')).toBe(false);
  input.documents.push(document('distinct', newer.replace('VX-765432', 'VX-765433')));
  const found = detectInsights(input, now).find(item => item.kind === 'overlap');
  expect(found?.evidence.map(item => item.id)).toEqual(['newer', 'distinct']);
});
