import { alertReached, deadlineLabel, deadlineFilter, deadlinePassed } from '@/lib/reminders/calendar';
/**
 * Lifekeeper AI Life Assistant - Safe AI Tools Engine
 *
 * Implements grounded, secure tool execution with strict multi-tenant isolation,
 * argument validation, and two-phase user confirmation for modifications.
 */

import { inactivePaymentLinks, inactivePaymentDays, actionableReminders, deadlineId, documentReminderFields, documentReminderIndex, deadlineDay as parseLooseCalendarDate } from '@/lib/reminders/deadlines';
import { activeEvidence } from '@/lib/documents/policy-versions';
import { evidenceStatus, loadCurrentEvidence } from '@/lib/documents/vault-evidence-source';
import { jsonObject } from '@/lib/documents/processing-state';
import { searchVault } from './search';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { mapClassificationToLifeCategory } from '@/lib/ai/intelligence/approval-service';
import type { DocumentClassification } from '@/lib/ai/intelligence/types';
import { expiryDateTerms } from '@/lib/documents/recorded-terms';
import type {
  RecordCitation,
  RecordType,
  SearchDocumentsArgs,
  SearchRecordsArgs,
  GetUpcomingRemindersArgs,
  CalculateSubscriptionSpendingArgs,
  SuggestReminderArgs,
} from './types';
import { formatRecordCurrency, normalizeMonthlyCost, recurringSpend, recurringWhere } from '@/lib/records/spending';
import { type LifeCategoryValue } from '@/lib/records/schemas';

export interface AssistantSecurityContext {
  organizationId: string;
  userId: string;
  role?: string;
  timeZone?: string | null;
}

// ============================================================================
// Guardrails & Prohibited Operations Check
// ============================================================================

export const FORBIDDEN_OPERATIONS = [
  'delete_document',
  'delete_record',
  'delete_subscription',
  'delete_warranty',
  'delete_asset',
  'delete_reminder',
  'make_payment',
  'cancel_subscription',
  'modify_critical_identity',
] as const;

export function checkForbiddenOperation(action: string): { isForbidden: boolean; reason?: string } {
  const normalized = action.trim().toLowerCase();
  // Read-only questions and reminder titles can mention a payment or cancellation.
  // Actual writes still require an allowlisted, server-persisted intent.
  if (/^(?:what|where|when|which|why|how (?:much|many)|show|list|find|remind me to)\b/.test(normalized) &&
    !/\b(?:then|and|please)\s+(?:pay|cancel|delete|transfer|remove)\b/.test(normalized)) return { isForbidden: false };
  if (
    normalized.includes('delete') ||
    normalized.includes('remove') ||
    normalized.includes('destroy') ||
    normalized.includes('erase') ||
    normalized.includes('purge')
  ) {
    return {
      isForbidden: true,
      reason: 'For security and data integrity, the AI Assistant cannot delete documents or records. Please perform deletions directly in the Document Vault or Personal Records module.',
    };
  }
  if (
    normalized.includes('pay') ||
    normalized.includes('payment') ||
    normalized.includes('charge') ||
    normalized.includes('wire') ||
    normalized.includes('transfer')
  ) {
    return {
      isForbidden: true,
      reason: 'The AI Assistant cannot initiate or authorize financial payments. You can review due dates and mark bills as paid in the Personal Records module.',
    };
  }
  if (
    normalized.includes('cancel') ||
    normalized.includes('terminate_subscription') ||
    normalized.includes('unsubscribe')
  ) {
    return {
      isForbidden: true,
      reason: 'The AI Assistant cannot contact third-party providers to cancel subscriptions. You can manage or update subscription records in your Personal Records tab.',
    };
  }
  return { isForbidden: false };
}

// ============================================================================
// Zod Schemas for Tool Validation
// ============================================================================

export const searchDocumentsSchema = z.object({
  query: z.string().trim().min(1).max(10000),
  limit: z.number().int().min(1).max(25).optional().default(10),
  category: z.string().optional(),
});

export const searchRecordsSchema = z.object({
  type: z.enum(['all', 'subscription', 'bill', 'warranty', 'asset', 'reminder', 'important_date']).optional().default('all'),
  query: z.string().optional().default(''),
  limit: z.number().int().min(1).max(50).optional().default(15),
});

export const getUpcomingRemindersSchema = z.object({
  daysAhead: z.number().int().min(1).max(365).optional().default(30),
  status: z.enum(['all', 'UPCOMING', 'SNOOZED', 'OVERDUE', 'COMPLETED', 'DISMISSED']).optional().default('all'),
});

export const calculateSubscriptionSpendingSchema = z.object({
  currency: z.string().trim().regex(/^[a-z]{3}$/i).toUpperCase().optional(),
});

export const suggestReminderSchema = z.object({
  title: z.string().min(1).max(200),
  dueDate: z.string().min(1),
  category: z.string().optional().default('PERSONAL'),
  priority: z.string().optional().default('MEDIUM'),
  notes: z.string().optional(),
  relatedRecordType: z.enum(['subscription', 'bill', 'warranty', 'asset', 'reminder', 'important_date']).optional(),
  relatedRecordId: z.string().optional(),
});

