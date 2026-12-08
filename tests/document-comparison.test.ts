import { compareText } from '@/lib/documents/compare-text';

test('compares meaningful fields with their original pages and ignores formatting-only amounts', () => {
  const previous = [
    { number: 1, text: 'Annual premium: $1,250.00\nCoverage limit: $10,000\nEffective date: 2026-01-01' },
    { number: 2, text: 'Cancellation notice: 30 days\nExclusions: Commercial use' },
  ];
  const renewed = [
    { number: 1, text: 'Coverage limit: $10000.00\nAnnual premium: $1,400.00\nEffective date: 2027-01-01' },
    { number: 2, text: 'Cancellation notice: 45 days\nExclusions: Commercial use' },
  ];
  const result = compareText(previous, renewed, true);
  expect(result.matched).toBe(2);
  expect(result.differences.map(row => row.label)).toEqual(['Annual premium', 'Effective date', 'Cancellation notice']);
  expect(result.differences[2]).toMatchObject({
    earlier: { page: 2, excerpt: 'Cancellation notice: 30 days', value: '30 days' },
    current: { page: 2, excerpt: 'Cancellation notice: 45 days', value: '45 days' },
  });
});

test('keeps unmatched repeat labels and partial sources from implying a replacement', () => {
  const previous = [{ number: 3, text: 'Fee: $20\nFee: $40\nExclusions: Commercial use' }];
  const renewed = [{ number: null, text: 'Fee: $40\nFee: $30' }];
  const result = compareText(previous, renewed, true);
  expect(result.differences.map(row => [row.earlier?.value, row.current?.value])).toEqual([
    ['$20', undefined], [undefined, '$30'], ['Commercial use', undefined],
  ]);
  expect(compareText(previous, renewed, false).differences).toEqual([]);
});

test('recognizes supported agreement terms and preserves wrapped evidence', () => {
  const terms = 'Monthly rent: $700\nBenefits: Parking\nLate penalty: $25\nProperty address:\n12 Archive Road\nTenant obligations: Maintain filters';
  const revised = 'Monthly rent: $750\nBenefits: Storage\nLate penalty: $40\nProperty address:\n83 Archive Road\nTenant obligations: Maintain smoke alarms';
  const rows = compareText([{ number: null, text: terms }], [{ number: null, text: revised }], true).differences;
  expect(rows.map(row => row.category)).toEqual(['Price', 'Benefits', 'Penalties', 'Addresses', 'Obligations']);
  expect(rows[3].current).toEqual({ page: null, excerpt: 'Property address:\n83 Archive Road', value: '83 Archive Road' });
});
