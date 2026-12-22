// Accept a single, unambiguous calendar day. A timestamp must include its UTC offset.
export function reminderDate(message: string, timeZone?: string | null, now = new Date()): string | null {
  const matches = [...message.matchAll(/\b(?:\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2})?(?:Z|[+-]\d{2}:\d{2}))?|today|tomorrow|in \d{1,3} days?)\b/gi)];
  if (matches.length !== 1) return null;
  const value = matches[0][0];
  const rest = message.replace(value, '');
  if (/\b(?:at \d+|\d+:\d+|\d+\s*(?:am|pm)|morning|noon|evening|tonight|midnight|next|every|yesterday|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b|\d+[/.-]\d+/i.test(rest)) return null;

  if (/^\d/.test(value)) {
    const day = value.slice(0, 10);
    const parsed = new Date(day);
    if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== day) return null;
    if (value.length === 10) return parsed.toISOString();
    if (!/T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/i.test(value)) return null;
    const instant = new Date(value);
    return Number.isNaN(instant.getTime()) ? null : instant.toISOString();
  }

  if (!timeZone) return null;
  try {
    const localDay = new Intl.DateTimeFormat('en-CA', {
      timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
    }).formatToParts(now);
    const part = (type: string) => Number(localDay.find(p => p.type === type)?.value);
    const offset = /^tomorrow$/i.test(value) ? 1 : Number(value.match(/\d+/)?.[0] ?? 0);
    return new Date(Date.UTC(part('year'), part('month') - 1, part('day') + offset)).toISOString();
  } catch {
    return null;
  }
}