// ============================================================================
// Tool Implementation 1: search_documents
// ============================================================================

const SEARCH_STOP_WORDS = new Set([
  'how', 'many', 'are', 'there', 'what', 'which', 'who', 'where', 'when', 'why',
  'all', 'any', 'our', 'the', 'and', 'for', 'with', 'from', 'this', 'that', 'these',
  'those', 'have', 'has', 'had', 'did', 'does', 'can', 'could', 'would', 'should',
  'you', 'your', 'tell', 'show', 'list', 'find', 'check', 'count', 'give', 'please',
  'uploaded', 'upload', 'vault', 'documents', 'document', 'files', 'file', 'records',
  'record', 'one', 'ones', 'much', 'about', 'into', 'currently', 'non', 'existent',
]);

const TERM_SYNONYMS: Record<string, string[]> = {
  subscriptions: ['subscription', 'recurring', 'membership'],
  subscription: ['recurring', 'membership'],
  warranties: ['warranty'],
  policies: ['policy'],
  invoices: ['invoice'],
  receipts: ['receipt'],
  bills: ['bill'],
  taxes: ['tax'],
  statements: ['statement'],
};

export function extractSearchTerms(rawQuery: string): string[] {
  const tokens = rawQuery.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2);
  const terms = new Set<string>();

  for (const token of tokens) {
    if (SEARCH_STOP_WORDS.has(token)) continue;
    terms.add(token);
    if (TERM_SYNONYMS[token]) {
      for (const alt of TERM_SYNONYMS[token]) terms.add(alt);
    } else if (token.length > 4 && token.endsWith('ies')) {
      terms.add(`${token.slice(0, -3)}y`);
    } else if (token.length > 4 && token.endsWith('s') && !token.endsWith('ss')) {
      terms.add(token.slice(0, -1));
    }
  }
  return Array.from(terms).slice(0, 12);
}

function readIntelField(intel: Record<string, any> | undefined, field: string): unknown {
  const entry = intel?.[field];
  if (entry && typeof entry === 'object' && 'value' in entry) {
    return (entry as { value?: unknown }).value ?? null;
  }
  return entry ?? null;
}

export interface ResolvedFolderScope {
  folderId: string | null | undefined;
  scopeLabel: string;
  isScoped: boolean;
  searchQuery: string;
}

// Strip only the location span. "Root" can also be a topic, as in
// "Find root canal coverage in Vault Root".
const rootLocation = /\b(?:(?:in|from|within|under)\s+(?:(?:the|my|all)\s+)?)?(?:vault\s+roots?(?:\s+folder)?|root\s+(?:vault|folder|documents?))\b|\b(?:in|from)\s+(?:(?:the|my)\s+)?root(?=\s*(?:$|[,.?!:;]))/i;

function scopedQuery(query: string, location: RegExpExecArray, folderId: string | null, scopeLabel: string): ResolvedFolderScope {
  const before = query.slice(0, location.index).trimEnd();
  const after = query.slice(location.index + location[0].length).replace(/^\s*[:,]?\s*/, '');
  const searchQuery = [before, after].filter(Boolean).join(' ');
  if (/\bfolder\b/i.test(searchQuery) || rootLocation.test(searchQuery)) {
    throw new Error('Multiple folder locations');
  }
  return { folderId, scopeLabel, isScoped: true, searchQuery };
}

export async function resolveRequestedFolderScope(
  query: string,
  context: AssistantSecurityContext
): Promise<ResolvedFolderScope> {
  const root = rootLocation.exec(query);
  if (root) return scopedQuery(query, root, null, 'Vault Root');

  if (/\bfolder\b/i.test(query)) {
    const folders = await prisma.folder.findMany({
      where: { organizationId: context.organizationId, deletedAt: null },
      select: { id: true, name: true },
    });
    const matched = folders.flatMap(folder => {
      const name = folder.name.trim();
      if (!name) return [];
      const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const label = '["“‘\']?' + escaped + '["”’\']?';
      const location = new RegExp(
        '(?<![\\p{L}\\p{N}_])(?:(?:in|from|within|under)\\s+)?(?:(?:the|my)\\s+)?' +
        '(?:' + label + '\\s+folder|folder(?:\\s+(?:named|called))?(?:\\s*:\\s*|\\s+)' + label + ')(?![\\p{L}\\p{N}_])',
        'iu'
      ).exec(query);
      return location ? [{ folder, location }] : [];
    });
    if (matched.length !== 1) throw new Error('Folder scope is missing or ambiguous');
    const { folder, location } = matched[0];
    return scopedQuery(query, location, folder.id, folder.name);
  }

  return { folderId: undefined, scopeLabel: 'All Vault Documents', isScoped: false, searchQuery: query };
}

function matchDateNearLabel(text: string, labelPattern: string): string | null {
  const re = new RegExp(
    `(?:${labelPattern})[\\t :]*(?:on|by)?[\\t :]*(\\d{4}-\\d{2}-\\d{2}|\\d{1,2}\\/\\d{1,2}\\/\\d{4}|[A-Za-z]{3,9}\\s+\\d{1,2},?\\s+\\d{4})`,
    'gi'
  );
  let day: string | null = null;
  for (const match of text.matchAll(re)) {
    const candidate = parseLooseCalendarDate(match[1]);
    if (!candidate || (day && candidate !== day)) return null;
    day = candidate;
  }
  return day;
}

