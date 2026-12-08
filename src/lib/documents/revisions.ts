import { randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';

function object(value: unknown): Prisma.JsonObject | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Prisma.JsonObject)
    : null;
}

export class DocumentRevisionError extends Error {
  constructor(message: string, readonly status: 400 | 404) {
    super(message);
    this.name = 'DocumentRevisionError';
  }
}

/** Update the existing version metadata through the tenant-scoped document row. */
export async function updateDocumentRevisions(
  documentId: string,
  organizationId: string,
  action: string | null,
  payload: unknown,
) {
  const body = object(payload);
  const data = object(body?.data) ?? body;
  const revision = object(data?.revision ?? body?.revision);
  if (!data || (action === 'add' && !revision)) {
    throw new DocumentRevisionError('Revision data required', 400);
  }

  return prisma.$transaction(async tx => {
    const where = { id: documentId, organizationId, deletedAt: null };
    const document = await tx.document.findFirst({ where, select: { revisions: true } });
    if (!document) throw new DocumentRevisionError('Document not found', 404);

    const current = object(document.revisions) ?? {};
    const existing = Array.isArray(current.revisions) ? current.revisions : [];
    const revisions = action === 'add' && revision
      ? {
          ...current,
          revisions: [...existing, {
            id: `rev_${randomUUID()}`,
            version: existing.length + 1,
            ...revision,
            createdAt: revision.createdAt || new Date().toISOString(),
          }],
        }
      : { ...current, ...data };

    await tx.document.update({ where, data: { revisions, updatedAt: new Date() } });
    return revisions;
  }, { isolationLevel: 'Serializable' });
}
