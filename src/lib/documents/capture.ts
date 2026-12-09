import { createHash } from 'node:crypto';
import { nanoid } from 'nanoid';
import type { DocumentType, Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { supabaseAdmin } from '@/lib/supabase';
import { removeWorkspaceLocalUpload, writeLocalCapture } from '@/lib/local-storage';
import { validStorageOrganization, workspaceObjectKey } from '@/lib/storage/object-key';
import { dispatchCapture, enqueueCapture, scheduleCaptureDispatch, type CaptureMode } from './capture-jobs';
import { processingSnapshot, processingTransaction, processingTransition } from './processing-state';

const storingLease = 30 * 60_000;
const cleanAgainAfter = 60 * 60_000;
const privateBucketCacheTtl = 60_000;
let verifiedPrivateBucketUntil = 0;
export const captureHash = (bytes: Buffer | string) => createHash('sha256').update(bytes).digest('hex');
export function inboxDocumentId(organizationId: string, bytes: Buffer) {
  return `inbox_${createHash('sha256').update(organizationId).update('\0').update(bytes).digest('hex')}`;
}

export class CaptureError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

type CaptureInput = {
  organizationId: string; uploadedById: string; mode: CaptureMode; bytes: Buffer;
  name: string; mimeType: string; folderId: string | null; tags: string[]; documentType: DocumentType;
};

export async function captureDocument(input: CaptureInput) {
  const { organizationId, uploadedById, mode, bytes, name, mimeType, folderId, tags, documentType } = input;
  const id = mode === 'inbox' ? inboxDocumentId(organizationId, bytes) : nanoid();
  const existing = () => prisma.document.findFirst({ where: { id, organizationId } });
  async function existingInbox() {
    if (mode !== 'inbox') return null;
    const doc = await existing();
    if (doc?.deletedAt || doc?.workflowStatus === 'ARCHIVED') {
      throw new CaptureError('This file is already in the archive. Restore it to reuse it.', 409);
    }
    if (!doc) return null;
    const state = processingSnapshot(doc.processing);
    if (state.currentStatus === 'QUEUED' && state.runId) {
      await prisma.$transaction(async tx => enqueueCapture(tx, {
        id: state.runId!, organizationId, targetId: id, mode,
      }));
      await scheduleCaptureDispatch(state.runId, organizationId);
    }
    return { document: doc, duplicate: true };
  }
  const duplicate = await existingInbox();
  if (duplicate) return duplicate;

  if (!validStorageOrganization(organizationId)) throw new CaptureError('Invalid workspace', 400);
  if (supabaseAdmin) {
    const cacheValid = process.env.NODE_ENV !== 'test' && Date.now() < verifiedPrivateBucketUntil;
    if (!cacheValid) {
      const bucket = await supabaseAdmin.storage.getBucket('documents');
      if (bucket.error || bucket.data?.public !== false) {
        verifiedPrivateBucketUntil = 0;
        throw new CaptureError('Documents require a private storage bucket', 503);
      }
      if (process.env.NODE_ENV !== 'test') {
        verifiedPrivateBucketUntil = Date.now() + privateBucketCacheTtl;
      }
    }
  } else if (process.env.NODE_ENV === 'production') {
    throw new CaptureError('Private document storage is not configured', 503);
  }

  const processing = processingTransition({}, 'QUEUED', null, { capture: true, currentStep: 'Waiting for extraction' });
  const runId = processing.runId!;
  const key = `${organizationId}/docs/capture_${runId}.bin`;
  await prisma.documentCapture.create({ data: {
    id: runId, organizationId, targetId: id, mode, objectKey: key, backend: supabaseAdmin ? 'supabase' : 'local',
    sourceHash: captureHash(bytes), state: 'STORING', dueAt: new Date(Date.now() + storingLease),
  } });

  try {
    if (supabaseAdmin) {
      const { error } = await supabaseAdmin.storage.from('documents').upload(key, bytes, { contentType: mimeType, upsert: false });
      if (error) throw new CaptureError('Failed to upload the private original', 503);
    } else {
      await writeLocalCapture(key, organizationId, bytes);
    }

    const document = await processingTransaction(prisma, async (tx: Prisma.TransactionClient) => {
      const actor = await tx.user.findFirst({
        where: { id: uploadedById, organizationId, deletedAt: null, organization: { deletedAt: null }, role: { not: 'VIEWER' } },
        select: { id: true },
      });
      if (!actor) throw new CaptureError('Upload permission no longer available', 403);
      const folder = folderId && await tx.folder.findFirst({ where: { id: folderId, organizationId }, select: { id: true } });
      const doc = await tx.document.create({ data: {
        id, organizationId, uploadedById, folderId: folder ? folder.id : null,
        name, mimeType, size: bytes.length, filePath: key, tags, documentType,
        uploadDate: new Date(), lastModified: new Date(), processing: processing as Prisma.InputJsonValue,
        content: {}, embeddings: {}, entities: {}, sharing: {}, revisions: {}, analysis: {},
      } });
      try {
        await tx.documentCapture.update({ where: { id: runId, state: 'STORING' }, data: {
          documentId: doc.id, state: 'QUEUED', dueAt: new Date(),
        } });
      } catch (err) {
        if ((err as { code?: string } | null)?.code === 'P2025') {
          throw new CaptureError('Upload expired. Retry with the same file.', 503);
        }
        throw err;
      }
      return doc;
    });
    await scheduleCaptureDispatch(runId, organizationId);
    return { document, duplicate: false };
  } catch (error) {
    // A lost commit acknowledgement must not delete the object of a committed document.
    await prisma.documentCapture.updateMany({
      where: { id: runId, organizationId, state: 'STORING' }, data: { dueAt: new Date() },
    }).catch(() => undefined);
    const saved = await existingInbox();
    if (saved) return saved;
    const committed = await existing().catch(() => null);
    if (committed?.filePath === key) return { document: committed, duplicate: false };
    if (error instanceof CaptureError) throw error;
    throw new CaptureError('Could not confirm the upload. Retry with the same file.', 503);
  }
}

export async function requestVaultCapture(targetId: string, organizationId: string) {
  const id = await processingTransaction(prisma, async (tx: Prisma.TransactionClient) => {
    const where = { id: targetId, organizationId, deletedAt: null, organization: { deletedAt: null } };
    const doc = await tx.document.findFirst({ where });
    if (!doc) throw new CaptureError('Document not found', 404);
    if (doc.workflowStatus !== 'DRAFT' && doc.workflowStatus !== 'REVIEW') {
      throw new CaptureError('Only drafts awaiting review can be reprocessed', 409);
    }
    const processing = processingSnapshot(doc.processing);
    if (processing.capture !== true) throw new CaptureError('No managed capture exists for this document', 409);
    if (['QUEUED', 'PROCESSING', 'VECTORIZING'].includes(processing.currentStatus)) {
      const current = processing.runId && await tx.documentCapture.findFirst({
        where: { id: processing.runId, organizationId, documentId: targetId },
        select: { id: true },
      });
      if (!current) throw new CaptureError('Another processing task is already running', 409);
      return current.id;
    }
    const source = await tx.documentCapture.findFirst({
      where: { organizationId, documentId: targetId, sourceHash: { not: null } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], select: { sourceHash: true },
    });
    const queued = processingTransition(processing, 'QUEUED', null, { currentStep: 'Waiting for extraction' });
    await tx.document.update({ where, data: { processing: queued as Prisma.InputJsonValue, embeddings: {} } });
    await enqueueCapture(tx, { id: queued.runId!, targetId, organizationId, mode: 'vault', sourceHash: source?.sourceHash });
    return queued.runId!;
  });
  await scheduleCaptureDispatch(id, organizationId);
  return id;
}

export async function reconcileCaptures() {
  const now = new Date();
  // Separate limits keep failed storage operations from starving extraction dispatch.
  const [jobs, objects] = await Promise.all([
    prisma.documentCapture.findMany({
      where: { state: { in: ['QUEUED', 'DELIVERED', 'RUNNING'] }, dueAt: { lte: now } },
      orderBy: [{ dueAt: 'asc' }, { id: 'asc' }], take: 25, select: { id: true, organizationId: true },
    }),
    prisma.documentCapture.findMany({
      where: { state: { in: ['STORING', 'CLEANING'] }, dueAt: { lte: now } },
      orderBy: [{ dueAt: 'asc' }, { id: 'asc' }], take: 25,
    }),
  ]);
  for (const job of jobs) {
    await dispatchCapture(job.id, job.organizationId).catch(() => console.warn('Capture dispatch deferred'));
  }
  for (const object of objects) {
    const { id, organizationId, objectKey, backend } = object;
    const claim = await prisma.documentCapture.updateMany({
      where: { id, state: object.state, dueAt: { lte: now }, documentId: null },
      data: { state: 'CLEANING', dueAt: new Date(Date.now() + storingLease), sourceHash: null },
    });
    if (!claim.count || objectKey !== `${organizationId}/docs/capture_${id}.bin` ||
        workspaceObjectKey(objectKey, organizationId) !== objectKey) continue;
    try {
      const referenced = await prisma.document.findFirst({ where: { organizationId, filePath: objectKey }, select: { id: true } });
      if (referenced) continue;
      // Keep the reservation for a second sweep in case a remote upload finished late.
      if (backend === 'supabase') {
        if (!supabaseAdmin) throw new Error('Storage unavailable');
        const { error } = await supabaseAdmin.storage.from('documents').remove([objectKey]);
        if (error) throw new Error('Storage removal failed');
      } else if (backend === 'local') {
        await removeWorkspaceLocalUpload(objectKey, organizationId);
      }
      if (object.attempts) {
        await prisma.documentCapture.deleteMany({ where: { id, state: 'CLEANING', documentId: null } });
      } else {
        await prisma.documentCapture.update({
          where: { id }, data: { attempts: 1, dueAt: new Date(Date.now() + cleanAgainAfter) },
        });
      }
    } catch {
      console.warn('Capture storage cleanup deferred');
    }
  }
  return { dispatchCandidates: jobs.length, storageCandidates: objects.length };
}
