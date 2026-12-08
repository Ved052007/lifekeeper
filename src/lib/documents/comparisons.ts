import { Buffer } from 'node:buffer';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { downloadFileWithFallback } from '@/lib/storage/path-utils';
import { compareText, type SourcePage } from './compare-text';
import { activeEvidence, policyVersions } from './policy-versions';
import { readRecordedText } from './recorded-text';

export const comparisonId = z.string().min(1).max(200).regex(/^[\w-]+$/);
export const comparisonPair = z.object({ earlierId: comparisonId, currentId: comparisonId })
  .refine(pair => pair.earlierId !== pair.currentId);
type Pair = z.infer<typeof comparisonPair>;

export class ComparisonError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

const card = { id: true, name: true, uploadDate: true, mimeType: true } as const;
const selectSource = { ...card, size: true, filePath: true, extractedText: true, content: true } as const;
type DocumentSource = Prisma.DocumentGetPayload<{ select: typeof selectSource }>;
const maxBytes = 15 * 1024 * 1024;
const maxCharacters = 240_000;
const maxPages = 60;

async function pagesFromPdf(doc: DocumentSource, organizationId: string) {
  const { data } = await downloadFileWithFallback(doc.filePath, organizationId);
  if (!data?.size || data.size > maxBytes) return null;
  const { default: parse } = await import('pdf-parse/lib/pdf-parse.js');
  const pages: SourcePage[] = [];
  let remaining = maxCharacters;
  let clipped = false;
  const result = await parse(new Uint8Array(await data.arrayBuffer()), {
    max: maxPages,
    async pagerender(raw) {
      const page = raw as { pageNumber: number; getTextContent: () => Promise<{
        items: { str: string; transform: number[] }[];
      }> };
      const { items } = await page.getTextContent();
      let lastY: number | undefined;
      const lines: string[] = [];
      for (const item of items) {
        const y = item.transform[5];
        if (lastY === undefined || Math.abs(y - lastY) > 1) lines.push(item.str);
        else lines[lines.length - 1] += item.str;
        lastY = y;
      }
      const text = lines.join('\n');
      if (text.length > remaining) clipped = true;
      // Discard a truncated line so it cannot become apparent evidence of a change.
      const bounded = text.length > remaining ? text.slice(0, remaining).replace(/[^\n]*$/, '') : text;
      remaining = Math.max(0, remaining - text.length);
      pages.push({ number: page.pageNumber, text: bounded });
      return '';
    },
  });
  if (!pages.some(page => page.text.trim())) return null;
  const complete = result.numpages === pages.length && !clipped && pages.every(page => page.text.trim());
  return { pages, complete, source: 'PDF text' as const };
}

async function readSource(doc: DocumentSource, organizationId: string) {
  const pdf = doc.mimeType === 'application/pdf';
  if (pdf && doc.size <= maxBytes) {
    const original = await pagesFromPdf(doc, organizationId).catch(() => null);
    if (original) return original;
  }
  const content = doc.content;
  const stored = content && typeof content === 'object' && !Array.isArray(content) ? content.extractedText : null;
  const text = doc.extractedText?.trim() || (typeof stored === 'string' ? stored.trim() : '');
  if (!text) throw new ComparisonError('Both documents need readable text. Allow extraction to finish or choose a text-based original.', 422);
  const bounded = text.length > maxCharacters ? text.slice(0, maxCharacters).replace(/[^\n]*$/, '') : text;
  return { pages: [{ number: null, text: bounded }], complete: !pdf && text.length <= maxCharacters, source: 'Extracted text' as const };
}

function scoped(organizationId: string) {
  return { organizationId, ...activeEvidence };
}

function pairKey(organizationId: string, pair: Pair) {
  const firstIsEarlier = Buffer.compare(Buffer.from(pair.earlierId), Buffer.from(pair.currentId)) < 0;
  return {
    key: { organizationId, firstId: firstIsEarlier ? pair.earlierId : pair.currentId, secondId: firstIsEarlier ? pair.currentId : pair.earlierId },
    firstIsEarlier,
  };
}

export async function comparisonOptions(organizationId: string, currentId: string, search: string) {
  const current = await prisma.document.findFirst({ where: { ...scoped(organizationId), id: currentId }, select: { ...card, documentType: true } });
  if (!current) throw new ComparisonError('Document not found.', 404);
  const [options, history, source] = await Promise.all([
    prisma.document.findMany({
      where: {
        ...scoped(organizationId), id: { not: currentId },
        ...(search && { name: { contains: search, mode: 'insensitive' as const } }),
      },
      orderBy: [{ uploadDate: 'desc' }, { id: 'desc' }], take: 40, select: card,
    }),
    prisma.documentComparison.findMany({
      where: { organizationId, OR: [{ firstId: currentId }, { secondId: currentId }], first: scoped(organizationId), second: scoped(organizationId) },
      select: { first: { select: card }, second: { select: card }, firstIsEarlier: true, createdAt: true },
      orderBy: [{ createdAt: 'desc' }, { firstId: 'desc' }, { secondId: 'desc' }], take: 20,
    }),
    current.documentType === 'INSURANCE' ? readRecordedText(organizationId, [currentId], 1) : null,
  ]);
  const versions = source && !source.limited && source.documents[0] ? await policyVersions(organizationId, currentId, source.documents[0].text) : [];
  return { current, options, versions, history: history.map(row => ({
    earlier: row.firstIsEarlier ? row.first : row.second,
    current: row.firstIsEarlier ? row.second : row.first,
    savedAt: row.createdAt,
  })) };
}

export async function compareDocuments(organizationId: string, pair: Pair) {
  const documents = await prisma.document.findMany({
    where: { ...scoped(organizationId), id: { in: [pair.earlierId, pair.currentId] } }, select: selectSource,
  });
  const earlier = documents.find(document => document.id === pair.earlierId);
  const current = documents.find(document => document.id === pair.currentId);
  if (!earlier || !current) throw new ComparisonError('Document not found.', 404);
  const { key, firstIsEarlier } = pairKey(organizationId, pair);
  const [oldSource, newSource] = await Promise.all([
    readSource(earlier, organizationId), readSource(current, organizationId),
  ]);
  const saved = await prisma.documentComparison.findUnique({ where: { organizationId_firstId_secondId: key } });
  const complete = Boolean(oldSource.complete && newSource.complete);
  return {
    earlier: { id: earlier.id, name: earlier.name, source: oldSource.source },
    current: { id: current.id, name: current.name, source: newSource.source },
    complete,
    ...compareText(oldSource.pages, newSource.pages, complete),
    saved: saved ? { savedAt: saved.createdAt, sameOrder: saved.firstIsEarlier === firstIsEarlier } : null,
  };
}

export async function saveComparison(organizationId: string, pair: Pair) {
  const { key, firstIsEarlier } = pairKey(organizationId, pair);
  return prisma.$transaction(async tx => {
    const count = await tx.document.count({ where: { ...scoped(organizationId), id: { in: [key.firstId, key.secondId] } } });
    if (count !== 2) throw new ComparisonError('Document not found.', 404);
    await tx.documentComparison.createMany({ data: [{ ...key, firstIsEarlier }], skipDuplicates: true });
    const saved = await tx.documentComparison.findUniqueOrThrow({ where: { organizationId_firstId_secondId: key } });
    if (saved.firstIsEarlier !== firstIsEarlier) throw new ComparisonError('This comparison was saved in the opposite order.', 409);
    return { savedAt: saved.createdAt, sameOrder: true };
  }, { isolationLevel: 'Serializable' });
}
