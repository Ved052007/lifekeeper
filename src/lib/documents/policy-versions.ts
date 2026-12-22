import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { policyTerms, samePolicy } from './policy-terms';

export const activeEvidence = { deletedAt: null, workflowStatus: { notIn: ['ARCHIVED', 'REJECTED'] } } satisfies Prisma.DocumentWhereInput;

export async function policyVersions(organizationId: string, documentId: string, text: string) {
  const current = policyTerms(text);
  if (!current.number || !current.effective || (!current.issuer && !current.vehicle)) return [];
  const date = current.effective.value;
  type Candidate = { id: string; name: string; text: string };
  type Match = { id: string; name: string; date: string; ambiguous: boolean };
  const nearest: { earlier?: Match; newer?: Match } = {};
  let after = '';
  for (;;) {
    const candidates: Candidate[] = await prisma.$queryRaw<Candidate[]>`
      SELECT id, name, left("extractedText", 32001) AS text
      FROM documents
      WHERE "organizationId" = ${organizationId} AND "deletedAt" IS NULL AND "documentType" = 'INSURANCE'
        AND "workflowStatus" NOT IN ('ARCHIVED', 'REJECTED') AND id <> ${documentId} AND id > ${after}
        AND "extractedText" ILIKE ${'%' + current.number + '%'}
      ORDER BY id LIMIT 32`;
    for (const { id, name, text: other } of candidates) {
      if (other.length > 32000) continue;
      const terms = policyTerms(other);
      if (!terms.effective || terms.effective.value === date || !samePolicy(current, terms)) continue;
      const effective = terms.effective.value;
      const side = effective < date ? 'earlier' : 'newer';
      const best = nearest[side];
      if (!best || (side === 'earlier' ? effective > best.date : effective < best.date)) {
        nearest[side] = { id, name, date: effective, ambiguous: false };
      } else if (effective === best.date) {
        best.ambiguous = true;
      }
    }
    if (candidates.length < 32) break;
    after = candidates[candidates.length - 1].id;
  }
  return [nearest.earlier, nearest.newer].flatMap(row => {
    // A tie can be an amendment or duplicate. Leave that date for manual comparison.
    if (!row || row.ambiguous) return [];
    return [{ id: row.id, name: row.name, date: row.date, earlierId: row.date < date ? row.id : documentId, currentId: row.date < date ? documentId : row.id }];
  });
}

export async function policyVehicle(db: Prisma.TransactionClient, organizationId: string, text: string) {
  const { vehicle } = policyTerms(text);
  if (!vehicle) return null;
  const assets = await db.lifeAsset.findMany({ where: { organizationId, identifier: { equals: vehicle.value, mode: 'insensitive' } },
    select: { id: true, name: true }, orderBy: { id: 'asc' }, take: 2 });
  return assets.length === 1 ? { ...assets[0], excerpt: vehicle.excerpt } : null;
}
