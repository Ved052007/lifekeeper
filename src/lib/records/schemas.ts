import { z } from 'zod';
import type { ExtractedIntelligence } from '@/lib/ai/intelligence/types';

export const BillingFrequencyEnum = z.enum([
  'WEEKLY',
  'BIWEEKLY',
  'MONTHLY',
  'QUARTERLY',
  'SEMI_ANNUAL',
  'ANNUAL',
  'ONE_TIME',
]);
export type BillingFrequency = z.infer<typeof BillingFrequencyEnum>;

export const PersonalSubscriptionStatusEnum = z.enum([
  'ACTIVE',
  'TRIAL',
  'PAUSED',
  'CANCELLED',
  'EXPIRED',
]);
export type PersonalSubscriptionStatus = z.infer<typeof PersonalSubscriptionStatusEnum>;

export const BillPaymentStatusEnum = z.enum([
  'UPCOMING',
  'DUE_SOON',
  'PAID',
  'OVERDUE',
  'CANCELLED',
]);
export type BillPaymentStatus = z.infer<typeof BillPaymentStatusEnum>;

export const LifeCategoryEnum = z.enum([
  'INSURANCE',
  'HEALTH_MEDICAL',
  'LEGAL_ESTATE',
  'TAXES_FINANCE',
  'FAMILY_IDENTITY',
  'PROPERTY_VEHICLE',
  'RECEIPTS_WARRANTIES',
  'EMPLOYMENT_CAREER',
  'PERSONAL',
]);
export type LifeCategoryValue = z.infer<typeof LifeCategoryEnum>;

export const ReminderStatusEnum = z.enum([
  'UPCOMING',
  'DUE_SOON',
  'OVERDUE',
  'COMPLETED',
  'DISMISSED',
]);
export type ReminderStatusValue = z.infer<typeof ReminderStatusEnum>;

export const ReminderPriorityEnum = z.enum([
  'LOW',
  'MEDIUM',
  'HIGH',
  'CRITICAL',
]);
export type ReminderPriorityValue = z.infer<typeof ReminderPriorityEnum>;

export const RecordTargetTypeEnum = z.enum([
  'SUBSCRIPTION',
  'BILL',
  'WARRANTY',
  'ASSET',
  'IMPORTANT_DATE',
]);
export type RecordTargetType = z.infer<typeof RecordTargetTypeEnum>;

// Validate calendar components before Date can normalize February 30 to March.
const requiredDateString = z.string().trim()
  .pipe(z.union([z.iso.date(), z.iso.datetime({ offset: true })]))
  .transform(value => new Date(value));
const optionalDateString = z.union([
  requiredDateString, z.string().trim().length(0).transform(() => null),
]).nullable().optional();

const optionalTrimmedString = z
  .string()
  .trim()
  .nullable()
  .optional()
  .transform((v) => {
    if (v === undefined) return undefined;
    return v && v.length > 0 ? v : null;
  });

const currencyCode = z.string().trim().regex(/^[a-z]{3}$/i, 'Use a three-letter currency code').toUpperCase();
// Coercing null, whitespace or false with Number() would invent a zero charge.
const recordAmount = z.union([
  z.number(),
  z.string().trim().regex(/^(?:\d+(?:\.\d*)?|\.\d+)$/, 'Enter a decimal amount').transform(Number),
]).pipe(z.number().finite().min(0));

// =============================================================================
// A. SUBSCRIPTIONS
// =============================================================================
export const CreateSubscriptionSchema = z.object({
  name: z.string().trim().min(1, 'Subscription name is required').max(160),
  provider: z.string().trim().min(1, 'Provider is required').max(160),
  price: recordAmount,
  currency: currencyCode,
  billingFrequency: BillingFrequencyEnum.default('MONTHLY'),
  nextPaymentDate: optionalDateString,
  startDate: optionalDateString,
  status: PersonalSubscriptionStatusEnum.default('ACTIVE'),
  notes: optionalTrimmedString,
  documentIds: z.array(z.string().min(1)).optional().default([]),
});

