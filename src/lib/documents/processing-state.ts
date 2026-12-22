import { randomUUID } from 'crypto';
import type { Document, Prisma, PrismaClient } from '@prisma/client';

export type ProcessingStatusValue =
  | 'PENDING'
  | 'QUEUED'
  | 'PROCESSING'
  | 'VECTORIZING'
  | 'COMPLETED'
  | 'FAILED'
  | 'CANCELLED'
  | 'PARTIAL';

export interface ProcessingEventRecord {
  id: string;
  eventType: string;
  status?: string;
  message: string;
  timestamp: string;
  success: boolean;
  metadata?: Record<string, unknown>;
}

export interface ProcessingSnapshot {
  currentStatus: ProcessingStatusValue;
  status?: ProcessingStatusValue;
  progress: number;
  runId: string | null;
  startedAt: string | null;
  completedAt: string | null;
  error: string | null;
  currentStep?: string | null;
  events: ProcessingEventRecord[];
  [key: string]: unknown;
}

export class ProcessingConflictError extends Error {
  readonly status = 409;
  constructor(message = 'Document processing is already in progress or state conflict occurred') {
    super(message);
    this.name = 'ProcessingConflictError';
  }
}

export function processingJson(value: object): Prisma.InputJsonObject {
  return JSON.parse(JSON.stringify(value));
}

export function jsonObject(val: Prisma.JsonValue): Prisma.JsonObject;
export function jsonObject(val: unknown): Record<string, unknown>;
export function jsonObject(val: unknown): Record<string, unknown> {
  if (val && typeof val === 'object' && !Array.isArray(val)) {
    return { ...(val as Record<string, unknown>) };
  }
  return {};
}

export function mergeProcessingEvents(
  existing: unknown,
  incoming: unknown
): ProcessingEventRecord[] {
  const existingList = Array.isArray(existing) ? (existing as ProcessingEventRecord[]) : [];
  const incomingList = Array.isArray(incoming) ? (incoming as ProcessingEventRecord[]) : [];
  const seen = new Set<string>();
  const merged: ProcessingEventRecord[] = [];
  for (const item of [...existingList, ...incomingList]) {
    if (!item || typeof item !== 'object') continue;
    const key = item.id || `${item.eventType}-${item.timestamp}-${item.message}`;
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(item);
    }
  }
  return merged;
}

export function processingSnapshot(raw: unknown): ProcessingSnapshot {
  const obj = jsonObject(raw);
  const rawStatus = obj.currentStatus ?? obj.status;
  const statusRaw = typeof rawStatus === 'string' ? rawStatus : 'PENDING';
  const currentStatus = (
    ['PENDING', 'QUEUED', 'PROCESSING', 'VECTORIZING', 'COMPLETED', 'FAILED', 'CANCELLED', 'PARTIAL'].includes(
      statusRaw.toUpperCase()
    )
      ? statusRaw.toUpperCase()
      : 'PENDING'
  ) as ProcessingStatusValue;

  return {
    ...obj,
    currentStatus,
    status: currentStatus,
    progress: typeof obj.progress === 'number' ? obj.progress : currentStatus === 'COMPLETED' ? 100 : 0,
    runId: typeof obj.runId === 'string' ? obj.runId : null,
    startedAt: typeof obj.startedAt === 'string' ? obj.startedAt : null,
    completedAt: typeof obj.completedAt === 'string' ? obj.completedAt : null,
    error: typeof obj.error === 'string' ? obj.error : null,
    currentStep: typeof obj.currentStep === 'string' ? obj.currentStep : null,
    events: Array.isArray(obj.events)
      ? (obj.events as ProcessingEventRecord[])
      : Array.isArray(obj.history)
        ? (obj.history as ProcessingEventRecord[])
        : [],
  };
}

