import { randomUUID } from 'node:crypto';
import { after } from 'next/server';
import type { DocumentCapture, Prisma, WorkflowStatus } from '@prisma/client';
import { prisma } from '@/lib/db';
import { inngest } from '@/lib/inngest/client';
import { processingSnapshot, processingTransaction, processingTransition } from './processing-state';

export const captureEvent = 'document/inbox.requested';
export type CaptureMode = 'inbox' | 'vault';
const retryableStates = ['QUEUED', 'DELIVERED', 'RUNNING'];
const dispatchLimit = 5;
const dispatchLease = 5 * 60_000;
const processingLease = 10 * 60_000;
const later = (ms: number) => new Date(Date.now() + ms);
const documentScope = (run: DocumentCapture) => ({
  id: run.targetId, organizationId: run.organizationId, deletedAt: null,
  organization: { deletedAt: null }, workflowStatus: { notIn: ['ARCHIVED', 'REJECTED'] as WorkflowStatus[] },
});

export async function enqueueCapture(
  tx: Prisma.TransactionClient,
  run: { id: string; organizationId: string; targetId: string; mode: CaptureMode; sourceHash?: string | null },
) {
  await tx.documentCapture.upsert({
    where: { id: run.id }, update: {},
    create: { ...run, documentId: run.targetId, state: 'QUEUED', dueAt: new Date() },
  });
}

export async function failCapture(
  tx: Prisma.TransactionClient, run: DocumentCapture, message: string,
) {
  const where = documentScope(run);
  const document = await tx.document.findFirst({ where, select: { processing: true } });
  const processing = processingSnapshot(document?.processing);
  if (document && processing.runId === run.id && ['QUEUED', 'PROCESSING'].includes(processing.currentStatus)) {
    await tx.document.update({ where, data: {
      processing: processingTransition(processing, 'FAILED', message) as Prisma.InputJsonValue,
    } });
  }
  await tx.documentCapture.update({ where: { id: run.id }, data: { state: 'FAILED', leaseToken: null } });
}

const INNGEST_AUTH_COOLDOWN_MS = 5 * 60_000;
let inngestUnavailableUntil = 0;

function isInngestAuthError(error: unknown): boolean {
  const err = error as { status?: number; message?: string } | null;
  const msg = err?.message ?? '';
  return err?.status === 401 || err?.status === 403 || /\b40[13]\b|event key not found/i.test(msg);
}

export async function dispatchCapture(
  id: string,
  organizationId: string,
  options?: { allowDirectFallback?: boolean }
) {
  const run = await processingTransaction(prisma, async (tx: Prisma.TransactionClient) => {
    const now = new Date();
    const current = await tx.documentCapture.findFirst({
      where: { id, organizationId, state: { in: retryableStates }, dueAt: { lte: now } },
    });
    if (!current) return null;
    const doc = await tx.document.findFirst({ where: documentScope(current), select: { processing: true } });
    const processing = processingSnapshot(doc?.processing);
    if (!doc || processing.runId !== id || !['QUEUED', 'PROCESSING'].includes(processing.currentStatus)) {
      await tx.documentCapture.update({ where: { id }, data: { state: 'FAILED', leaseToken: null } });
      return null;
    }
    if (current.attempts >= dispatchLimit) {
      await failCapture(tx, current, 'Extraction did not finish. Retry processing from the document.');
      return null;
    }
    return tx.documentCapture.update({ where: { id }, data: {
      state: 'DELIVERED', dueAt: later(dispatchLease), attempts: { increment: 1 }, leaseToken: null,
    } });
  });
  if (!run) return;

  const envName = process.env['NODE_ENV'];
  const canDirectFallback =
    options?.allowDirectFallback === true ||
    (options?.allowDirectFallback !== false && envName !== 'test');

  if (canDirectFallback && Date.now() < inngestUnavailableUntil) {
    await prisma.documentCapture.updateMany({
      where: { id, organizationId, state: 'DELIVERED', attempts: run.attempts },
      data: { state: 'QUEUED', dueAt: new Date() },
    });
    const { processCapturedDocument } = await import('./process-capture');
    await processCapturedDocument(id, organizationId, run.targetId);
    return;
  }

  try {
    await inngest.send({
      name: captureEvent, id: `${id}:${run.attempts}`,
      data: { documentId: run.targetId, organizationId, runId: id },
    });
  } catch (error) {
    if (canDirectFallback && isInngestAuthError(error)) {
      inngestUnavailableUntil = Date.now() + INNGEST_AUTH_COOLDOWN_MS;
    }
    if (canDirectFallback) {
      await prisma.documentCapture.updateMany({
        where: { id, organizationId, state: 'DELIVERED', attempts: run.attempts },
        data: { state: 'QUEUED', dueAt: new Date() },
      });
      const { processCapturedDocument } = await import('./process-capture');
      await processCapturedDocument(id, organizationId, run.targetId);
      return;
    }
    await prisma.documentCapture.updateMany({
      where: { id, organizationId, state: 'DELIVERED', attempts: run.attempts },
      data: { state: 'QUEUED', dueAt: later(Math.min(15 * 60_000, 15_000 * 2 ** (run.attempts - 1))) },
    });
  }
}

export async function scheduleCaptureDispatch(id: string, organizationId: string) {
  const run = () => dispatchCapture(id, organizationId).catch(() => console.warn('Capture dispatch deferred'));
  try {
    after(run);
  } catch {
    await run();
  }
}

export async function claimCapture(id: string, organizationId: string, targetId: string) {
  return processingTransaction(prisma, async (tx: Prisma.TransactionClient) => {
    const where = { id: targetId, organizationId, deletedAt: null, organization: { deletedAt: null },
      workflowStatus: { in: ['DRAFT', 'REVIEW'] as WorkflowStatus[] } };
    const document = await tx.document.findFirst({ where });
    const processing = processingSnapshot(document?.processing);
    if (!document || processing.runId !== id || !['QUEUED', 'PROCESSING'].includes(processing.currentStatus)) return null;

    let run = await tx.documentCapture.findUnique({ where: { id } });
    // Old Inbox events can still be in flight after a deploy.
    if (!run && /^inbox_[a-f0-9]{64}$/.test(targetId)) {
      await enqueueCapture(tx, { id, organizationId, targetId, mode: 'inbox' });
      run = await tx.documentCapture.findUnique({ where: { id } });
    }
    if (!run || run.organizationId !== organizationId || run.targetId !== targetId ||
        !['QUEUED', 'DELIVERED'].includes(run.state)) return null;
    // A delayed duplicate of the previous delivery cannot bypass retry backoff.
    // DELIVERED uses dueAt as a dispatch lease and is immediately claimable.
    if (run.state === 'QUEUED' && run.dueAt > new Date()) return null;
    const claimed = await tx.documentCapture.update({ where: { id }, data: {
      state: 'RUNNING', dueAt: later(processingLease), leaseToken: randomUUID(),
      attempts: Math.max(1, run.attempts),
    } });
    await tx.document.update({ where, data: {
      processing: processingTransition(processing, 'PROCESSING', null, {
        progress: 15, currentStep: 'Reading original',
      }) as Prisma.InputJsonValue,
    } });
    return { run: claimed, document };
  });
}

export async function deferCapture(run: DocumentCapture) {
  const result = await prisma.documentCapture.updateMany({
    where: { id: run.id, organizationId: run.organizationId, state: 'RUNNING', leaseToken: run.leaseToken },
    data: { state: 'QUEUED', dueAt: later(30_000 * run.attempts), leaseToken: null },
  });
  return result.count === 1;
}
