import type { Prisma } from '@prisma/client';
import { formatRecordCurrency } from './spending';
import { deadlineDay, deadlineId, documentReminderFields, documentReminderIndex } from '@/lib/reminders/deadlines';
import { prisma } from '@/lib/db';
import { jsonObject } from '@/lib/documents/processing-state';
import type { ConvertDocumentToRecordInput, RecordTargetType } from './schemas';
import { createAsset, createBill, createImportantDate, createSubscription, createWarranty } from './service';

export async function convertApprovedDocumentToRecord(
  documentId: string,
  organizationId: string,
  userId: string,
  input: ConvertDocumentToRecordInput
) {
  return prisma.$transaction(
    tx => convertInTransaction(tx, documentId, organizationId, userId, input),
    { isolationLevel: 'Serializable', maxWait: 10000, timeout: 20000 },
  );
}

type CreatedRecord = Awaited<ReturnType<
  typeof createSubscription | typeof createBill | typeof createWarranty | typeof createAsset | typeof createImportantDate
>>;
type RecordLink = { type: RecordTargetType; id: string; title: string; href: string };

async function convertInTransaction(
  tx: Prisma.TransactionClient,
  documentId: string,
  organizationId: string,
  userId: string,
  input: ConvertDocumentToRecordInput,
) {
  const document = await tx.document.findFirst({
    where: { id: documentId, organizationId, deletedAt: null, organization: { deletedAt: null } },
  });

  if (!document) {
    throw new Error('Document not found or access denied');
  }

  const existingAnalysis = jsonObject(document.analysis);
  const intel = jsonObject(existingAnalysis.intelligence);

  // Strict approval gate: never create personal records from unapproved AI extraction
  const isApproved =
    document.workflowStatus === 'APPROVED' &&
    (intel.reviewStatus === undefined || intel.reviewStatus === 'APPROVED');

  if (!isApproved) {
    throw new Error(
      'Document intelligence must be explicitly reviewed and approved before converting it into a personal record.'
    );
  }

  let reminderSkipped: 'existing' | 'ineligible' | null = null;
  type Kind = 'due_date' | 'renewal_date' | 'expiration_date';
  async function schedule(kind: Kind, data: Parameters<typeof createImportantDate>[2],
    options: NonNullable<Parameters<typeof createImportantDate>[5]>) {
    const day = data.dueDate.toISOString().slice(0, 10);
    const id = deadlineId(organizationId, documentId, kind, day);
    const rows = await tx.lifeReminder.findMany({
      where: { organizationId, OR: [{ documentId }, { id }] },
      select: documentReminderFields,
    });
    const existing = documentReminderIndex(organizationId, rows)(documentId, kind, day, {
      dueDate: deadlineDay(jsonObject(intel.dueDate).value),
      renewalDate: deadlineDay(jsonObject(intel.renewalDate).value),
      expirationDate: deadlineDay(jsonObject(intel.expirationDate).value),
    });
    if (existing) {
      reminderSkipped = 'existing';
      return null;
    }
    return createImportantDate(organizationId, userId, {
      ...data, reminderChannels: { inApp: true, email: false },
    }, tx, id, { ...options, deadlineKind: kind });
  }

  let createdRecord: CreatedRecord;
  let createdWarranty: Awaited<ReturnType<typeof createWarranty>> | null = null;
  let createdImportantDate: Awaited<ReturnType<typeof createImportantDate>> | null = null;
  let linkedAssetId: string | undefined;
  const newlyLinkedEntries: RecordLink[] = [];

  if (input.recordType === 'SUBSCRIPTION') {
    const docIds = Array.from(new Set([...(input.data.documentIds || []), documentId]));
    createdRecord = await createSubscription(organizationId, userId, {
      ...input.data,
      documentIds: docIds,
    }, tx, { verifiedDocumentIds: [documentId] });
    newlyLinkedEntries.push({
      type: 'SUBSCRIPTION',
      id: createdRecord.id,
      title: createdRecord.name,
      href: '/subscriptions',
    });

    if (input.createImportantDate && (input.data.status !== 'ACTIVE' || !createdRecord.nextPaymentDate ||
        (input.data.startDate && createdRecord.nextPaymentDate < input.data.startDate))) {
      reminderSkipped = 'ineligible';
    } else if (input.createImportantDate && createdRecord.nextPaymentDate) {
      createdImportantDate = await schedule('renewal_date', {
        title: `${createdRecord.name} ${createdRecord.billingFrequency === 'ONE_TIME' ? 'payment' : 'renewal'} (${createdRecord.provider})`,
        dueDate: createdRecord.nextPaymentDate,
        description: `Next ${createdRecord.billingFrequency.toLowerCase()} payment: ${formatRecordCurrency(createdRecord.price, createdRecord.currency)}`,
        category: 'TAXES_FINANCE',
        status: 'UPCOMING',
        priority: 'MEDIUM',
        reminderLeadDays: 7,
        isRecurring: createdRecord.billingFrequency !== 'ONE_TIME',
        recurrenceRule: createdRecord.billingFrequency === 'ONE_TIME' ? null : createdRecord.billingFrequency,
        documentId,
        subscriptionId: createdRecord.id,
        assetId: null,
        billId: null,
        warrantyId: null,
      }, {
        verifiedDocumentIds: [documentId],
        verifiedRecordIds: { subscriptionId: createdRecord.id },
      });
      if (createdImportantDate) newlyLinkedEntries.push({
        type: 'IMPORTANT_DATE',
        id: createdImportantDate.id,
        title: createdImportantDate.title,
        href: '/reminders',
      });
    }
  } else if (input.recordType === 'BILL') {
    const docIds = Array.from(new Set([...(input.data.documentIds || []), documentId]));
    createdRecord = await createBill(organizationId, userId, {
      ...input.data,
      documentIds: docIds,
    }, tx, { verifiedDocumentIds: [documentId] });
    newlyLinkedEntries.push({
      type: 'BILL',
      id: createdRecord.id,
      title: `${createdRecord.provider} Bill`,
      href: '/records?tab=bills',
    });

    if (input.createImportantDate && (input.data.paidAt || ['PAID', 'CANCELLED'].includes(input.data.paymentStatus))) {
      reminderSkipped = 'ineligible';
    } else if (input.createImportantDate && createdRecord.dueDate) {
      createdImportantDate = await schedule('due_date', {
        title: `Pay ${createdRecord.provider} bill`,
        dueDate: createdRecord.dueDate,
        description: `Amount due: ${formatRecordCurrency(createdRecord.amount, createdRecord.currency)}`,
        category: 'TAXES_FINANCE',
        status: 'UPCOMING',
        priority: 'HIGH',
        reminderLeadDays: 5,
        isRecurring: createdRecord.billingFrequency !== 'ONE_TIME',
        recurrenceRule: createdRecord.billingFrequency === 'ONE_TIME' ? null : createdRecord.billingFrequency,
        documentId,
        billId: createdRecord.id,
        assetId: null,
        subscriptionId: null,
        warrantyId: null,
      }, {
        verifiedDocumentIds: [documentId],
        verifiedRecordIds: { billId: createdRecord.id },
      });
      if (createdImportantDate) newlyLinkedEntries.push({
        type: 'IMPORTANT_DATE',
        id: createdImportantDate.id,
        title: createdImportantDate.title,
        href: '/reminders',
      });
    }
  } else if (input.recordType === 'WARRANTY') {
    createdRecord = await createWarranty(organizationId, userId, {
      ...input.data,
      receiptDocumentId: input.data.receiptDocumentId || documentId,
    }, tx, { verifiedDocumentIds: [documentId] });
    newlyLinkedEntries.push({
      type: 'WARRANTY',
      id: createdRecord.id,
      title: `${createdRecord.product} Warranty`,
      href: '/records?tab=warranties',
    });

    if (input.createImportantDate && createdRecord.expirationDate) {
      createdImportantDate = await schedule('expiration_date', {
        title: `${createdRecord.product} warranty expires`,
        dueDate: createdRecord.expirationDate,
        description: createdRecord.warrantyDuration
          ? `Warranty coverage (${createdRecord.warrantyDuration}) ends.`
          : 'Warranty coverage expiration date.',
        category: 'RECEIPTS_WARRANTIES',
        status: 'UPCOMING',
        priority: 'MEDIUM',
        reminderLeadDays: 30,
        isRecurring: false,
        recurrenceRule: null,
        documentId,
        warrantyId: createdRecord.id,
        assetId: null,
        subscriptionId: null,
        billId: null,
      }, {
        verifiedDocumentIds: [documentId],
        verifiedRecordIds: { warrantyId: createdRecord.id },
      });
      if (createdImportantDate) newlyLinkedEntries.push({
        type: 'IMPORTANT_DATE',
        id: createdImportantDate.id,
        title: createdImportantDate.title,
        href: '/reminders',
      });
    }
  } else if (input.recordType === 'ASSET') {
    let warrantyId = input.data.warrantyId || null;

    // Optional paired warranty creation (e.g., Laptop Asset + Warranty + Receipt)
    if (input.createLinkedWarranty && input.warrantyData) {
      createdWarranty = await createWarranty(organizationId, userId, {
        ...input.warrantyData,
        receiptDocumentId: input.warrantyData.receiptDocumentId || documentId,
      }, tx, { verifiedDocumentIds: [documentId] });
      warrantyId = createdWarranty.id;
      newlyLinkedEntries.push({
        type: 'WARRANTY',
        id: createdWarranty.id,
        title: `${createdWarranty.product} Warranty`,
        href: '/records?tab=warranties',
      });
    }

    createdRecord = await createAsset(organizationId, userId, {
      ...input.data,
      receiptDocumentId: input.data.receiptDocumentId || documentId,
      warrantyId,
    }, tx, {
      verifiedDocumentIds: [documentId],
      verifiedRecordIds: createdWarranty ? { warrantyId: createdWarranty.id } : undefined,
    });
    newlyLinkedEntries.push({
      type: 'ASSET',
      id: createdRecord.id,
      title: createdRecord.name,
      href: '/records?tab=assets',
    });

    linkedAssetId = createdRecord.id;

    if (input.createImportantDate && createdWarranty?.expirationDate) {
      createdImportantDate = await schedule('expiration_date', {
        title: `${createdRecord.name} warranty expires`,
        dueDate: createdWarranty.expirationDate,
        description: `Linked warranty expiration for ${createdRecord.name}.`,
        category: 'RECEIPTS_WARRANTIES',
        status: 'UPCOMING',
        priority: 'MEDIUM',
        reminderLeadDays: 30,
        isRecurring: false,
        recurrenceRule: null,
        documentId,
        assetId: createdRecord.id,
        warrantyId: createdWarranty.id,
        subscriptionId: null,
        billId: null,
      }, {
        verifiedDocumentIds: [documentId],
        verifiedRecordIds: {
          assetId: createdRecord.id,
          warrantyId: createdWarranty.id,
        },
      });
      if (createdImportantDate) newlyLinkedEntries.push({
        type: 'IMPORTANT_DATE',
        id: createdImportantDate.id,
        title: createdImportantDate.title,
        href: '/reminders',
      });
    }
  } else {
    createdRecord = await createImportantDate(organizationId, userId, {
      ...input.data,
      documentId: input.data.documentId || documentId,
    }, tx, undefined, { verifiedDocumentIds: [documentId] });
    newlyLinkedEntries.push({
      type: 'IMPORTANT_DATE',
      id: createdRecord.id,
      title: createdRecord.title,
      href: '/reminders',
    });
  }

  // Persist linked records trace back onto the document intelligence metadata
  const existingLinkedRecords = Array.isArray(intel.linkedRecords) ? intel.linkedRecords : [];
  const mergedLinkedRecords = [
    ...existingLinkedRecords,
    ...newlyLinkedEntries.map((e) => ({ ...e, createdAt: new Date().toISOString() })),
  ];

  await tx.document.update({
    where: { id: documentId, organizationId, deletedAt: null },
    data: {
      ...(linkedAssetId && { assetId: linkedAssetId }),
      analysis: {
        ...existingAnalysis,
        intelligence: {
          ...intel,
          linkedRecords: mergedLinkedRecords,
        },
      } as Prisma.InputJsonObject,
    },
  });

  return {
    success: true,
    recordType: input.recordType,
    record: createdRecord,
    createdWarranty,
    createdImportantDate,
    reminderSkipped,
    linkedRecords: mergedLinkedRecords,
  };
}
