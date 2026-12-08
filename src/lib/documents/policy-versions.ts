import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { policyTerms, samePolicy } from './policy-terms';

export const activeEvidence = { deletedAt: null, workflowStatus: { notIn: ['ARCHIVED', 'REJECTED'] } } satisfies Prisma.DocumentWhereInput;

export async function policyVersions(organizationId: string, documentId: string, text: string) {
  const current = policyTerms(text);
  if (!current.number || !current.effective || (!current.issuer && !current.vehicle)) return [];
  const date = current.effective.value;
  const candidates = await prisma.$queryRaw<{ id: string; name: string; text: string }[]>`
    SELECT id, name, left("extractedText", 32001) AS text FROM (
      SELECT id, name, "extractedText", "uploadDate" FROM documents
      WHERE "organizationId" = ${organizationId} AND "deletedAt" IS NULL AND "documentType" = 'INSURANCE'
        AND "workflowStatus" NOT IN ('ARCHIVED', 'REJECTED') AND id <> ${documentId} AND "extractedText" IS NOT NULL
      ORDER BY "uploadDate" DESC, id LIMIT 100
    ) AS policies WHERE left("extractedText", 32000) ILIKE ${`%${current.number}%`}`;
  const matches = candidates.flatMap(({ id, name, text: other }) => {
    if (other.length > 32000) return [];
    const terms = policyTerms(other);
    if (!terms.effective || terms.effective.value === date || !samePolicy(current, terms)) return [];
    return [{ id, name, date: terms.effective.value }];
  }).sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  const earlier = matches.filter(row => row.date < date).at(-1);
  const newer = matches.find(row => row.date > date);
  return [earlier, newer].flatMap(row => {
    // A tie can be an amendment or duplicate. Leave that date for manual comparison.
    if (!row || matches.filter(match => match.date === row.date).length !== 1) return [];
    return [{ ...row, earlierId: row.date < date ? row.id : documentId, currentId: row.date < date ? documentId : row.id }];
  });
}

export async function policyVehicle(db: Prisma.TransactionClient, organizationId: string, text: string) {
  const { vehicle } = policyTerms(text);
  if (!vehicle) return null;
  const assets = await db.lifeAsset.findMany({ where: { organizationId, identifier: { equals: vehicle.value, mode: 'insensitive' } },
    select: { id: true, name: true }, orderBy: { id: 'asc' }, take: 2 });
  return assets.length === 1 ? { ...assets[0], excerpt: vehicle.excerpt } : null;
}