export function extractFallbackDatesFromText(text: unknown): {
  dueDate: string | null;
  renewalDate: string | null;
  expirationDate: string | null;
} {
  if (typeof text !== 'string' || !text.trim() || text.startsWith('%PDF-') || text.includes('obj<</')) {
    return { dueDate: null, renewalDate: null, expirationDate: null };
  }
  return {
    dueDate: matchDateNearLabel(text, 'payment\\s+due(?:\\s+date)?|amount\\s+due\\s+(?:on|by)|due\\s+date|due\\s+by|pay\\s+by'),
    renewalDate: matchDateNearLabel(text, 'renewal\\s+date|renews|next\\s+billing(?:\\s+date)?'),
    expirationDate: matchDateNearLabel(text, expiryDateTerms),
  };
}

export async function executeSearchDocuments(
  args: SearchDocumentsArgs & { folderId?: string | null; signal?: AbortSignal; documentId?: string },
  context: AssistantSecurityContext
) {
  const validated = searchDocumentsSchema.parse(args);
  return searchVault(validated.query, context.organizationId, args.folderId, validated.limit, args.signal, args.documentId);
}

export interface VaultCatalogItem {
  id: string;
  name: string;
  folderId: string | null;
  documentType: string;
  classification: string | null;
  vendor: string | null;
  amount: number | null;
  currency: string | null;
  dueDate: string | null;
  expirationDate: string | null;
  renewalDate: string | null;
  summary: string | null;
  excerpt: string;
  processingStatus: string;
  isSubscriptionCandidate: boolean;
  inactiveDays?: ReturnType<typeof inactivePaymentDays>;
}

export interface VaultCatalogResult {
  totalDocuments: number;
  extractedCount: number;
  pendingCount: number;
  failedCount: number;
  scopeLabel?: string;
  items: VaultCatalogItem[];
}

const SUBSCRIPTION_CUE_REGEX =
  /\b(subscri(?:be|ption|ptions)|recurring|membership|monthly\s+plan|annual\s+plan|auto[- ]?renew|saas|streaming|netflix|spotify|hulu|disney\+?|icloud|adobe|chatgpt|openai|claude|dropbox|youtube\s+premium|amazon\s+prime|apple\s+one|gym|hosting|domain\s+renewal)\b/i;

export async function executeVaultCatalog(
  context: AssistantSecurityContext,
  limit = 1000,
  folderId?: string | null,
  scopeLabel = 'All Vault Documents',
  signal?: AbortSignal,
  documentId?: string
): Promise<VaultCatalogResult> {
  const scopeWhere = {
    organizationId: context.organizationId, ...activeEvidence,
    ...(documentId ? { id: documentId } : {}),
    ...(folderId !== undefined ? { folderId } : {}),
  };
  const exactCount = await prisma.document.count({ where: scopeWhere });
  let extractedCount = 0;
  let pendingCount = 0;
  let failedCount = 0;
  const characterBudget = 16_000_000;
  let processedChars = 0;
  const items: VaultCatalogItem[] = [];
  while (items.length < Math.min(limit, exactCount) && processedChars < characterBudget) {
    signal?.throwIfAborted();
    const after = items.at(-1)?.id;
    const docs = await prisma.document.findMany({
      where: { ...scopeWhere, ...(after ? { id: { gt: after } } : {}) },
      select: { id: true, name: true, folderId: true, documentType: true, extractedText: true,
        content: true, tags: true, processing: true, analysis: true, ...inactivePaymentLinks(context.organizationId) },
      take: Math.min(32, limit - items.length, exactCount - items.length), orderBy: { id: 'asc' },
    });
    if (!docs.length) break;
    // Stop before hashing or parsing a document that exceeds the remaining budget.
    const batch = [];
    for (const doc of docs) {
      const length = doc.extractedText?.length ?? 0;
      if (processedChars + length > characterBudget) break;
      processedChars += length;
      batch.push(doc);
    }
    const current = new Set((await loadCurrentEvidence(context.organizationId, batch)).map(s => s.id));
    for (const doc of batch) {
      const procStatus = evidenceStatus(doc);
      const ready = current.has(doc.id) && (procStatus === 'COMPLETED' || procStatus === 'PARTIAL');
      if (ready) extractedCount++;
      else if (['FAILED', 'CANCELLED', 'COMPLETED', 'PARTIAL'].includes(procStatus)) failedCount++;
      else pendingCount++;
      const text = ready ? doc.extractedText : null;
      const intel = ready ? jsonObject(jsonObject(doc.analysis).intelligence) : {};
      const classification = (readIntelField(intel, 'classification') as string | null) ?? null;
      const vendor =
        (readIntelField(intel, 'vendor') as string | null) ??
        (readIntelField(intel, 'issuer') as string | null) ??
        null;
      const rawAmount = readIntelField(intel, 'amount');
      const amount = typeof rawAmount === 'number' ? rawAmount : null;
      const currency = (readIntelField(intel, 'currency') as string | null) ?? null;
      // An approved blank date is an explicit decision. Parsing the old text
      // again would resurface a deadline the reviewer deliberately removed.
      const fallbackDates = extractFallbackDatesFromText(intel.reviewStatus === 'APPROVED' ? null : text);
      const dueDate =
        parseLooseCalendarDate(String(readIntelField(intel, 'dueDate') ?? '')) ?? fallbackDates.dueDate;
      const expirationDate =
        parseLooseCalendarDate(String(readIntelField(intel, 'expirationDate') ?? '')) ??
        fallbackDates.expirationDate;
      const renewalDate =
        parseLooseCalendarDate(String(readIntelField(intel, 'renewalDate') ?? '')) ??
        fallbackDates.renewalDate;
      const terms = Array.isArray(intel?.relevantTerms) ? intel.relevantTerms.join(' ') : '';
      const excerpt = text?.slice(0, 260) ?? '';
      const searchable = [doc.name.replaceAll('_', ' '), doc.tags?.join(' '), terms, text].filter(Boolean).join(' ');

      const isSubscriptionCandidate =
        ready && SUBSCRIPTION_CUE_REGEX.test(searchable) ||
        Boolean(renewalDate && (classification === 'BILL' || classification === 'INVOICE' || classification === 'RECEIPT'));

      items.push({
        id: doc.id,
        name: doc.name,
        folderId: doc.folderId ?? null,
        documentType: doc.documentType || 'OTHER',
        classification,
        vendor,
        amount,
        currency,
        dueDate,
        expirationDate,
        renewalDate,
        summary: null,
        excerpt: excerpt.slice(0, 260),
        processingStatus: procStatus,
        isSubscriptionCandidate,
        inactiveDays: inactivePaymentDays(doc),
      });
    }
    if (batch.length < docs.length) break;
  }

  return {
    totalDocuments: exactCount,
    extractedCount,
    pendingCount,
    failedCount,
    scopeLabel,
    items,
  };
}

