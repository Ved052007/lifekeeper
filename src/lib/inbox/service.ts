import { createHash } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { inngest } from '@/lib/inngest/client';
import { jsonObject, processingSnapshot, processingTransition, processingTransaction } from '@/lib/documents/processing-state';
import { ExtractedIntelligenceSchema } from '@/lib/ai/intelligence/types';
import { mapClassificationToDocumentType } from '@/lib/ai/intelligence/approval-service';
import { createAsset, createBill, createImportantDate, createWarranty } from '@/lib/records/service';
import { CreateAssetSchema, CreateBillSchema, CreateImportantDateSchema, CreateWarrantySchema } from '@/lib/records/schemas';
import { inboxSuggestions, type InboxReview } from './contracts';
import { policyVehicle, policyVersions } from '@/lib/documents/policy-versions';
import { connectGraphItems } from '@/lib/life-graph/service';

export const inboxEvent = 'document/inbox.requested';
const prefix = 'inbox_';

export function inboxDocumentId(organizationId: string, bytes: Buffer) {
  return prefix + createHash('sha256').update(organizationId).update('\0').update(bytes).digest('hex');
}

export class InboxError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

export function inboxScope(organizationId: string, id?: string): Prisma.DocumentWhereInput {
  return { id: { startsWith: prefix, ...(id && { equals: id }) }, organizationId, deletedAt: null };
}

export async function sendInboxRun(documentId: string, organizationId: string, runId: string) {
  try {
    await inngest.send({ name: inboxEvent, id: runId, data: { documentId, organizationId, runId } });
  } catch {
    await setInboxFailure(documentId, organizationId, runId, 'The processing queue is unavailable. Retry from the inbox.', true);
  }
}

export async function setInboxFailure(id: string, organizationId: string, runId: string, error: string, queuedOnly = false) {
  await processingTransaction(prisma, async (tx: Prisma.TransactionClient) => {
    const doc = await tx.document.findFirst({ where: inboxScope(organizationId, id), select: { processing: true } });
    if (!doc) return;
    const current = processingSnapshot(doc.processing);
    if (current.runId !== runId || (current.currentStatus !== 'QUEUED' && (queuedOnly || current.currentStatus !== 'PROCESSING'))) return;
    await tx.document.update({
      where: { id, organizationId, deletedAt: null },
      data: { processing: processingTransition(current, 'FAILED', error) as unknown as Prisma.InputJsonObject },
    });
  });
}

