import { evidenceQuery } from '../vault-evidence'
import { currencyTotals, formatRecordCurrency, formatTotals } from '@/lib/records/spending'
import type { DocumentCitation } from './types'

// Only answer explicit invoice sums. A selected excerpt can omit an amendment,
// so require a complete, current extraction for every named invoice.
export function invoiceSum(question: string, citations: DocumentCitation[], incomplete: boolean): string | null {
  if (!/\b(?:sum|add up|combined total)\b/i.test(question) || !/\binvoices?\b/i.test(question)) return null
  const { identifiers } = evidenceQuery(question)
  // Keep the request grammar narrow so filters, conversions and exclusions cannot be lost.
  const unavailable = 'I could not verify one complete, unambiguous total per invoice. No sum was calculated.'
  if (incomplete || identifiers.length < 2 || identifiers.length > 8) return unavailable
  const request = identifiers.reduce((text, id) => text.replaceAll(id, ' '), question.toLowerCase())
  if (request.replace(/\b(?:sum|add up|combined total|what is|of|the|for|both|invoice|invoices|totals?|and|please)\b|[\s,?.]/g, '')) return unavailable

  const charges = []
  const lines = []
  for (const reference of identifiers) {
    const candidates = citations.filter(citation =>
      citation.snippet && evidenceQuery(citation.snippet).identifiers.includes(reference))
    if (candidates.length !== 1) return unavailable
    const doc = candidates[0]
    if (!doc.completeText || !doc.spanId || !doc.snippet) return unavailable
    const fields = doc.snippet.split(/\r?\n/).map(line => line.trim())
    const headers = fields.filter(line => /^invoice\b/i.test(line))
    if (headers.length !== 1 || headers[0].replace(/^invoice\s*[:#]?\s*/i, '').toLowerCase() !== reference) return unavailable
    const totals = fields.filter(line => /^(?:grand\s+)?total\b|^(?:balance|amount)\s+due\b/i.test(line))
    if (totals.length !== 1) return unavailable
    const match = totals[0].match(/^(?:grand\s+)?total\s*:?\s+([A-Z]{3})\s+(\d{1,10}(?:\.\d{1,3})?)$/i)
    if (!match || !Intl.supportedValuesOf('currency').includes(match[1])) return unavailable
    const currency = match[1]
    const places = new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits
    if ((match[2].split('.')[1]?.length ?? 0) > places) return unavailable
    const amount = Number(match[2])
    charges.push({ currency, amount })
    lines.push(reference.toUpperCase() + ' · ' + formatRecordCurrency(amount, currency) + ' · ' +
      doc.documentName + (doc.pageNumber ? ', page ' + doc.pageNumber : ''))
  }
  return ['Invoice totals by currency', formatTotals(currencyTotals(charges)), ...lines].join('\n')
}