export interface DiscoveredReminderCandidate {
  title: string;
  dueDate: string;
  category: LifeCategoryValue;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  documentId: string;
  documentName: string;
  notes: string;
  kind: 'due_date' | 'renewal_date' | 'expiration_date';
}

function mapDocCategoryFallback(docType: string, classification: string | null): LifeCategoryValue {
  if (classification && ['RECEIPT', 'INVOICE', 'BILL', 'INSURANCE', 'WARRANTY', 'CONTRACT', 'TRAVEL', 'OTHER'].includes(classification)) {
    return mapClassificationToLifeCategory(classification as DocumentClassification) as LifeCategoryValue;
  }
  switch (docType) {
    case 'INSURANCE':
    case 'HEALTH_MEDICAL':
    case 'LEGAL_ESTATE':
    case 'TAXES_FINANCE':
    case 'FAMILY_IDENTITY':
    case 'PROPERTY_VEHICLE':
    case 'RECEIPTS_WARRANTIES':
    case 'EMPLOYMENT_CAREER':
      return docType;
    default:
      return 'PERSONAL';
  }
}

export async function discoverDocumentReminderCandidates(
  catalog: VaultCatalogResult,
  context: AssistantSecurityContext,
  query: string
): Promise<{
  candidates: DiscoveredReminderCandidate[];
  skippedExistingCount: number;
}> {
  const billsOnly =
    /\b(bill|bills|due\s*dates?|dues|invoice|invoices|payment)\b/i.test(query) &&
    !/\b(all\s+reminders?|warrant|expir|policy|policies|contract|travel)\b/i.test(query);

  const raw: DiscoveredReminderCandidate[] = [];
  const nowMs = Date.now();
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;

  for (const item of catalog.items) {
    const labelSubject = (item.vendor || item.name.replace(/\.[^/.]+$/, '')).trim();
    const category = mapDocCategoryFallback(item.documentType, item.classification);
    const amountSuffix = item.amount != null && item.currency
      ? ` (${formatRecordCurrency(item.amount, item.currency)})` : '';
    const baseNote = `From "${item.name}"${amountSuffix}${item.summary ? ` — ${item.summary}` : ''}`.slice(0, 1900);

    const pickPriority = (dateStr: string): 'HIGH' | 'MEDIUM' => {
      const ts = new Date(`${dateStr}T00:00:00.000Z`).getTime();
      return ts - nowMs <= sevenDaysMs ? 'HIGH' : 'MEDIUM';
    };

    const isBillLikeDoc =
      item.classification === 'BILL' ||
      item.classification === 'INVOICE' ||
      item.documentType === 'TAXES_FINANCE' ||
      item.isSubscriptionCandidate ||
      Boolean(item.dueDate);

    if (item.dueDate && !item.inactiveDays?.due_date.includes(item.dueDate)) {
      raw.push({
        title: `Pay ${labelSubject}${amountSuffix}`.slice(0, 200),
        dueDate: `${item.dueDate}T00:00:00.000Z`,
        category,
        priority: pickPriority(item.dueDate),
        documentId: item.id,
        documentName: item.name,
        notes: baseNote,
        kind: 'due_date',
      });
    }
    if (item.renewalDate && !item.inactiveDays?.renewal_date.includes(item.renewalDate) && (!billsOnly || isBillLikeDoc)) {
      raw.push({
        title: `Renew ${labelSubject}${amountSuffix}`.slice(0, 200),
        dueDate: `${item.renewalDate}T00:00:00.000Z`,
        category,
        priority: pickPriority(item.renewalDate),
        documentId: item.id,
        documentName: item.name,
        notes: baseNote,
        kind: 'renewal_date',
      });
    }
    if (item.expirationDate && !billsOnly) {
      raw.push({
        title: `${labelSubject} expires`.slice(0, 200),
        dueDate: `${item.expirationDate}T00:00:00.000Z`,
        category,
        priority: pickPriority(item.expirationDate),
        documentId: item.id,
        documentName: item.name,
        notes: baseNote,
        kind: 'expiration_date',
      });
    }
  }

  if (raw.length === 0) {
    return { candidates: [], skippedExistingCount: 0 };
  }

  const existing = await prisma.lifeReminder.findMany({
    where: {
      organizationId: context.organizationId,
      OR: [
        { documentId: { in: [...new Set(raw.map(c => c.documentId))] } },
        { id: { in: raw.map(c => deadlineId(context.organizationId, c.documentId, c.kind, c.dueDate.slice(0, 10))) } },
      ],
    },
    select: documentReminderFields,
  });
  const scheduled = documentReminderIndex(context.organizationId, existing);
  const documents = new Map(catalog.items.map(item => [item.id, item]));
  const existingKeys = new Set(existing.map(row =>
    JSON.stringify([row.documentId, row.dueDate.toISOString().slice(0, 10), row.title])
  ));

  const candidates: DiscoveredReminderCandidate[] = [];
  let skippedExistingCount = 0;
  for (const item of raw) {
    const key = JSON.stringify([item.documentId, item.dueDate.slice(0, 10), item.title]);
    if (existingKeys.has(key) || scheduled(item.documentId, item.kind, item.dueDate.slice(0, 10), documents.get(item.documentId)!)) {
      skippedExistingCount += 1;
      continue;
    }
    existingKeys.add(key);
    candidates.push(item);
  }

  return { candidates: candidates.sort((a, b) => a.dueDate.localeCompare(b.dueDate)), skippedExistingCount };
}