export async function getInbox(organizationId: string, id?: string, before?: string) {
  const cursor = before ? await prisma.document.findFirst({
    where: inboxScope(organizationId, before),
    select: { createdAt: true, id: true },
  }) : null;
  if (before && !cursor) throw new InboxError('Inbox page no longer available', 404);
  const items = await prisma.document.findMany({
    where: { ...inboxScope(organizationId), ...(cursor ? { OR: [{ createdAt: { lt: cursor.createdAt } }, { createdAt: cursor.createdAt, id: { lt: cursor.id } }] } : {}) },
    take: 31,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    select: { id: true, name: true, workflowStatus: true, processing: true, createdAt: true },
  });
  const detail = id ? await prisma.document.findFirst({
    where: inboxScope(organizationId, id),
    select: { id: true, name: true, mimeType: true, documentType: true, workflowStatus: true, processing: true, analysis: true, extractedText: true },
  }) : null;
  if (id && !detail) throw new InboxError('Inbox document not found', 404);
  const snapshot = (raw: unknown) => {
    const { currentStatus, progress, currentStep, error, runId } = processingSnapshot(raw);
    return { currentStatus, progress, currentStep, error, runId };
  };
  const extraction = detail ? ExtractedIntelligenceSchema.safeParse(jsonObject(detail.analysis).intelligence) : null;
  const invoice = extraction?.success ? extraction.data.invoiceNumber : null;
  const approvedPolicy = detail?.workflowStatus === 'APPROVED' && detail.documentType === 'INSURANCE';
  const reviewingPolicy = detail?.workflowStatus === 'REVIEW' && extraction?.success && extraction.data.classification.value === 'INSURANCE';
  const text = detail?.extractedText;
  const canSuggest = text && text.length <= 32000 && (approvedPolicy || reviewingPolicy);
  const [policyAsset, versions, policyLinks] = await Promise.all([
    reviewingPolicy && canSuggest ? policyVehicle(prisma, organizationId, text) : null,
    detail && canSuggest ? policyVersions(organizationId, detail.id, text) : [],
    approvedPolicy && detail ? prisma.lifeGraphEdge.findMany({
      where: { organizationId, type: 'INSURANCE_POLICY', removedAt: null, OR: [
        { from: { documentId: detail.id } }, { to: { documentId: detail.id } },
      ] },
      select: { from: { select: { asset: { select: { id: true, name: true } } } }, to: { select: { asset: { select: { id: true, name: true } } } } },
      orderBy: { id: 'asc' }, take: 10,
    }) : [],
  ]);
  const matches = detail && invoice?.value && invoice.sourceText ? await prisma.document.findMany({
    where: {
      organizationId, deletedAt: null, id: { not: detail.id },
      analysis: { path: ['intelligence', 'invoiceNumber', 'value'], equals: invoice.value },
    },
    take: 5,
    select: { id: true, name: true },
  }) : [];
  return {
    items: items.slice(0, 30).map(item => ({ ...item, processing: snapshot(item.processing) })),
    next: items.length > 30 ? items[29].id : null,
    detail: detail && {
      id: detail.id, name: detail.name, mimeType: detail.mimeType, workflowStatus: detail.workflowStatus,
      processing: snapshot(detail.processing),
      intelligence: extraction?.success ? extraction.data : null,
      suggestions: extraction?.success ? inboxSuggestions(detail.extractedText ?? '', extraction.data) : null,
      extractedText: detail.extractedText?.slice(0, 24000) ?? '',
      possibleDuplicates: matches,
      policyAsset, versions,
      policyVehicles: policyLinks.flatMap(({ from, to }) => from.asset ?? to.asset ?? []),
    },
  };
}

