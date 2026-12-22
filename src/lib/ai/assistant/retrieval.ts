import { Prisma } from '@prisma/client'
import { lookupTokens, sourceBoundary } from '../services/document-chunker'
import { evidenceQuery, identifierPages, makeEvidenceSpan, type EvidenceSource, type EvidenceSpan } from '../vault-evidence'
import { policyTerms, samePolicy } from '../../documents/policy-terms'

const filler = new Set(('a an are as at by do for from has have how i in is it me my of on or the this to was ' +
  'what where when which who why with you your about all and any can could did does find give list many ' +
  'much please show tell these those uploaded vault documents document files file compare summarize').split(' '))

export function queryTerms(question: string) {
  return [...new Set(lookupTokens(question).filter(term => !filler.has(term) && term.length <= 80))].slice(0, 16)
}

// Rank before limiting. Split long extractions to keep PostgreSQL vectors below their size limit.
// The overlap preserves ordinary words crossing a window boundary.
export function lexicalQuery(question: string, organizationId: string, folderId?: string | null, limit = 40, documentId?: string) {
  const terms = [...new Set(queryTerms(question).flatMap(wordForms))]
  const { identifiers } = evidenceQuery(question)
  const folder = folderId === undefined ? Prisma.empty : folderId === null
    ? Prisma.sql`AND "folderId" IS NULL` : Prisma.sql`AND "folderId" = ${folderId}`
  const selected = documentId ? Prisma.sql`AND id = ${documentId}` : Prisma.empty
  // Prefix collisions must be removed before LIMIT. The identifier grammar
  // accepts only letters, digits and internal hyphens/slashes. Bind the
  // pattern as a parameter and keep the cheap substring prefilter.
  const match = identifiers.length ? Prisma.sql`AND (${Prisma.join(identifiers.map(id => {
    const pattern = '(^|[^[:alnum:]](?<![[:alnum:]][/-]))' + id + '(?![[:alnum:]]|[/-][[:alnum:]])'
    return Prisma.sql`((strpos(lower(name), ${id}) > 0 AND lower(name) ~ ${pattern})
      OR (strpos(lower("extractedText"), ${id}) > 0 AND lower("extractedText") ~ ${pattern}))`
  }), ' OR ')})` : Prisma.empty
  const tsquery = terms.length ? Prisma.join(terms.map(term => Prisma.sql`plainto_tsquery('english', ${term})`), ' || ') : Prisma.sql`''::tsquery`
  return Prisma.sql`
    WITH scope AS NOT MATERIALIZED (
      SELECT id, name, "extractedText", description, summary, analysis
      FROM documents WHERE "organizationId" = ${organizationId} AND "deletedAt" IS NULL
        AND "workflowStatus" NOT IN ('ARCHIVED', 'REJECTED') ${folder} ${selected} ${match}
    ), candidates AS (
      SELECT id, setweight(to_tsvector('english', left(name || ' ' ||
      coalesce(analysis #>> '{intelligence,vendor,value}',''), 8000)), 'A') ||
    to_tsvector('english', left(coalesce("extractedText",''), 32128)) ||
    setweight(to_tsvector('english', left(coalesce(description,'') || ' ' || coalesce(summary,''), 8000)), 'C') AS body FROM scope
      UNION ALL
      SELECT id, to_tsvector('english', substr("extractedText", pos, 32128)) AS body
      FROM scope CROSS JOIN LATERAL generate_series(32001, length("extractedText"), 32000) pos
      WHERE length("extractedText") > 32128
    )
    SELECT id FROM candidates, (SELECT ${tsquery} AS q) query
    WHERE body @@ q OR ${identifiers.length > 0} GROUP BY id
    ORDER BY max(ts_rank(body,q)) DESC, id LIMIT ${limit}`
}

function identifierMatch(source: EvidenceSource, identifiers: string[]) {
  if (!identifiers.length) return true
  const tokens = (source.title + ' ' + source.text).normalize('NFKC').toLowerCase()
    .match(/[\p{L}\p{N}]+(?:[-/][\p{L}\p{N}]+)*/gu) ?? []
  return tokens.some(value => identifiers.includes(value))
}

