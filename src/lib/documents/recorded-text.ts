import type { Prisma } from '@prisma/client';
import { load } from 'cheerio';
import { prisma } from '@/lib/db';

function sectionText(text: string) {
  const document = load(text, null, false);
  document('script, style, template').remove();
  document('br').replaceWith('\n');
  document('p, div, li, tr, h1, h2, h3, h4, h5, h6').before('\n').after('\n');
  return document.root().text();
}

export async function readRecordedText(organizationId: string, ids: string[], limit: number, db: Prisma.TransactionClient = prisma) {
  if (!ids.length) return { documents: [], limited: false };
  const rows = await db.$queryRaw<{
    id: string; name: string; text: string; policy: boolean; assetId: string | null; native: boolean;
  }[]>`
    SELECT d.id, d.name, d."documentType" = 'INSURANCE' AS policy, a.id AS "assetId",
      d."filePath" = '/documents/' || d.id AND d."mimeType" = 'text/html' AS native,
      left(CASE WHEN d."filePath" = '/documents/' || d.id AND d."mimeType" = 'text/html' THEN COALESCE(
        (SELECT string_agg(section->>'content', chr(10) ORDER BY ordinal)
          FROM jsonb_array_elements(CASE WHEN jsonb_typeof(d.content->'sections') = 'array'
            THEN d.content->'sections' ELSE '[]'::jsonb END) WITH ORDINALITY AS parts(section, ordinal)),
        d."extractedText") ELSE d."extractedText" END, 32001) AS text
    FROM documents d LEFT JOIN life_assets a ON a.id = d."assetId" AND a."organizationId" = d."organizationId"
    WHERE d."organizationId" = ${organizationId} AND d."deletedAt" IS NULL
      AND d."workflowStatus" NOT IN ('ARCHIVED', 'REJECTED') AND d."extractedText" IS NOT NULL
      AND d.id = ANY(${ids}::text[])
    ORDER BY d."uploadDate" DESC, d.id ASC
    LIMIT ${limit + 1}
  `;
  return {
    limited: rows.length > limit || rows.some(row => row.text.length > 32000),
    documents: rows.slice(0, limit).map(({ native, text, ...row }) => {
      const bounded = text.length > 32000 ? text.slice(0, 32000).replace(/[^\n]*$/, '') : text;
      return { ...row, text: native ? sectionText(bounded) : bounded };
    }),
  };
}
