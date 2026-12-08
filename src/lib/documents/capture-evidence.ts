import type { ExtractedIntelligence } from '@/lib/ai/intelligence/types';
import type { FileProcessingResult } from '@/lib/file-processing';

export const captureParserVersion = 'vault-extraction-1';

export function captureEvidence(text: string, parsed: FileProcessingResult, intelligence: ExtractedIntelligence) {
  const pages = text ? parsed.metadata?.recordedPages ?? [] : [];
  const fields: Record<string, { start: number; end: number; page: number | null }> = {};
  const observations: Record<string, { value: unknown; confidence: number; status: 'absent' | 'quoted' | 'unverified' }> = {};
  for (const [key, field] of Object.entries(intelligence)) {
    if (!field || typeof field !== 'object' || !('value' in field) || !('confidence' in field)) continue;
    const { value, confidence } = field;
    const observation = {
      value, confidence: typeof confidence === 'number' ? confidence : 0,
      status: value === null || (Array.isArray(value) && !value.length) ? 'absent' as const : 'unverified' as const,
    };
    observations[key] = observation;
    const quote = 'sourceText' in field && typeof field.sourceText === 'string' ? field.sourceText : '';
    if (!quote || observation.status === 'absent') continue;
    const start = text.indexOf(quote);
    // A repeated quotation doesn't identify which reading supplied this field.
    if (start < 0 || text.indexOf(quote, start + 1) !== -1) continue;
    const end = start + quote.length;
    const page = pages.find(span => start >= span.start && end <= span.end)?.page ?? null;
    fields[key] = { start, end, page };
    observations[key].status = 'quoted';
  }
  const readable = text.length > 0;
  const visionOnly = !readable && intelligence.extractionStatus === 'SUCCESS';
  const provider = intelligence.modelUsed === 'google-gemini-failed' || intelligence.modelUsed === 'ocr-unavailable' ? 'unavailable'
    : intelligence.modelUsed === 'heuristic-fallback' ? 'fallback'
      : intelligence.modelUsed === 'google-gemini-intelligence' ? 'used' : 'local';
  return {
    parserVersion: captureParserVersion, method: parsed.metadata?.method ?? 'unknown',
    textStatus: readable ? 'readable' : visionOnly ? 'vision-only' : 'unreadable',
    ocrStatus: parsed.metadata?.ocrStatus ?? null, provider,
    model: intelligence.modelUsed, pages, fields, observations,
  };
}