// Independent result lists vote once per document, even when many chunks match.
export function rankCandidates(question: string, sources: EvidenceSource[], lexicalIds: string[], denseIds: string[], rerank: boolean) {
  const scores = new Map<string, number>()
  for (const ranked of [lexicalIds, denseIds]) {
    let position = 0
    for (const id of new Set(ranked)) scores.set(id, (scores.get(id) ?? 0) + 1 / (60 + ++position))
  }
  const { identifiers } = evidenceQuery(question)
  const terms = queryTerms(question)
  const eligible = sources.filter(s => scores.has(s.id) && identifierMatch(s, identifiers))
  const historical = /\b(old|earlier|previous|history|historical|compare|comparison|changes?|versions?|as of|versus|vs)\b/i.test(question)
  const currentOnly = !historical && /\b(current|currently|active|today|in force)\b/i.test(question) &&
    !/\b(future|upcoming|next|expired)\b/i.test(question)
  const policies = eligible.map(s => policyTerms(s.text.slice(0, 32000)))
  const today = new Date().toISOString().slice(0, 10)
  return eligible.flatMap((source, index) => {
    const policy = policies[index]
    const date = policy.effective?.value
    // Date labels are inclusive. Don't infer a policy term from an unrelated
    // passport expiry, a malformed date, or conflicting labels in a packet.
    if (currentOnly && policy.number) {
      const expiry = policy.expiry
      if ((date && date > today) ||
          (expiry && !/^passport\b/i.test(expiry.excerpt) && expiry.value < today)) return []
    }
    if (!historical && date && policies.some(other => other.effective && other.effective.value > date &&
      other.effective.value <= today && samePolicy(policy, other))) return []
    const words = rerank ? new Set(lookupTokens(source.title + ' ' + source.text)) : null
    const coverage = words ? terms.filter(term => words.has(term)).length : 0
    return [{ source, coverage, score: scores.get(source.id)! }]
  }).sort((a, b) => b.coverage - a.coverage || b.score - a.score || a.source.id.localeCompare(b.source.id))
    .map(row => row.source)
}

// Generic question words describe how to read a field. They are insufficient evidence on their own.
const contextWords = new Set(('current listed appears shown required allowed number cost time long ' +
  'calculate compute sum both difference between totalled after retained increase give').split(' '))
const alternatives: Record<string, string[]> = {
  protected: ['protection', 'coverage', 'covered'], coverage: ['cover', 'protected'],
  excess: ['deductible'], flooding: ['flood'], yearly: ['annual'], annual: ['yearly'],
  renews: ['renewal'], renewal: ['renews'], expires: ['expiry', 'expiration', 'until'],
  expire: ['expires', 'expiry', 'expiration', 'until'],
  departs: ['depart', 'departure'], depart: ['departs', 'departure'],
}

function wordForms(term: string) {
  const forms = [term]
  if (Object.hasOwn(alternatives, term)) forms.push(...alternatives[term])
  if (term.length > 4 && term.endsWith('ies')) forms.push(term.slice(0, -3) + 'y')
  if (term.length > 3 && term.endsWith('s') && !term.endsWith('ss')) forms.push(term.slice(0, -1))
  return forms
}