// ============================================================================
// Tool Implementation 2: search_records
// ============================================================================

export async function executeSearchRecords(
  args: SearchRecordsArgs,
  context: AssistantSecurityContext
): Promise<{
  records: Array<{
    type: RecordType;
    id: string;
    title: string;
    subtitle: string;
    details: Record<string, any>;
    url: string;
  }>;
  citations: RecordCitation[];
}> {
  const validated = searchRecordsSchema.parse(args);
  const q = (validated.query || '').trim().toLowerCase();
  const org = context.organizationId;
  const results: Array<{
    type: RecordType;
    id: string;
    title: string;
    subtitle: string;
    details: Record<string, any>;
    url: string;
  }> = [];

  const shouldQuery = (type: RecordType) => validated.type === 'all' || validated.type === type;

  const receiptFields = { id: true, name: true, organizationId: true, deletedAt: true, workflowStatus: true } as const;
  const visibleReceipt = (doc: { id: string; name: string; organizationId: string; deletedAt: Date | null; workflowStatus: string } | null) =>
    doc && doc.organizationId === org && !doc.deletedAt && !['ARCHIVED', 'REJECTED'].includes(doc.workflowStatus)
      ? { id: doc.id, name: doc.name } : null;

  // Run independent record queries concurrently so remote database latency does not stack.
  const [subRows, billRows, warrantyRows, assetRows, reminderRows] = await Promise.all([
    shouldQuery('subscription')
      ? prisma.personalSubscription.findMany({
          where: {
            organizationId: org,
            ...(q
              ? {
                  OR: [
                    { name: { contains: q, mode: 'insensitive' } },
                    { provider: { contains: q, mode: 'insensitive' } },
                    { notes: { contains: q, mode: 'insensitive' } },
                  ],
                }
              : {}),
          },
          include: { documents: { where: { organizationId: org, ...activeEvidence }, select: { id: true, name: true } } },
          take: validated.limit,
          orderBy: { updatedAt: 'desc' },
        })
      : Promise.resolve([]),
    shouldQuery('bill')
      ? prisma.personalBill.findMany({
          where: {
            organizationId: org,
            ...(q
              ? {
                  OR: [
                    { provider: { contains: q, mode: 'insensitive' } },
                    { notes: { contains: q, mode: 'insensitive' } },
                  ],
                }
              : {}),
          },
          include: { documents: { where: { organizationId: org, ...activeEvidence }, select: { id: true, name: true } } },
          take: validated.limit,
          orderBy: { dueDate: 'asc' },
        })
      : Promise.resolve([]),
    shouldQuery('warranty')
      ? prisma.personalWarranty.findMany({
          where: {
            organizationId: org,
            ...(q
              ? {
                  OR: [
                    { product: { contains: q, mode: 'insensitive' } },
                    { manufacturer: { contains: q, mode: 'insensitive' } },
                    { notes: { contains: q, mode: 'insensitive' } },
                  ],
                }
              : {}),
          },
          include: { receiptDocument: { select: receiptFields } },
          take: validated.limit,
          orderBy: { expirationDate: 'asc' },
        })
      : Promise.resolve([]),
    shouldQuery('asset')
      ? prisma.lifeAsset.findMany({
          where: {
            organizationId: org,
            ...(q
              ? {
                  OR: [
                    { name: { contains: q, mode: 'insensitive' } },
                    { description: { contains: q, mode: 'insensitive' } },
                    { identifier: { contains: q, mode: 'insensitive' } },
                    { notes: { contains: q, mode: 'insensitive' } },
                  ],
                }
              : {}),
          },
          include: {
            warranty: { select: { organizationId: true, id: true, expirationDate: true, warrantyDuration: true } },
            receiptDocument: { select: receiptFields },
          },
          take: validated.limit,
          orderBy: { createdAt: 'desc' },
        })
      : Promise.resolve([]),
    shouldQuery('reminder') || shouldQuery('important_date')
      ? prisma.lifeReminder.findMany({
          where: {
            organizationId: org,
            AND: [actionableReminders(new Date())],
            ...(q
              ? {
                  OR: [
                    { title: { contains: q, mode: 'insensitive' } },
                    { description: { contains: q, mode: 'insensitive' } },
                  ],
                }
              : {}),
          },
          take: validated.limit,
          orderBy: { dueDate: 'asc' },
        })
      : Promise.resolve([]),
  ]);

  // 1. Subscriptions
  for (const sub of subRows) {
    results.push({
      type: 'subscription',
      id: sub.id,
      title: sub.name,
      subtitle: `${sub.provider} • ${formatRecordCurrency(sub.price, sub.currency)} / ${sub.billingFrequency.toLowerCase()}`,
      details: {
        provider: sub.provider,
        price: sub.price,
        currency: sub.currency,
        billingFrequency: sub.billingFrequency,
        nextPaymentDate: sub.nextPaymentDate?.toISOString() || null,
        status: sub.status,
        linkedDocuments: sub.documents.map(d => ({ id: d.id, name: d.name })),
      },
      url: `/records?tab=subscriptions&record=${encodeURIComponent(sub.id)}`,
    });
  }

  // 2. Bills
  for (const bill of billRows) {
    results.push({
      type: 'bill',
      id: bill.id,
      title: `${bill.provider} Bill`,
      subtitle: `${formatRecordCurrency(bill.amount, bill.currency)} • Due ${bill.dueDate.toLocaleDateString()}`,
      details: {
        provider: bill.provider,
        amount: bill.amount,
        currency: bill.currency,
        dueDate: bill.dueDate.toISOString(),
        paymentStatus: bill.paymentStatus,
        billingFrequency: bill.billingFrequency,
        paidAt: bill.paidAt?.toISOString() || null,
        linkedDocuments: bill.documents.map(d => ({ id: d.id, name: d.name })),
      },
      url: `/records?tab=bills&record=${encodeURIComponent(bill.id)}`,
    });
  }

  // 3. Warranties
  for (const w of warrantyRows) {
    results.push({
      type: 'warranty',
      id: w.id,
      title: `${w.product} Warranty`,
      subtitle: `${w.manufacturer || 'Manufacturer'} • ${
        w.expirationDate
          ? `Expires ${w.expirationDate.toLocaleDateString()}`
          : w.warrantyDuration || 'Active'
      }`,
      details: {
        product: w.product,
        manufacturer: w.manufacturer,
        purchaseDate: w.purchaseDate?.toISOString() || null,
        warrantyDuration: w.warrantyDuration,
        expirationDate: w.expirationDate?.toISOString() || null,
        receiptDocument: visibleReceipt(w.receiptDocument),
      },
      url: `/records?tab=warranties&record=${encodeURIComponent(w.id)}`,
    });
  }

  // 4. Assets
  for (const a of assetRows) {
    results.push({
      type: 'asset',
      id: a.id,
      title: a.name,
      subtitle: `${a.category} • ${
        a.purchasePrice != null ? formatRecordCurrency(a.purchasePrice, a.currency) : 'Tracked Asset'
      }`,
      details: {
        name: a.name,
        category: a.category,
        identifier: a.identifier,
        purchaseDate: a.purchaseDate?.toISOString() || null,
        purchasePrice: a.purchasePrice,
        warranty: a.warranty?.organizationId === org
          ? {
              id: a.warranty.id,
              expirationDate: a.warranty.expirationDate?.toISOString() || null,
              duration: a.warranty.warrantyDuration,
            }
          : null,
        receiptDocument: visibleReceipt(a.receiptDocument),
      },
      url: `/records?tab=assets&record=${encodeURIComponent(a.id)}`,
    });
  }

  // 5. Reminders & Important Dates
  for (const r of reminderRows) {
    results.push({
      type: 'reminder',
      id: r.id,
      title: r.title,
      subtitle: `${r.category} • Due ${deadlineLabel(r.dueDate, context.timeZone).toISOString().slice(0, 10)}`,
      details: {
        title: r.title,
        category: r.category,
        dueDate: r.dueDate.toISOString(),
        status: r.status,
        priority: r.priority,
        reminderDate: r.reminderDate?.toISOString() || null,
      },
      url: `/reminders?id=${r.id}`,
    });
  }

  const citations: RecordCitation[] = results.map(r => ({
    type: 'record',
    recordType: r.type,
    recordId: r.id,
    title: r.title,
    subtitle: r.subtitle,
    details: r.details,
    url: r.url,
  }));

  return { records: results, citations };
}