export const UpdateSubscriptionSchema = z.object({
  name: z.string().trim().min(1).max(160).optional(),
  provider: z.string().trim().min(1).max(160).optional(),
  price: recordAmount.optional(),
  currency: currencyCode.optional(),
  billingFrequency: BillingFrequencyEnum.optional(),
  nextPaymentDate: optionalDateString,
  startDate: optionalDateString,
  status: PersonalSubscriptionStatusEnum.optional(),
  notes: optionalTrimmedString,
  documentIds: z.array(z.string().min(1)).optional(),
});

// =============================================================================
// B. BILLS
// =============================================================================
function consistentPayment(data: { paymentStatus?: string; paidAt?: Date | null }) {
  if (data.paidAt === undefined) return true;
  if (data.paidAt === null) return data.paymentStatus !== 'PAID';
  return data.paymentStatus === 'PAID';
}

const paymentIssue = { path: ['paidAt'], message: 'A payment date requires PAID status. Omit the date to mark paid now.' };

export const CreateBillSchema = z.object({
  provider: z.string().trim().min(1, 'Provider is required').max(160),
  amount: recordAmount,
  currency: currencyCode,
  dueDate: requiredDateString,
  billingFrequency: BillingFrequencyEnum.default('MONTHLY'),
  paymentStatus: BillPaymentStatusEnum.default('UPCOMING'),
  paidAt: optionalDateString,
  notes: optionalTrimmedString,
  documentIds: z.array(z.string().min(1)).optional().default([]),
}).refine(consistentPayment, paymentIssue);

const billUpdateFields = z.object({
  provider: z.string().trim().min(1).max(160).optional(),
  amount: recordAmount.optional(),
  currency: currencyCode.optional(),
  dueDate: requiredDateString.optional(),
  billingFrequency: BillingFrequencyEnum.optional(),
  paymentStatus: BillPaymentStatusEnum.optional(),
  paidAt: optionalDateString,
  notes: optionalTrimmedString,
  documentIds: z.array(z.string().min(1)).optional(),
});
export const UpdateBillSchema = billUpdateFields.refine(consistentPayment, paymentIssue);
export const AssistantBillUpdateSchema = billUpdateFields.omit({ documentIds: true }).strict()
  .refine(consistentPayment, paymentIssue);

// =============================================================================
// C. WARRANTIES
// =============================================================================
export const CreateWarrantySchema = z.object({
  product: z.string().trim().min(1, 'Product name is required').max(180),
  manufacturer: optionalTrimmedString,
  purchaseDate: optionalDateString,
  warrantyDuration: optionalTrimmedString,
  expirationDate: optionalDateString,
  receiptDocumentId: optionalTrimmedString,
  notes: optionalTrimmedString,
});

export const UpdateWarrantySchema = z.object({
  product: z.string().trim().min(1).max(180).optional(),
  manufacturer: optionalTrimmedString,
  purchaseDate: optionalDateString,
  warrantyDuration: optionalTrimmedString,
  expirationDate: optionalDateString,
  receiptDocumentId: optionalTrimmedString,
  notes: optionalTrimmedString,
});

// =============================================================================
// D. ASSETS
// =============================================================================
export const CreateAssetSchema = z.object({
  name: z.string().trim().min(1, 'Item name is required').max(180),
  category: LifeCategoryEnum.default('PROPERTY_VEHICLE'),
  description: optionalTrimmedString,
  identifier: optionalTrimmedString,
  purchaseDate: optionalDateString,
  purchasePrice: recordAmount.nullable().optional(),
  estimatedValue: recordAmount.nullable().optional(),
  currency: currencyCode,
  warrantyId: optionalTrimmedString,
  receiptDocumentId: optionalTrimmedString,
  notes: optionalTrimmedString,
});

