/**
 * Locate an excerpt in the same text snapshot that was supplied for extraction.
 * Offsets are UTF-16 indexes into that snapshot.
 */
export function findSourceExcerpt(text: string, quote: string | null | undefined) {
  const words = quote?.trim().split(/\s+/).filter(Boolean);
  if (!words?.length) return null;

  const pattern = words.map(word => word.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&')).join('\\s+');
  const match = new RegExp(pattern, 'iu').exec(text);
  if (!match) return null;

  return { text: match[0], start: match.index, end: match.index + match[0].length };
}