// ============================================================================
// Tool Implementation 3: get_upcoming_reminders
// ============================================================================

// Bill due dates are calendar labels. Derive the week from the account's local day.
export async function nextWeekBills(context: AssistantSecurityContext, today: string) {
  const start = new Date(today);
  start.setUTCDate(start.getUTCDate() + 8 - (start.getUTCDay() || 7));
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 7);
  const rows = await prisma.personalBill.findMany({
    where: { organizationId: context.organizationId, paidAt: null,
      paymentStatus: { notIn: ['PAID', 'CANCELLED'] }, dueDate: { gte: start, lt: end } },
    select: { id: true, provider: true, amount: true, currency: true, dueDate: true },
    orderBy: [{ dueDate: 'asc' }, { id: 'asc' }], take: 31,
  });
  const citations: RecordCitation[] = rows.slice(0, 30).map(bill => ({
    type: 'record', recordType: 'bill', recordId: bill.id, title: bill.provider,
    subtitle: bill.dueDate.toISOString().slice(0, 10) + ' · ' + formatRecordCurrency(bill.amount, bill.currency),
    url: '/records?tab=bills&record=' + encodeURIComponent(bill.id),
  }));
  const monday = start.toISOString().slice(0, 10);
  const sunday = new Date(end.getTime() - 1).toISOString().slice(0, 10);
  const reply = ['Unpaid bills in Records for ' + monday + ' through ' + sunday,
    ...citations.map(c => '- ' + c.title + ' · ' + c.subtitle),
    ...(!rows.length ? ['No unpaid bills found for these dates.'] : []),
    ...(rows.length > 30 ? ['Showing the first 30 bills.'] : []),
  ].join('\n');
  return { citations, reply };
}