export const UpdateAssetSchema = z.object({
  name: z.string().trim().min(1).max(180).optional(),
  category: LifeCategoryEnum.optional(),
  description: optionalTrimmedString,
  identifier: optionalTrimmedString,
  purchaseDate: optionalDateString,
  purchasePrice: recordAmount.nullable().optional(),
  estimatedValue: recordAmount.nullable().optional(),
  currency: currencyCode.optional(),
  warrantyId: optionalTrimmedString,
  receiptDocumentId: optionalTrimmedString,
  notes: optionalTrimmedString,
});

// =============================================================================
// E. IMPORTANT DATES (LifeReminder)
// =============================================================================
export const ReminderChannelsSchema = z
  .object({
    inApp: z.boolean().default(true),
    email: z.boolean().default(false),
  })
  .default({ inApp: true, email: false });

export const CreateImportantDateSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200),
  dueDate: requiredDateString,
  description: optionalTrimmedString,
  category: LifeCategoryEnum.default('PERSONAL'),
  status: ReminderStatusEnum.default('UPCOMING'),
  priority: ReminderPriorityEnum.default('MEDIUM'),
  reminderLeadDays: z.coerce.number().int().min(0).max(365).default(7),
  isRecurring: z.boolean().default(false),
  recurrenceRule: optionalTrimmedString,
  reminderChannels: ReminderChannelsSchema.optional(),
  documentId: optionalTrimmedString,
  assetId: optionalTrimmedString,
  subscriptionId: optionalTrimmedString,
  billId: optionalTrimmedString,
  warrantyId: optionalTrimmedString,
});

export const UpdateImportantDateSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  dueDate: requiredDateString.optional(),
  description: optionalTrimmedString,
  category: LifeCategoryEnum.optional(),
  status: ReminderStatusEnum.optional(),
  priority: ReminderPriorityEnum.optional(),
  reminderLeadDays: z.coerce.number().int().min(0).max(365).optional(),
  isRecurring: z.boolean().optional(),
  recurrenceRule: optionalTrimmedString,
  // Create defaults must never overwrite omitted preferences during an edit.
  reminderChannels: z.strictObject({
    inApp: z.boolean().optional(),
    email: z.boolean().optional(),
  }).refine(channels => Object.keys(channels).length > 0, 'Choose a channel to update').optional(),
  documentId: optionalTrimmedString,
  assetId: optionalTrimmedString,
  subscriptionId: optionalTrimmedString,
  billId: optionalTrimmedString,
  warrantyId: optionalTrimmedString,
});

// =============================================================================
// DOCUMENT INTELLIGENCE -> PERSONAL RECORD CONVERSION
// =============================================================================
export const ConvertDocumentToRecordSchema = z.discriminatedUnion('recordType', [
  z.object({
    recordType: z.literal('SUBSCRIPTION'),
    data: CreateSubscriptionSchema,
    createImportantDate: z.boolean().optional().default(true),
  }),
  z.object({
    recordType: z.literal('BILL'),
    data: CreateBillSchema,
    createImportantDate: z.boolean().optional().default(true),
  }),
  z.object({
    recordType: z.literal('WARRANTY'),
    data: CreateWarrantySchema,
    createImportantDate: z.boolean().optional().default(true),
  }),
  z.object({
    recordType: z.literal('ASSET'),
    data: CreateAssetSchema,
    createLinkedWarranty: z.boolean().optional().default(false),
    warrantyData: CreateWarrantySchema.optional(),
    createImportantDate: z.boolean().optional().default(false),
  }),
  z.object({
    recordType: z.literal('IMPORTANT_DATE'),
    data: CreateImportantDateSchema,
  }),
]);

export type ConvertDocumentToRecordInput = z.infer<typeof ConvertDocumentToRecordSchema>;

// =============================================================================
// PURE DOMAIN UTILITIES (Unit-tested)
// =============================================================================

export { formatRecordCurrency, normalizeMonthlyCost } from './spending';

/**
 * Deterministically compute warranty expiration date from purchaseDate + duration text
 * (e.g. "2 years", "18 months", "90 days").
 */
