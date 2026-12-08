export const expiryDateTerms = 'expir(?:y|ation) date|expires(?: on)?|valid until|policy expir(?:y|ation)(?: date)?|passport expires(?: on)?';

const normalized = (value: string) => value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();

export function recordedField(text: string, labels: string) {
  const expression = new RegExp(`^[\\t ]*(?:${labels})[\\t ]*:[\\t ]*([^\\r\\n]{1,240})$`, 'gim');
  const matches = Array.from(text.matchAll(expression));
  const first = matches[0];
  if (!first || matches.some(match => normalized(match[1]) !== normalized(first[1]))) return null;
  return { value: first[1].trim(), excerpt: first[0].trim() };
}

export function isCalendarDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) return false;
  const parsed = new Date(value);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function recordedDate(text: string, labels: string) {
  const found = recordedField(text, labels);
  return found && isCalendarDate(found.value) ? found : null;
}
