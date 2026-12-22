import { createHash } from 'node:crypto'
import { lookupTokens, sourceBoundary, type SourcePage } from './services/document-chunker'

export interface EvidenceSource {
  id: string
  title: string
  text: string
  revision: string
  pages: SourcePage[]
}

export interface EvidenceSpan {
  id: string
  digest: string
  documentId: string
  title: string
  revision: string
  start: number
  end: number
  page: number | null
  quote: string
}

const stopWords = new Set(`a an and any are as at about amount applicable can could did do does
for from give had has have how i in is it me much my of on or our please record records
said say show tell than that the their there these they this to under was were what
when where which who will with would you your document documents file files policy
policies receipt receipts insurance contract contracts warranty warranties information
compare comparison describe details find related relevant list`.split(/\s+/))

export function evidenceQuery(question: string) {
  const normalized = question.normalize('NFKC').toLowerCase()
  const identifiers = new Set(normalized.match(/\b(?:[a-z]+[a-z0-9]*[-/])*[a-z]+[-/]?\d+[a-z0-9]*(?:[-/][a-z0-9]+)*\b/g) ?? [])
  for (const match of normalized.matchAll(/\b(?:receipt|policy|invoice|reference|account|serial)\s+(?:no\.?\s*|#\s*)?(\d+)\b/g)) {
    identifiers.add(match[1])
  }
  const identifierParts = new Set(lookupTokens([...identifiers].join(' ')))
  const terms = [...new Set(lookupTokens(normalized).filter(word => word.length >= 2 && !stopWords.has(word) &&
    !identifierParts.has(word) && !/^\d+$/.test(word)))].slice(0, 16)
  return { terms, identifiers: [...identifiers].slice(0, 8) }
}

function hasIdentifier(text: string, identifier: string): boolean {
  // Tokenize without breaking internal identifier separators.
  return text.normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}]+(?:[-/][\p{L}\p{N}]+)*/gu)
    ?.some(value => value === identifier) ?? false
}

// For a packet of documents, a reference on one sheet cannot substantiate a
// field on another. Keep original offsets and only narrow when page data exists.
export function identifierPages(source: EvidenceSource, identifiers: string[]) {
  if (!identifiers.length || source.pages.length < 2) return null
  const matches = source.pages.filter(page => {
    const text = source.text.slice(page.start, page.end)
    return identifiers.some(id => hasIdentifier(text, id))
  })
  if (matches.length) return matches
  return identifiers.some(id => hasIdentifier(source.title, id)) ? null : []
}

export function textDigest(text: string): string {
  return createHash('sha256').update(text).digest('hex')
}

export function makeEvidenceSpan(source: EvidenceSource, start: number, end: number): EvidenceSpan {
  const quote = source.text.slice(start, end)
  const page = source.pages.find(range => start >= range.start && end <= range.end)?.page ?? null
  const digest = textDigest(JSON.stringify([source.id, source.revision, start, end, page, quote]))
  return { id: digest, digest, documentId: source.id, title: source.title, revision: source.revision, start, end, page, quote }
}

export function verifyEvidenceSpans(spans: EvidenceSpan[], sources: EvidenceSource[]): EvidenceSpan[] {
  const byId = new Map(sources.map(source => [source.id, source]))
  return spans.flatMap(span => {
    const source = byId.get(span.documentId)
    if (!source || span.revision !== source.revision || !Number.isInteger(span.start) ||
        !Number.isInteger(span.end) || span.start < 0 || span.end > source.text.length || span.end <= span.start) return []
    const current = makeEvidenceSpan(source, span.start, span.end)
    return current.id === span.id && current.digest === span.digest && current.quote === span.quote ? [current] : []
  })
}

const maxQuote = 600

export function rankEvidence(question: string, sources: EvidenceSource[]): EvidenceSpan[] {
  const { terms, identifiers } = evidenceQuery(question)
  if (!terms.length && !identifiers.length) return []
  const ranked: Array<{ source: EvidenceSource; start: number; end: number; score: number }> = []
  for (const source of sources) {
    const titleTokens = new Set(lookupTokens(source.title))
    const identifiersInSource = identifiers.filter(value => hasIdentifier(source.title, value) || hasIdentifier(source.text, value))
    if (identifiers.length && !identifiersInSource.length) continue
    const allowedPages = identifierPages(source, identifiersInSource)
    // A decimal or abbreviation stays with the sentence unless followed by whitespace.
    const passages = source.text.matchAll(/[^\r\n]+?(?:[.!?。！？](?=\s|$)|(?=\r|\n|$))/gu)
    for (const passage of passages) {
      const leading = passage[0].length - passage[0].trimStart().length
      const endOfPassage = passage.index + passage[0].trimEnd().length
      let start = passage.index + leading
      while (start < endOfPassage) {
        const end = sourceBoundary(source.text, Math.min(start + maxQuote, endOfPassage))
        const quote = source.text.slice(start, end)
        const words = new Set(lookupTokens(quote))
        const matches = terms.filter(term => words.has(term))
        const exact = identifiersInSource.some(value => hasIdentifier(quote, value))
        // Title and document identifiers constrain retrieval. The quote itself must answer a topic.
        const onPage = !allowedPages || allowedPages.some(page => start >= page.start && end <= page.end)
        if (onPage && (terms.length ? matches.length > 0 && terms.every(term => words.has(term) || titleTokens.has(term)) : exact)) {
          const points = matches.reduce((sum, term) => sum + (titleTokens.has(term) ? 1 : 3), 0)
          ranked.push({ source, start, end, score: points + (exact ? 2 : 0) })
        }
        if (end === endOfPassage) break
        start = sourceBoundary(source.text, end - 100)
      }
    }
  }
  ranked.sort((a, b) => b.score - a.score || a.source.id.localeCompare(b.source.id) || a.start - b.start)
  const spans: EvidenceSpan[] = []
  const seen = new Set<string>()
  for (const candidate of ranked) {
    const { source, start, end, score } = candidate
    if (score < ranked[0].score / 2) break
    const quoteKey = lookupTokens(source.text.slice(start, end)).join(' ')
    if (!quoteKey || seen.has(quoteKey) || spans.some(span => span.documentId === source.id &&
      span.start < end && start < span.end)) continue
    spans.push(makeEvidenceSpan(source, start, end))
    seen.add(quoteKey)
    if (spans.length === 5) break
  }
  return spans
}

// Quotes stay plain text in the Markdown message, including links or HTML from a source.
const markdownLiteral = (text: string) => text.replace(/[!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~]/g, '\\$&')

export function evidenceAnswer(spans: EvidenceSpan[]) {
  if (!spans.length) return 'I couldn’t find recorded evidence that answers this question in the selected documents.'
  const lead = spans.length === 1 ? 'I found this passage:' :
    'I found these passages. Each reflects its own source and may give different values or conditions.'
  return lead + '\n\n' + spans.map(span => {
    const label = markdownLiteral(span.title.replace(/\s+/g, ' '))
    const location = span.page === null ? label : `${label}, page ${span.page}`
    return `> ${markdownLiteral(span.quote)}\n\n${location}`
  }).join('\n\n')
}