export function computeWarrantyExpiration(
  purchaseDateInput?: string | Date | null,
  warrantyDuration?: string | null
): Date | null {
  if (!purchaseDateInput || !warrantyDuration) return null;
  const base =
    purchaseDateInput instanceof Date ? new Date(purchaseDateInput.getTime()) : new Date(purchaseDateInput);
  if (isNaN(base.getTime())) return null;

  const match = warrantyDuration
    .toLowerCase()
    .match(/(\d+)\s*(year|yr|month|mo|day|week|wk)s?/i);
  if (!match) return null;

  const qty = parseInt(match[1], 10);
  const unit = match[2].toLowerCase();
  if (!Number.isFinite(qty) || qty <= 0) return null;

  const result = new Date(base.getTime());
  if (unit.startsWith('year') || unit === 'yr') {
    result.setUTCFullYear(result.getUTCFullYear() + qty);
  } else if (unit.startsWith('month') || unit === 'mo') {
    result.setUTCMonth(result.getUTCMonth() + qty);
  } else if (unit.startsWith('week') || unit === 'wk') {
    result.setUTCDate(result.getUTCDate() + qty * 7);
  } else if (unit.startsWith('day')) {
    result.setUTCDate(result.getUTCDate() + qty);
  }
  return result;
}

/**
 * Compute reminder notification date given dueDate and lead days.
 */
export function computeReminderDate(dueDate: Date, leadDays: number): Date {
  const safeLead = Math.max(0, Math.min(365, Math.floor(leadDays)));
  return new Date(dueDate.getTime() - safeLead * 24 * 60 * 60 * 1000);
}

/**
 * Suggest the best Personal Record target type from an approved document's classification.
 */
export function suggestRecordTypeForDocument(intelligence?: ExtractedIntelligence | null): RecordTargetType {
  const cls = intelligence?.classification?.value;
  if (cls === 'WARRANTY') return 'WARRANTY';
  if (cls === 'BILL') return 'BILL';
  if (cls === 'RECEIPT') return 'ASSET';
  if (cls === 'INVOICE') {
    if (intelligence?.renewalDate?.value) return 'SUBSCRIPTION';
    return 'BILL';
  }
  if (cls === 'INSURANCE' || cls === 'CONTRACT' || cls === 'TRAVEL') return 'IMPORTANT_DATE';
  return 'IMPORTANT_DATE';
}

/**
 * Build a pre-filled form draft from an approved document's ExtractedIntelligence.
 * Pure function — never mutates DB; always requires explicit user approval/submission.
 */