export function processingTransition(
  currentRaw: unknown,
  nextStatus: ProcessingStatusValue,
  error?: string | null,
  timestampOrExtra?: string | Record<string, unknown>
): ProcessingSnapshot {
  const current = processingSnapshot(currentRaw);
  const extra =
    timestampOrExtra && typeof timestampOrExtra === 'object' ? timestampOrExtra : undefined;
  const now =
    typeof timestampOrExtra === 'string' ? timestampOrExtra : new Date().toISOString();
  const isStarting = nextStatus === 'QUEUED' || (nextStatus === 'PROCESSING' && !current.runId);
  const runId = isStarting ? `run_${randomUUID()}` : current.runId ?? `run_${randomUUID()}`;
  const isTerminal = nextStatus === 'COMPLETED' || nextStatus === 'FAILED' || nextStatus === 'CANCELLED';

  const event: ProcessingEventRecord = {
    id: `evt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    eventType: nextStatus,
    message: error || `Processing transitioned to ${nextStatus}`,
    timestamp: now,
    success: nextStatus !== 'FAILED' && nextStatus !== 'CANCELLED' && nextStatus !== 'PARTIAL',
  };

  const currentRest = { ...current };
  delete currentRest.history;

  return {
    ...currentRest,
    ...(extra ?? {}),
    currentStatus: nextStatus,
    status: nextStatus,
    runId,
    progress:
      typeof extra?.progress === 'number'
        ? (extra.progress as number)
        : nextStatus === 'COMPLETED'
          ? 100
          : nextStatus === 'PENDING' || nextStatus === 'QUEUED'
            ? 0
            : current.progress,
    startedAt: current.startedAt || (nextStatus === 'PROCESSING' || nextStatus === 'QUEUED' ? now : null),
    completedAt: isTerminal ? now : null,
    error: nextStatus === 'FAILED' ? error || 'Processing failed' : nextStatus === 'CANCELLED' ? error ?? null : null,
    events: mergeProcessingEvents(current.events, [event]),
  };
}

export function assertProcessingRun(rawProcessing: unknown, expectedRunId?: string): void {
  const snap = processingSnapshot(rawProcessing);
  if (snap.currentStatus === 'CANCELLED') {
    throw new ProcessingConflictError('Processing run was cancelled');
  }
  if (!expectedRunId) return;
  if (snap.runId && snap.runId !== expectedRunId) {
    throw new ProcessingConflictError('Processing run was superseded by a newer run');
  }
}

export async function processingTransaction<T>(
  prismaClient: PrismaClient,
  fn: (tx: Prisma.TransactionClient) => Promise<T>
): Promise<T> {
  if (typeof prismaClient.$transaction === 'function') {
    const isTest = process.env['NODE_ENV'] === 'test';
    const maxAttempts = isTest ? 3 : 5;
    const txOptions = isTest
      ? { isolationLevel: 'Serializable' as const }
      : { isolationLevel: 'Serializable' as const, maxWait: 10000, timeout: 20000 };
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        return await prismaClient.$transaction(fn, txOptions);
      } catch (error) {
        if ((error as { code?: string } | null)?.code === 'P2034' && attempt < maxAttempts) {
          if (!isTest) {
            await new Promise((r) => setTimeout(r, 40 * attempt + Math.floor(Math.random() * 80)));
          }
          continue;
        }
        throw error;
      }
    }
  }
  return fn(prismaClient);
}

async function processingClient() {
  const { prisma, db } = await import('@/lib/db');
  return prisma ?? db;
}

export async function updateProcessingState(
  documentId: string,
  updater: (current: ProcessingSnapshot) => ProcessingSnapshot | Promise<ProcessingSnapshot>,
  organizationId?: string
): Promise<{ id: string; processing: ProcessingSnapshot }> {
  const prisma = await processingClient();
  return processingTransaction(prisma, async (tx) => {
    const existing = await tx.document.findFirst({
      where: {
        id: documentId,
        ...(organizationId ? { organizationId } : {}),
        deletedAt: null,
      },
      select: { id: true, processing: true },
    });

    if (!existing) {
      throw new Error('Document not found');
    }

    const current = processingSnapshot(existing.processing);
    const next = await updater(current);
    const updated = await tx.document.update({
      where: { id: existing.id },
      data: {
        processing: processingJson(next),
        updatedAt: new Date(),
      },
      select: { id: true, processing: true },
    });

    return {
      id: updated.id,
      processing: processingSnapshot(updated.processing),
    };
  });
}

export async function updateProcessingDocument(
  documentId: string,
  organizationId: string,
  transform: (current: Document) => Record<string, unknown> | Promise<Record<string, unknown>>,
  expectedRunId?: string
): Promise<Document> {
  const prisma = await processingClient();
  return processingTransaction(prisma, async (tx) => {
    const existing = await tx.document.findFirst({
      where: { id: documentId, organizationId, deletedAt: null },
    });

    if (!existing) {
      throw new Error('Document not found');
    }

    assertProcessingRun(existing.processing, expectedRunId);
    const patch = await transform(existing);
    const sanitizedPatch = JSON.parse(JSON.stringify(patch ?? {}));

    return tx.document.update({
      where: { id: existing.id },
      data: {
        ...sanitizedPatch,
        updatedAt: new Date(),
      },
    });
  });
}
