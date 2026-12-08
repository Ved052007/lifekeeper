export type SourcePage = { number: number | null; text: string };
export type Evidence = { page: number | null; excerpt: string; value: string };

const categories = [
  { name: 'Price', labels: /\b(premium|price|rent|salary|base pay|subscription cost|subscription rate|amount due|total due|bill total|monthly charge|annual charge|rate)\b/i, action: 'Check the new amount against your budget or linked bill.' },
  { name: 'Dates', labels: /\b(date|effective|expires|expiry|expiration|renewal|term|warranty period|billing period|notice period|start|end)\b/i, action: 'Review linked dates and reminders against the new document.' },
  { name: 'Benefits', labels: /\b(benefits?|included services?|entitlements?|allowance)\b/i, action: 'Review what you can claim or use under the current terms.' },
  { name: 'Coverage', labels: /\b(coverage|limits?|deductible|excess|insured value|sum insured|liability cap)\b/i, action: 'Check whether the current coverage and out-of-pocket amounts meet your needs.' },
  { name: 'Exclusions', labels: /\b(exclusions?|excluded|exceptions?|not covered)\b/i, action: 'Read the exclusions before relying on the current terms.' },
  { name: 'Fees', labels: /\b(fees?|surcharge|service charge)\b/i, action: 'Check when the fee applies and whether it recurs.' },
  { name: 'Penalties', labels: /\b(penalt(?:y|ies)|late payment|late charge)\b/i, action: 'Check the conditions that trigger the penalty.' },
  { name: 'Cancellation', labels: /\b(cancellation|cancel|termination|terminate|non[- ]?renewal)\b/i, action: 'Review any notice deadline before cancelling or renewing.' },
  { name: 'Addresses', labels: /\b(address|premises|insured location|work location)\b/i, action: 'Verify that the address is correct.' },
  { name: 'Obligations', labels: /\b(obligations?|duties|responsibilit(?:y|ies)|requirements?|must|shall|required to)\b/i, action: 'Read the full clause and check who is responsible.' },
] as const;

type Category = typeof categories[number];
type Field = Evidence & { key: string; label: string; category: Category };
export type Difference = {
  label: string;
  category: Category['name'];
  earlier: Evidence | null;
  current: Evidence | null;
};

function normalized(text: string) {
  return text.normalize('NFKC').replace(/\s+/g, ' ').trim().toLowerCase();
}

function valueKey(text: string) {
  const value = normalized(text);
  // Preserve currency, signs and period. Normalize only unambiguous English currency formatting.
  const money = /^([$€£₹]|usd|eur|gbp|inr)\s*([+-]?)((?:\d{1,3}(?:,\d{3})+|\d+))(?:\.(\d+))?$/.exec(value);
  if (!money) return value;
  return money[1] + money[2] + money[3].replace(/,/g, '').replace(/^0+(?=\d)/, '') + '.' + (money[4] ?? '').replace(/0+$/, '');
}

function categoryFor(label: string) {
  // A cancellation or late-payment fee supplies more context than a generic fee.
  return [categories[7], categories[6], categories[5], categories[4], categories[8],
    categories[3], categories[2], categories[0], categories[1], categories[9]].find(category => category.labels.test(label));
}

function fieldsByKey(pages: SourcePage[]) {
  const fields = new Map<string, Field[]>();
  for (const page of pages) {
    const lines = page.text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    for (let index = 0; index < lines.length; index++) {
      const line = lines[index];
      if (line.length > 1200) continue;
      const match = /^([^:]{1,85}):\s*(.*)$/.exec(line);
      const category = categoryFor(match?.[1] ?? line);
      if (!category) continue;
      const label = match?.[1].trim() ?? category.name;
      const nextLine = lines[index + 1];
      const continuation = match && !match[2] && nextLine && nextLine.length <= 500 && !nextLine.includes(':')
        ? lines[++index]
        : null;
      const value = match ? (match[2] || continuation) : line;
      if (!value) continue;
      const key = match ? 'field:' + normalized(label) : 'clause:' + category.name;
      const field = { key, label, category, value, page: page.number, excerpt: continuation ? line + '\n' + continuation : line };
      const existing = fields.get(key);
      if (existing) existing.push(field);
      else fields.set(key, [field]);
    }
  }
  return fields;
}

function unmatched(fields: Field[], others: Field[]) {
  const counts = new Map<string, number>();
  for (const field of others) {
    const key = valueKey(field.value);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return fields.filter(field => {
    const key = valueKey(field.value);
    const count = counts.get(key) ?? 0;
    if (count) counts.set(key, count - 1);
    return count === 0;
  });
}

function toEvidence(field?: Field): Evidence | null {
  return field ? { page: field.page, excerpt: field.excerpt, value: field.value } : null;
}

export function compareText(earlier: SourcePage[], current: SourcePage[], complete: boolean) {
  const before = fieldsByKey(earlier);
  const after = fieldsByKey(current);
  const differences: Difference[] = [];
  let matched = 0;
  for (const key of new Set([...before.keys(), ...after.keys()])) {
    const previous = before.get(key) ?? [];
    const next = after.get(key) ?? [];
    const removed = unmatched(previous, next);
    const added = unmatched(next, previous);
    matched += previous.length - removed.length;
    const field = (added[0] ?? removed[0]);
    if (!field) continue;
    const { category, label } = field;
    if (key.startsWith('field:') && previous.length === 1 && next.length === 1 && removed.length && added.length) {
      differences.push({ label, category: category.name, earlier: toEvidence(removed[0]), current: toEvidence(added[0]) });
    } else if (complete) {
      for (const item of removed) differences.push({ label, category: category.name, earlier: toEvidence(item), current: null });
      for (const item of added) differences.push({ label, category: category.name, earlier: null, current: toEvidence(item) });
    }
  }
  return {
    differences: differences.slice(0, 80),
    totalDifferences: differences.length,
    matched,
    actions: categories.filter(category => differences.some(difference => difference.category === category.name)).map(category => category.action),
  };
}
