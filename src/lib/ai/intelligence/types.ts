import { z } from 'zod';

/**
 * Supported Lifekeeper document intelligence classification categories
 */
export const DocumentClassificationEnum = z.enum([
  'RECEIPT',
  'INVOICE',
  'BILL',
  'INSURANCE',
  'WARRANTY',
  'CONTRACT',
  'TRAVEL',
  'OTHER',
]);

export type DocumentClassification = z.infer<typeof DocumentClassificationEnum>;

/**
 * A single extracted field containing its value, confidence score, source reference, and edit flag.
 */
export interface ExtractedField<T> {
  value: T;
  confidence: number; // 0.0 to 1.0
  sourceText: string | null; // snippet/quote from original document
  isEdited?: boolean;
}

const createExtractedFieldSchema = <T extends z.ZodTypeAny>(valueSchema: T) =>
  z.object({
    value: valueSchema,
    confidence: z.number().min(0).max(1),
    sourceText: z.string().nullable(),
    isEdited: z.boolean().optional(),
  });

/**
 * Schema for all structured fields extracted from documents
 */
export const ExtractedIntelligenceSchema = z.object({
  classification: createExtractedFieldSchema(DocumentClassificationEnum),
  issuer: createExtractedFieldSchema(z.string().nullable()),
  vendor: createExtractedFieldSchema(z.string().nullable()),
  documentDate: createExtractedFieldSchema(z.string().nullable()), // ISO format YYYY-MM-DD
  amount: createExtractedFieldSchema(z.number().nullable()),
  currency: createExtractedFieldSchema(z.string().nullable()), // e.g. "USD", "EUR"
  dueDate: createExtractedFieldSchema(z.string().nullable()), // ISO format YYYY-MM-DD
  expirationDate: createExtractedFieldSchema(z.string().nullable()), // ISO format YYYY-MM-DD
  renewalDate: createExtractedFieldSchema(z.string().nullable()), // ISO format YYYY-MM-DD
  warrantyDuration: createExtractedFieldSchema(z.string().nullable()), // e.g. "2 years"
  invoiceNumber: createExtractedFieldSchema(z.string().nullable()),
  policyNumber: createExtractedFieldSchema(z.string().nullable()),
  relevantTerms: createExtractedFieldSchema(z.array(z.string())),

  // High-level document summary
  summary: z.string(),

  // Extraction metadata
  extractionStatus: z.enum(['SUCCESS', 'PARTIAL', 'FAILED']),
  extractionError: z.string().nullable().optional(),
  extractedAt: z.string(),
  modelUsed: z.string(),

  // Review & Approval state
  reviewStatus: z.enum(['PENDING', 'APPROVED', 'REJECTED']).default('PENDING'),
  reviewedAt: z.string().nullable().optional(),
  reviewedBy: z.string().nullable().optional(),
  rejectionReason: z.string().nullable().optional(),

  // Linked Lifekeeper Personal Records created upon approval / conversion
  linkedReminderId: z.string().nullable().optional(),
  linkedAssetId: z.string().nullable().optional(),
  linkedReminderTitle: z.string().nullable().optional(),
  linkedAssetName: z.string().nullable().optional(),
  linkedRecords: z
    .array(
      z.object({
        type: z.enum(['SUBSCRIPTION', 'BILL', 'WARRANTY', 'ASSET', 'IMPORTANT_DATE']),
        id: z.string(),
        title: z.string(),
        href: z.string(),
        createdAt: z.string().optional(),
      })
    )
    .optional(),
});

export type ExtractedIntelligence = z.infer<typeof ExtractedIntelligenceSchema>;

/**
 * Input payload sent when user approves and edits document intelligence
 */
export const ApproveIntelligenceSchema = z.object({
  previousReview: z.string().datetime().nullable().optional(),
  sourceGeneration: z.string().min(1).max(200).optional(),
  classification: DocumentClassificationEnum.optional(),
  issuer: z.string().nullable().optional(),
  vendor: z.string().nullable().optional(),
  documentDate: z.iso.date().nullable().optional(),
  amount: z.number().nonnegative().nullable().optional(),
  currency: z.string().trim().regex(/^[a-z]{3}$/i).toUpperCase().nullable().optional(),
  dueDate: z.iso.date().nullable().optional(),
  expirationDate: z.iso.date().nullable().optional(),
  renewalDate: z.iso.date().nullable().optional(),
  warrantyDuration: z.string().nullable().optional(),
  invoiceNumber: z.string().nullable().optional(),
  policyNumber: z.string().nullable().optional(),
  relevantTerms: z.array(z.string()).optional(),
  summary: z.string().optional(),
  createReminder: z.boolean().default(true),
  createAsset: z.boolean().default(true),
});

export type ApproveIntelligenceInput = z.infer<typeof ApproveIntelligenceSchema>;

/**
 * Input payload for rejecting document intelligence
 */
export const RejectIntelligenceSchema = z.object({
  reason: z.string().max(500).optional(),
});

export type RejectIntelligenceInput = z.infer<typeof RejectIntelligenceSchema>;