export async function reviewInbox(id: string, organizationId: string, userId: string, input: InboxReview) {
  const result = await processingTransaction(prisma, async (tx: Prisma.TransactionClient) => {
    const doc = await tx.document.findFirst({ where: inboxScope(organizationId, id) });
    if (!doc) throw new InboxError('Inbox document not found', 404);
    const processing = processingSnapshot(doc.processing);
    const analysis = jsonObject(doc.analysis);
    const inbox = jsonObject(analysis.inbox);
    const current = ExtractedIntelligenceSchema.safeParse(analysis.intelligence);
    const where = { id, organizationId, deletedAt: null };
    const decision = inbox.decision === 'APPROVED' || inbox.decision === 'REJECTED' ? inbox.decision : doc.workflowStatus;
    if (decision === 'APPROVED' || decision === 'REJECTED') {
      if (input.action === (decision === 'APPROVED' ? 'accept' : 'reject')) return { status: decision };
      throw new InboxError('This document has already been reviewed', 409);
    }
    if (doc.workflowStatus === 'ARCHIVED') throw new InboxError('Restore the document before reviewing it', 409);

    if (input.action === 'retry') {
      if (processing.currentStatus === 'QUEUED' && processing.runId) return { status: 'QUEUED', runId: processing.runId };
      if (!['FAILED', 'CANCELLED'].includes(processing.currentStatus)) throw new InboxError('This document cannot be retried yet', 409);
      const queued = processingTransition(processing, 'QUEUED', null, { currentStep: 'Waiting for extraction' });
      await tx.document.update({ where, data: { processing: queued as unknown as Prisma.InputJsonObject } });
      return { status: 'QUEUED', runId: queued.runId };
    }

    if (input.action === 'accept' && (doc.workflowStatus !== 'REVIEW' || !current.success || processing.currentStatus !== 'COMPLETED' ||
        current.data.extractionStatus === 'FAILED' || processing.runId !== input.runId)) {
      throw new InboxError('Refresh the document and confirm its latest suggestions', 409);
    }
    if (input.action === 'reject' && ['QUEUED', 'PROCESSING'].includes(processing.currentStatus)) {
      throw new InboxError('Wait until extraction finishes', 409);
    }
    const reviewedAt = new Date().toISOString();
    const intel = current.success ? current.data : null;
    if (input.action === 'reject') {
      await tx.document.update({
        where,
        data: {
          workflowStatus: 'REJECTED',
          analysis: {
            ...analysis,
            inbox: { decision: 'REJECTED', reviewedAt, reviewedBy: userId },
            ...(intel && { intelligence: { ...intel, reviewStatus: 'REJECTED', reviewedAt, reviewedBy: userId } }),
          } as Prisma.InputJsonObject,
        },
      });
      return { status: 'REJECTED' };
    }
    if (!intel) throw new InboxError('Extraction unavailable', 409);

    const links = [...(intel.linkedRecords ?? [])];
    const policyAsset = input.policyAssetId && doc.extractedText && doc.extractedText.length <= 32000 && intel.classification.value === 'INSURANCE'
      ? await policyVehicle(tx, organizationId, doc.extractedText) : null;
    if (input.policyAssetId) {
      if (!policyAsset || policyAsset.id !== input.policyAssetId || (doc.assetId && doc.assetId !== policyAsset.id)) {
        throw new InboxError('The vehicle match changed. Refresh and choose again.', 409);
      }
      const target = { kind: 'ASSET' as const, id: policyAsset.id, label: policyAsset.name };
      await connectGraphItems(tx, organizationId, { kind: 'DOCUMENT', id, label: doc.name, policy: true }, target, 'INSURANCE_POLICY');
    }
    const warranty = input.asset && input.reminder?.warranty ? await createWarranty(organizationId, userId, CreateWarrantySchema.parse({
      product: input.asset.name, purchaseDate: input.asset.purchaseDate, expirationDate: input.reminder.date, receiptDocumentId: id,
    }), tx) : null;
    if (warranty) links.push({ type: 'WARRANTY', id: warranty.id, title: warranty.product, href: '/records?tab=warranties' });

    const asset = input.asset ? await createAsset(organizationId, userId, CreateAssetSchema.parse({
      ...input.asset, category: 'PROPERTY_VEHICLE', receiptDocumentId: id, warrantyId: warranty?.id,
    }), tx) : null;
    if (asset) links.push({ type: 'ASSET', id: asset.id, title: asset.name, href: '/records?tab=assets' });

    if (input.expense) {
      const expense = await createBill(organizationId, userId, CreateBillSchema.parse({
        ...input.expense, dueDate: input.expense.date, paidAt: input.expense.paid ? input.expense.date : undefined,
        paymentStatus: input.expense.paid ? 'PAID' : 'UPCOMING', billingFrequency: 'ONE_TIME', documentIds: [id],
      }), tx);
      links.push({ type: 'BILL', id: expense.id, title: expense.provider, href: '/records?tab=bills' });
    }
    if (input.reminder) {
      const reminder = await createImportantDate(organizationId, userId, CreateImportantDateSchema.parse({
        title: input.reminder.title, dueDate: input.reminder.date, documentId: id, assetId: asset?.id ?? policyAsset?.id,
        warrantyId: warranty?.id, category: warranty ? 'RECEIPTS_WARRANTIES' : input.classification === 'INSURANCE' ? 'INSURANCE' : 'PERSONAL', reminderLeadDays: warranty ? 30 : 7,
      }), tx);
      links.push({ type: 'IMPORTANT_DATE', id: reminder.id, title: reminder.title, href: '/reminders' });
    }

    await tx.document.update({
      where,
      data: {
        workflowStatus: 'APPROVED', documentType: mapClassificationToDocumentType(input.classification),
        ...(asset && { assetId: asset.id }),
        analysis: {
          ...analysis,
          inbox: { decision: 'APPROVED', confirmed: input, reviewedAt, reviewedBy: userId },
          intelligence: { ...intel, reviewedAt, reviewedBy: userId, reviewStatus: 'APPROVED', linkedRecords: links },
        } as Prisma.InputJsonObject,
      },
    });
    return { status: 'APPROVED' };
  });
  if (result.runId) await sendInboxRun(id, organizationId, result.runId);
  return result;
}