export function selectPassage(question: string, source: EvidenceSource): EvidenceSpan | null {
  const terms = queryTerms(question)
  const { identifiers } = evidenceQuery(question)
  if (!source.text.trim() || !identifierMatch(source, identifiers)) return null
  const pages = identifierPages(source, identifiers)
  if (pages) {
    for (const page of pages) {
      const local = selectPassage(question, { ...source, text: source.text.slice(page.start, page.end), pages: [] })
      if (local) return makeEvidenceSpan(source, page.start + local.start, page.start + local.end)
    }
    return null
  }
  const title = new Set(lookupTokens(source.title))
  const identifierParts = new Set(lookupTokens(identifiers.join(' ')))
  const contentTerms = terms.filter(term => !identifierParts.has(term))
  const fields = contentTerms.filter(term => !contextWords.has(term))
  const topics = fields.length ? fields : contentTerms
  const multi = /\b(compare|both|between|and|versus|vs)\b/i.test(question)
  const specific = /^(what|when|where|which|how|who|is|are|does|did|show|find|tell)\b/i.test(question.trim())
  // A title or exact ID identifies a source. It cannot establish an unrelated attribute.
  // Check the actual window so two words on distant pages cannot justify a citation.
  const overview = /\b(?:summari[sz]e|overview)\b/i.test(question)
  const requiresAll = !multi && (specific || identifiers.length > 0 || (!overview && topics.length <= 2))
  // Keep offsets in the original string, even when normalization changes a token's length.
  const variants = topics.map(wordForms)
  const wanted = new Set(variants.flat())
  const offsets = new Map<string, number>()
  for (const token of source.text.matchAll(/[\p{L}\p{M}\p{N}]+/gu)) {
    const word = token[0].normalize('NFKC').toLowerCase()
    if (wanted.has(word) && !offsets.has(word)) {
      offsets.set(word, token.index)
      // First offsets are immutable. Stop only after every variant is accounted for,
      // since a later exact spelling can still take priority over an earlier synonym.
      if (offsets.size === wanted.size) break
    }
  }
  const matches = variants.filter(group => group.some(word => title.has(word) || offsets.has(word)))
  if (requiresAll ? matches.length < topics.length : topics.length >= 3 && matches.length < 2) return null
  const body = matches.find(group => !group.some(word => title.has(word)) && group.some(word => offsets.has(word)))
  const topic = (body ?? matches.flat()).find(word => offsets.has(word))
  let anchor = topic ? offsets.get(topic)! : -1
  if (anchor < 0 && identifiers.length) {
    for (const token of source.text.matchAll(/[\p{L}\p{N}]+(?:[-/][\p{L}\p{N}]+)*/gu)) {
      if (identifiers.includes(token[0].normalize('NFKC').toLowerCase())) {
        anchor = token.index
        break
      }
    }
  }
  if (anchor < 0 && matches.length && matches.length === topics.length) anchor = 0
  if (anchor < 0) return null
  const page = source.pages.find(row => row.start <= anchor && row.end > anchor)
  const end = Math.min(page?.end ?? source.text.length, anchor + 450)
  const start = Math.max(page?.start ?? 0, end - 600)
  const from = sourceBoundary(source.text, start)
  const span = makeEvidenceSpan(source, from, sourceBoundary(source.text, Math.min(from + 600, end)))
  if (requiresAll) {
    const words = new Set(lookupTokens(span.quote))
    if (variants.some(group => !group.some(word => title.has(word) || words.has(word)))) {
      // The first occurrence can be an unrelated heading. Track the last hit
      // per required term without retaining an unbounded list of offsets.
      const required = variants.filter(group => !group.some(word => title.has(word)))
      const last = required.map(() => -1)
      // Each last-hit offset only advances, so their minimum also advances.
      const pages = [...source.pages].sort((a, b) => a.start - b.start)
      let pageIndex = 0
      for (const token of source.text.matchAll(/[\p{L}\p{M}\p{N}]+/gu)) {
        const word = token[0].normalize('NFKC').toLowerCase()
        if (!wanted.has(word)) continue
        required.forEach((group, i) => { if (group.includes(word)) last[i] = token.index })
        const first = Math.min(...last)
        const after = token.index + token[0].length
        if (first < 0 || after - first > 600) continue
        while (pageIndex < pages.length && pages[pageIndex].end <= first) pageIndex++
        const sheet = pages[pageIndex]
        if (pages.length && (!sheet || first < sheet.start || after > sheet.end)) continue
        const right = Math.min(sheet?.end ?? source.text.length, Math.max(first + 450, after))
        const left = sourceBoundary(source.text, Math.max(sheet?.start ?? 0, right - 600))
        const candidate = makeEvidenceSpan(source, left, sourceBoundary(source.text, right))
        const tokens = new Set(lookupTokens(candidate.quote))
        if (required.every(group => group.some(term => tokens.has(term)))) return candidate
      }
      return null
    }
  }
  return span
}