export async function executeGetUpcomingReminders(
  args: GetUpcomingRemindersArgs,
  context: AssistantSecurityContext
): Promise<{
  reminders: Array<{
    id: string;
    title: string;
    dueDate: string;
    reminderDate: string | null;
    category: string;
    status: string;
    priority: string;
    isOverdue: boolean;
  }>;
  summary: string;
  citations: RecordCitation[];
}> {
  const validated = getUpcomingRemindersSchema.parse(args);
  const now = new Date();
  const futureLimit = new Date(now.getTime() + validated.daysAhead * 24 * 60 * 60 * 1000);

  const history = validated.status === 'COMPLETED' || validated.status === 'DISMISSED' ? validated.status : null;
  const snoozed = validated.status === 'SNOOZED';
  const rows = await prisma.lifeReminder.findMany({
    where: {
      organizationId: context.organizationId,
      ...(history ? { status: history } : actionableReminders(now, snoozed)),
      ...(!history && !snoozed ? {
        AND: validated.status === 'OVERDUE' ? [deadlineFilter(now, true, context.timeZone)] : [
          ...(validated.status === 'UPCOMING' ? [deadlineFilter(now, false, context.timeZone)] : []),
          { dueDate: { lte: futureLimit } },
        ],
      } : {}),
    },
    orderBy: [{ dueDate: 'asc' }, { id: 'asc' }],
    take: 31,
  });
  const items = rows.slice(0, 30);
  const reminders = items.map(r => ({
    id: r.id,
    title: r.title,
    dueDate: r.dueDate.toISOString(),
    reminderDate: r.reminderDate?.toISOString() || null,
    category: r.category,
    status: history ? history : snoozed ? 'SNOOZED' : deadlinePassed(r.dueDate, now, context.timeZone) ? 'OVERDUE' :
      r.reminderDate && alertReached(r.reminderDate, now, context.timeZone) ? 'DUE_SOON' : 'UPCOMING',
    priority: r.priority,
    isOverdue: !history && !snoozed && deadlinePassed(r.dueDate, now, context.timeZone),
  }));

  const citations: RecordCitation[] = items.map((r, index) => ({
    type: 'record',
    recordType: 'reminder',
    recordId: r.id,
    title: r.title,
    subtitle: `Due ${deadlineLabel(r.dueDate, context.timeZone).toISOString().slice(0, 10)} • ${reminders[index].status}`,
    details: { dueDate: r.dueDate, priority: r.priority },
    url: `/reminders?id=${r.id}`,
  }));

  const overdueCount = reminders.filter(r => r.isOverdue).length;
  const upcomingCount = reminders.filter(r => !r.isOverdue && r.status !== 'COMPLETED').length;

  return {
    reminders,
    summary: (rows.length > 30 ? 'Partial results, first 30 only. ' : '') +
      (history || snoozed ? reminders.length + ' ' + validated.status.toLowerCase() + ' reminders.' :
        `${upcomingCount} upcoming in the next ${validated.daysAhead} days, ${overdueCount} overdue.`),
    citations,
  };
}

