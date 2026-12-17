import { prisma } from '@/lib/db';
import { computeReminderDate, formatRecordCurrency } from '@/lib/records/schemas';
import type { Prisma } from '@prisma/client';
import { jsonObject, processingSnapshot, processingTransaction, ProcessingConflictError } from '@/lib/documents/processing-state';
import {
  DocumentClassification,
  ExtractedIntelligence,
  ApproveIntelligenceInput,
} from './types';
import { DocumentType, WorkflowStatus, LifeCategory } from '@prisma/client';

/**
 * Map DocumentIntelligence classification to Prisma DocumentType
 */
export function mapClassificationToDocumentType(classification: DocumentClassification): DocumentType {
  switch (classification) {
    case 'INVOICE':
    case 'BILL':
      return DocumentType.TAXES_FINANCE;
    case 'RECEIPT':
    case 'WARRANTY':
      return DocumentType.RECEIPTS_WARRANTIES;
    case 'INSURANCE':
      return DocumentType.INSURANCE;
    case 'CONTRACT':
      return DocumentType.CONTRACT;
    case 'TRAVEL':
      return DocumentType.FAMILY_IDENTITY;
    case 'OTHER':
    default:
      return DocumentType.OTHER;
  }
}

/**
 * Map DocumentIntelligence classification to Prisma LifeCategory
 */
export function mapClassificationToLifeCategory(classification: DocumentClassification): LifeCategory {
  switch (classification) {
    case 'INVOICE':
    case 'BILL':
      return LifeCategory.TAXES_FINANCE;
    case 'RECEIPT':
    case 'WARRANTY':
      return LifeCategory.RECEIPTS_WARRANTIES;
    case 'INSURANCE':
      return LifeCategory.INSURANCE;
    case 'CONTRACT':
      return LifeCategory.LEGAL_ESTATE;
    case 'TRAVEL':
      return LifeCategory.FAMILY_IDENTITY;
    case 'OTHER':
    default:
      return LifeCategory.PERSONAL;
  }
}

/**
 * Save initial document intelligence extraction result to database
 */
export async function saveDocumentIntelligence(
  documentId: string,
  intelligence: ExtractedIntelligence
) {
  const document = await prisma.document.findUnique({
    where: { id: documentId },
    select: { id: true, analysis: true, documentType: true },
  });

  if (!document) {
    throw new Error(`Document not found: ${documentId}`);
  }

  const existingAnalysis =
    document.analysis && typeof document.analysis === 'object'
      ? (document.analysis as Record<string, unknown>)
      : {};

  const mappedType = mapClassificationToDocumentType(intelligence.classification.value);

  return prisma.document.update({
    where: { id: documentId },
    data: {
      analysis: {
        ...existingAnalysis,
        intelligence,
      },
      documentType: mappedType,
      summary: intelligence.summary || undefined,
      workflowStatus: WorkflowStatus.REVIEW,
    },
  });
}

/**
 * Approve document intelligence, persist user corrections, and provision linked personal records
 */