export function buildRecordDraftFromIntelligence(
  doc: { id: string; name: string },
  intelligence: Partial<ExtractedIntelligence> | null | undefined,
  targetType: RecordTargetType
): Record<string, any> {
  const issuer = intelligence?.issuer?.value || intelligence?.vendor?.value || '';
  const vendor = intelligence?.vendor?.value || intelligence?.issuer?.value || '';
  const cleanDocName = doc.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
  const amount = intelligence?.amount?.value ?? '';
  const currency = intelligence?.currency?.value || '';
  const documentDate = intelligence?.documentDate?.value || '';
  const dueDate = intelligence?.dueDate?.value || intelligence?.renewalDate?.value || '';
  const expirationDate = intelligence?.expirationDate?.value || '';
  const renewalDate = intelligence?.renewalDate?.value || '';
  const warrantyDuration = intelligence?.warrantyDuration?.value || '';
  const terms = intelligence?.relevantTerms?.value || [];
  const summary = intelligence?.summary || '';
  const noteLines = [
    summary,
    intelligence?.invoiceNumber?.value ? `Invoice #: ${intelligence.invoiceNumber.value}` : '',
    intelligence?.policyNumber?.value ? `Policy #: ${intelligence.policyNumber.value}` : '',
    terms.length > 0 ? `Terms: ${terms.join('; ')}` : '',
  ].filter(Boolean);
  const notes = noteLines.join('\n');

  const computedExpiry =
    expirationDate ||
    (computeWarrantyExpiration(documentDate, warrantyDuration)?.toISOString().split('T')[0] ?? '');

  switch (targetType) {
    case 'SUBSCRIPTION':
      return {
        name: issuer || cleanDocName || 'Subscription',
        provider: vendor || issuer || 'Provider',
        price: amount,
        currency,
        billingFrequency: renewalDate ? 'ANNUAL' : 'MONTHLY',
        nextPaymentDate: renewalDate || dueDate || '',
        startDate: documentDate || '',
        status: 'ACTIVE',
        notes,
        documentIds: [doc.id],
      };

    case 'BILL':
      return {
        provider: issuer || vendor || cleanDocName || 'Provider',
        amount,
        currency,
        dueDate: dueDate || documentDate || new Date().toISOString().split('T')[0],
        billingFrequency: 'MONTHLY',
        paymentStatus: 'UPCOMING',
        notes,
        documentIds: [doc.id],
      };

    case 'WARRANTY':
      return {
        product: cleanDocName || vendor || issuer || 'Covered Product',
        manufacturer: issuer || vendor || '',
        purchaseDate: documentDate || '',
        warrantyDuration: warrantyDuration || '',
        expirationDate: computedExpiry,
        receiptDocumentId: doc.id,
        notes,
      };

    case 'ASSET':
      return {
        name: cleanDocName || vendor || issuer || 'Personal Asset',
        category: intelligence?.classification?.value === 'INSURANCE'
          ? 'INSURANCE'
          : intelligence?.classification?.value === 'RECEIPT' || intelligence?.classification?.value === 'WARRANTY'
          ? 'RECEIPTS_WARRANTIES'
          : 'PROPERTY_VEHICLE',
        purchaseDate: documentDate || '',
        purchasePrice: amount,
        currency,
        identifier: intelligence?.policyNumber?.value || intelligence?.invoiceNumber?.value || '',
        receiptDocumentId: doc.id,
        warrantyId: '',
        notes,
        createLinkedWarranty: Boolean(warrantyDuration || expirationDate),
        warrantyDuration: warrantyDuration || '',
        warrantyExpirationDate: computedExpiry,
      };

    case 'IMPORTANT_DATE':
    default: {
      const targetDate =
        dueDate || renewalDate || expirationDate || documentDate || new Date().toISOString().split('T')[0];
      const titlePrefix = dueDate
        ? `Pay ${issuer || vendor || cleanDocName}`
        : renewalDate
        ? `${issuer || vendor || cleanDocName} Renewal`
        : expirationDate
        ? `${issuer || vendor || cleanDocName} Expiration`
        : cleanDocName || 'Important Date';
      return {
        title: titlePrefix,
        dueDate: targetDate,
        description: notes,
        category:
          intelligence?.classification?.value === 'INSURANCE'
            ? 'INSURANCE'
            : intelligence?.classification?.value === 'BILL' || intelligence?.classification?.value === 'INVOICE'
            ? 'TAXES_FINANCE'
            : intelligence?.classification?.value === 'WARRANTY' || intelligence?.classification?.value === 'RECEIPT'
            ? 'RECEIPTS_WARRANTIES'
            : 'PERSONAL',
        status: 'UPCOMING',
        priority: dueDate ? 'HIGH' : 'MEDIUM',
        reminderLeadDays: 7,
        isRecurring: Boolean(renewalDate),
        recurrenceRule: renewalDate ? 'ANNUAL' : '',
        documentId: doc.id,
      };
    }
  }
}

export function parsePaginationParams(searchParams: URLSearchParams) {
  const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '20', 10) || 20));
  const search = (searchParams.get('search') || '').trim();
  const sortOrder = searchParams.get('sortOrder') === 'asc' ? 'asc' : 'desc';
  const sortBy = (searchParams.get('sortBy') || '').trim();
  return { page, limit, skip: (page - 1) * limit, search, sortBy, sortOrder } as const;
}