// ============================================================================
// Tool Implementation 4: calculate_subscription_spending
// ============================================================================

export async function executeCalculateSubscriptionSpending(
  args: CalculateSubscriptionSpendingArgs,
  context: AssistantSecurityContext
) {
  const { currency } = calculateSubscriptionSpendingSchema.parse(args);
  const now = new Date();
  const plans = await prisma.personalSubscription.findMany({
    where: { organizationId: context.organizationId, ...recurringWhere(now) },
    select: {
      id: true, name: true, provider: true, currency: true, price: true, startDate: true,
      nextPaymentDate: true, status: true, billingFrequency: true,
    },
    orderBy: [{ currency: 'asc' }, { price: 'desc' }, { id: 'asc' }],
  });
  const { active, monthly, annual } = recurringSpend(
    plans.filter(plan => !currency || plan.currency.trim().toUpperCase() === currency), now
  );
  const breakdown = active.map(plan => ({
    ...plan, monthlyEquivalent: normalizeMonthlyCost(plan.price, plan.billingFrequency, plan.currency),
  }));

  // Duplicate detection algorithm
  const providerMap: Record<string, typeof breakdown> = Object.create(null);
  for (const item of breakdown) {
    const normProvider = item.provider.trim().toLowerCase();
    if (!providerMap[normProvider]) providerMap[normProvider] = [];
    providerMap[normProvider].push(item);
  }

  const duplicateWarnings: Array<{
    provider: string;
    subscriptions: string[];
    monthly: typeof monthly;
    reason: string;
  }> = [];

  for (const [, items] of Object.entries(providerMap)) {
    if (items.length > 1) {
      duplicateWarnings.push({
        provider: items[0].provider,
        subscriptions: items.map(i => `${i.name} (${formatRecordCurrency(i.price, i.currency)}/${i.billingFrequency.toLowerCase()})`),
        monthly: recurringSpend(items, now).monthly,
        reason: `You have ${items.length} active subscriptions for "${items[0].provider}". Check if one is redundant.`,
      });
    }
  }

  // Bound pairwise name comparisons. Exact provider grouping and totals still use every plan.
  const comparisonCount = Math.min(100, breakdown.length);
  for (let i = 0; i < comparisonCount && duplicateWarnings.length < 25; i++) {
    for (let j = i + 1; j < comparisonCount && duplicateWarnings.length < 25; j++) {
      const a = breakdown[i];
      const b = breakdown[j];
      if (a.provider.toLowerCase() !== b.provider.toLowerCase()) {
        const cleanA = a.name.toLowerCase().replace(/[^a-z0-9]/g, '');
        const cleanB = b.name.toLowerCase().replace(/[^a-z0-9]/g, '');
        if (cleanA && cleanB && (cleanA.includes(cleanB) || cleanB.includes(cleanA))) {
          duplicateWarnings.push({
            provider: `${a.provider} / ${b.provider}`,
            subscriptions: [a.name, b.name],
            monthly: recurringSpend([a, b], now).monthly,
            reason: `Potential overlap between "${a.name}" and "${b.name}".`,
          });
        }
      }
    }
  }

  const citations: RecordCitation[] = active.map(s => ({
    type: 'record',
    recordType: 'subscription',
    recordId: s.id,
    title: s.name,
    subtitle: `${s.provider} • ${formatRecordCurrency(s.price, s.currency)} / ${s.billingFrequency.toLowerCase()}`,
    details: { price: s.price, currency: s.currency, frequency: s.billingFrequency },
    url: `/records?tab=subscriptions&record=${encodeURIComponent(s.id)}`,
  }));

  return {
    monthly, annual,
    totalMonthlySpend: monthly.length === 1 ? monthly[0].amount : null,
    totalAnnualSpend: annual.length === 1 ? annual[0].amount : null,
    currency: monthly.length === 1 ? monthly[0].currency : null,
    activeCount: active.length,
    breakdown: breakdown.slice(0, 100),
    duplicateWarnings: duplicateWarnings.slice(0, 25),
    limited: breakdown.length > comparisonCount || duplicateWarnings.length >= 25,
    citations: citations.slice(0, 100),
  };
}

// ============================================================================
// Tool Implementation 5: suggest_reminder
// ============================================================================

export async function executeSuggestReminder(
  args: SuggestReminderArgs,
  _context: AssistantSecurityContext
): Promise<{
  suggestion: {
    title: string;
    dueDate: string;
    category: string;
    priority: string;
    notes?: string;
    relatedRecordType?: string;
    relatedRecordId?: string;
  };
  message: string;
}> {
  const validated = suggestReminderSchema.parse(args);
  return {
    suggestion: {
      title: validated.title,
      dueDate: validated.dueDate,
      category: validated.category,
      priority: validated.priority,
      notes: validated.notes,
      relatedRecordType: validated.relatedRecordType,
      relatedRecordId: validated.relatedRecordId,
    },
    message: `Suggested reminder "${validated.title}" due on ${deadlineLabel(new Date(validated.dueDate), _context.timeZone).toLocaleDateString(undefined, { timeZone: 'UTC' })}. Ask to create this reminder when ready.`,
  };
}