export async function approveDocumentIntelligence(
  documentId: string,
  organizationId: string,
  userId: string,
  input: ApproveIntelligenceInput
) {
  return processingTransaction(prisma, async (tx: Prisma.TransactionClient) => {
    const document = await tx.document.findFirst({
      where: { id: documentId, organizationId, deletedAt: null, organization: { deletedAt: null } },
    });

    if (!document) {
      throw new Error('Document not found or access denied');
    }

    const existingAnalysis =
      document.analysis && typeof document.analysis === 'object'
        ? (document.analysis as Record<string, any>)
        : {};

    const existingIntel: ExtractedIntelligence = existingAnalysis.intelligence || {};

    const processing = processingSnapshot(document.processing);
    const sourceGeneration = jsonObject(jsonObject(document.content).capture).generation ?? null;
    if (processing.capture === true &&
        (processing.currentStatus !== 'COMPLETED' || !input.sourceGeneration || input.sourceGeneration !== sourceGeneration)) {
      throw new ProcessingConflictError('Refresh the document and approve the latest extracted details');
    }
    if (document.workflowStatus === 'ARCHIVED' || document.workflowStatus === 'REJECTED') {
      throw new ProcessingConflictError('Restore the document before editing approved details');
    }
    const alreadyApproved = existingIntel.reviewStatus === 'APPROVED';
    // A correction must target the revision that the user chose to edit.
    if (input.previousReview !== undefined &&
        (!alreadyApproved || input.previousReview !== (existingIntel.reviewedAt ?? null))) {
      throw new ProcessingConflictError('The approved details changed. Refresh before editing.');
    }
    if (alreadyApproved && input.previousReview === undefined) {
      // A retry can acknowledge the saved approval, but must never claim to apply edits.
      const changed = Object.entries(input).some(([key, value]) => {
        if (['sourceGeneration', 'createReminder', 'createAsset'].includes(key)) return false;
        const saved = key === 'summary' ? existingIntel.summary : jsonObject(existingIntel[key as keyof ExtractedIntelligence]).value;
        return JSON.stringify(saved ?? null) !== JSON.stringify(value ?? null);
      });
      if (changed) throw new ProcessingConflictError('Already approved. Open the linked record to make changes.');
      return { success: true, alreadyApproved: true, document, intelligence: existingIntel, createdReminder: null, createdAsset: null };
    }

    // Merge approved and edited values
    const classification = input.classification || existingIntel.classification?.value || 'OTHER';
    const issuer = input.issuer !== undefined ? input.issuer : existingIntel.issuer?.value ?? null;
    const vendor = input.vendor !== undefined ? input.vendor : existingIntel.vendor?.value ?? null;
    const documentDate = input.documentDate !== undefined ? input.documentDate : existingIntel.documentDate?.value ?? null;
    const amount = input.amount !== undefined ? input.amount : existingIntel.amount?.value ?? null;
    const currency = input.currency !== undefined ? input.currency : existingIntel.currency?.value ?? 'USD';
    const dueDate = input.dueDate !== undefined ? input.dueDate : existingIntel.dueDate?.value ?? null;
    const expirationDate = input.expirationDate !== undefined ? input.expirationDate : existingIntel.expirationDate?.value ?? null;
    const renewalDate = input.renewalDate !== undefined ? input.renewalDate : existingIntel.renewalDate?.value ?? null;
    const warrantyDuration = input.warrantyDuration !== undefined ? input.warrantyDuration : existingIntel.warrantyDuration?.value ?? null;
    const invoiceNumber = input.invoiceNumber !== undefined ? input.invoiceNumber : existingIntel.invoiceNumber?.value ?? null;
    const policyNumber = input.policyNumber !== undefined ? input.policyNumber : existingIntel.policyNumber?.value ?? null;
    const relevantTerms = input.relevantTerms !== undefined ? input.relevantTerms : existingIntel.relevantTerms?.value ?? [];
    const summary = input.summary ?? existingIntel.summary ?? '';

    const now = new Date().toISOString();

    // 1. Provision LifeReminder if due date or renewal date exists
    let createdReminder = null;
    if (!alreadyApproved && input.createReminder !== false) {
      const targetDate = dueDate || renewalDate || expirationDate;
      if (targetDate) {
        const parsedDate = new Date(targetDate);
        if (!Number.isFinite(parsedDate.getTime())) {
          throw new ProcessingConflictError('Choose a valid reminder date before approving');
        }
        const isDue = Boolean(dueDate);
        const reminderTitle = isDue
          ? `Pay ${issuer || vendor || 'Bill'}${amount != null ? `: ${formatRecordCurrency(amount, currency)}` : ''}`
          : `${issuer || vendor || 'Document'} ${renewalDate ? 'Renewal' : 'Expiration'}`;

        createdReminder = await tx.lifeReminder.create({
          data: {
            organizationId,
            userId,
            documentId,
            title: reminderTitle,
            description: `${classification} record (${invoiceNumber || policyNumber || document.name})`,
            category: mapClassificationToLifeCategory(classification),
            dueDate: parsedDate,
            reminderLeadDays: 7,
            reminderDate: computeReminderDate(parsedDate, 7),
            reminderChannels: { inApp: true, email: false },
            priority: isDue ? 'HIGH' : 'MEDIUM',
            status: 'UPCOMING',
            extractedMetadata: {
              invoiceNumber,
              policyNumber,
              amount,
              currency,
              issuer,
              vendor,
              approvedAt: now,
            },
          },
        });
      }
    }

    // 2. Provision LifeAsset if insurance, warranty, or valuable asset
    let createdAsset = null;
    if (!alreadyApproved && input.createAsset !== false) {
      if (classification === 'INSURANCE' || classification === 'WARRANTY' || (amount && amount > 500)) {
        const assetName =
          classification === 'INSURANCE'
            ? `${issuer || 'Insurance'} Policy`
            : classification === 'WARRANTY'
            ? `${vendor || issuer || 'Product'} Warranty`
            : `${issuer || vendor || 'Valued'} Purchase`;

        createdAsset = await tx.lifeAsset.create({
          data: {
            organizationId,
            userId,
            name: assetName,
            category: mapClassificationToLifeCategory(classification),
            identifier: policyNumber || invoiceNumber || null,
            estimatedValue: amount || null,
            currency: currency || 'USD',
            metadata: {
              warrantyDuration,
              terms: relevantTerms,
              issuer,
              vendor,
              documentDate,
              documentId,
              approvedAt: now,
            },
          },
        });

      }
    }

    // Build the updated intelligence object
    const updatedIntelligence: ExtractedIntelligence = {
      ...existingIntel,
      classification: {
        value: classification,
        confidence: 1.0,
        sourceText: existingIntel.classification?.sourceText || null,
        isEdited: classification !== existingIntel.classification?.value,
      },
      issuer: {
        value: issuer,
        confidence: 1.0,
        sourceText: existingIntel.issuer?.sourceText || null,
        isEdited: issuer !== existingIntel.issuer?.value,
      },
      vendor: {
        value: vendor,
        confidence: 1.0,
        sourceText: existingIntel.vendor?.sourceText || null,
        isEdited: vendor !== existingIntel.vendor?.value,
      },
      documentDate: {
        value: documentDate,
        confidence: 1.0,
        sourceText: existingIntel.documentDate?.sourceText || null,
        isEdited: documentDate !== existingIntel.documentDate?.value,
      },
      amount: {
        value: amount,
        confidence: 1.0,
        sourceText: existingIntel.amount?.sourceText || null,
        isEdited: amount !== existingIntel.amount?.value,
      },
      currency: {
        value: currency,
        confidence: 1.0,
        sourceText: existingIntel.currency?.sourceText || null,
        isEdited: currency !== existingIntel.currency?.value,
      },
      dueDate: {
        value: dueDate,
        confidence: 1.0,
        sourceText: existingIntel.dueDate?.sourceText || null,
        isEdited: dueDate !== existingIntel.dueDate?.value,
      },
      expirationDate: {
        value: expirationDate,
        confidence: 1.0,
        sourceText: existingIntel.expirationDate?.sourceText || null,
        isEdited: expirationDate !== existingIntel.expirationDate?.value,
      },
      renewalDate: {
        value: renewalDate,
        confidence: 1.0,
        sourceText: existingIntel.renewalDate?.sourceText || null,
        isEdited: renewalDate !== existingIntel.renewalDate?.value,
      },
      warrantyDuration: {
        value: warrantyDuration,
        confidence: 1.0,
        sourceText: existingIntel.warrantyDuration?.sourceText || null,
        isEdited: warrantyDuration !== existingIntel.warrantyDuration?.value,
      },
      invoiceNumber: {
        value: invoiceNumber,
        confidence: 1.0,
        sourceText: existingIntel.invoiceNumber?.sourceText || null,
        isEdited: invoiceNumber !== existingIntel.invoiceNumber?.value,
      },
      policyNumber: {
        value: policyNumber,
        confidence: 1.0,
        sourceText: existingIntel.policyNumber?.sourceText || null,
        isEdited: policyNumber !== existingIntel.policyNumber?.value,
      },
      relevantTerms: {
        value: relevantTerms,
        confidence: 1.0,
        sourceText: existingIntel.relevantTerms?.sourceText || null,
        isEdited: JSON.stringify(relevantTerms) !== JSON.stringify(existingIntel.relevantTerms?.value),
      },
      summary,
      extractionStatus: 'SUCCESS',
      reviewStatus: 'APPROVED',
      reviewedAt: now,
      reviewedBy: userId,
      rejectionReason: null,
      linkedReminderId: createdReminder?.id || existingIntel.linkedReminderId || null,
      linkedReminderTitle: createdReminder?.title || existingIntel.linkedReminderTitle || null,
      linkedAssetId: createdAsset?.id || existingIntel.linkedAssetId || null,
      linkedAssetName: createdAsset?.name || existingIntel.linkedAssetName || null,
    };

    const updatedDoc = await tx.document.update({
      where: { id: documentId, organizationId, deletedAt: null },
      data: {
        workflowStatus: WorkflowStatus.APPROVED,
        documentType: mapClassificationToDocumentType(classification),
        summary,
        assetId: createdAsset?.id || document.assetId,
        analysis: {
          ...existingAnalysis,
          intelligence: updatedIntelligence,
          intelligenceReview: {
            sourceGeneration,
            reviewedAt: now,
            reviewedBy: userId,
          overriddenFields: [
            ...Object.entries(updatedIntelligence).filter(([field, value]) =>
              Object.hasOwn(input, field) && value && typeof value === 'object' &&
              'isEdited' in value && value.isEdited).map(([field]) => field),
            ...(input.summary !== undefined && input.summary !== existingIntel.summary ? ['summary'] : []),
          ],
          },
        } as Prisma.InputJsonValue,
      },
      include: {
        asset: true,
        lifeReminders: true,
      },
    });

    return {
      success: true,
      alreadyApproved,
      document: updatedDoc,
      intelligence: updatedIntelligence,
      createdReminder,
      createdAsset,
    };
  });
}

/**
 * Reject document intelligence and record reason
 */
export async function rejectDocumentIntelligence(
  documentId: string,
  organizationId: string,
  userId: string,
  reason?: string
) {
  const document = await prisma.document.findFirst({
    where: { id: documentId, organizationId, deletedAt: null },
  });

  if (!document) {
    throw new Error('Document not found or access denied');
  }

  const existingAnalysis =
    document.analysis && typeof document.analysis === 'object'
      ? (document.analysis as Record<string, any>)
      : {};

  const existingIntel: ExtractedIntelligence = existingAnalysis.intelligence || {};
  const now = new Date().toISOString();

  const updatedIntelligence: ExtractedIntelligence = {
    ...existingIntel,
    reviewStatus: 'REJECTED',
    reviewedAt: now,
    reviewedBy: userId,
    rejectionReason: reason || 'Rejected by user',
  };

  const updatedDoc = await prisma.document.update({
    where: { id: documentId },
    data: {
      workflowStatus: WorkflowStatus.REJECTED,
      analysis: {
        ...existingAnalysis,
        intelligence: updatedIntelligence,
      },
    },
  });

  return {
    success: true,
    document: updatedDoc,
    intelligence: updatedIntelligence,
  };
}
