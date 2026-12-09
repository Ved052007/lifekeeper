/**
 * Lifekeeper AI Life Assistant - Safe AI Tools Engine
 *
 * Implements grounded, secure tool execution with strict multi-tenant isolation,
 * argument validation, and two-phase user confirmation for modifications.
 */

import { z } from 'zod';
import { prisma } from '@/lib/db';
import { mapClassificationToLifeCategory } from '@/lib/ai/intelligence/approval-service';
import type { DocumentClassification } from '@/lib/ai/intelligence/types';
import { recordedDate, expiryDateTerms } from '@/lib/documents/recorded-terms';
import type {
  DocumentCitation,
  RecordCitation,
  RecordType,
  SearchDocumentsArgs,
  SearchRecordsArgs,
  GetUpcomingRemindersArgs,
  CalculateSubscriptionSpendingArgs,
  SuggestReminderArgs,
} from './types';
import { normalizeMonthlyCost, type LifeCategoryValue } from '@/lib/records/schemas';

export interface AssistantSecurityContext {
  organizationId: string;
  userId: string;
  role?: string;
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
  const normalized = action.toLowerCase();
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
  query: z.string().min(1).max(500),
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
  status: z.enum(['all', 'UPCOMING', 'SNOOZED', 'OVERDUE', 'COMPLETED']).optional().default('all'),
});

export const calculateSubscriptionSpendingSchema = z.object({
  currency: z.string().optional().default('USD'),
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

function formatDocumentExcerpt(doc: any, words: string[]): string {
  const intel = doc.analysis?.intelligence as Record<string, any> | undefined;
  const parts: string[] = [];

  if (intel) {
    const classification = readIntelField(intel, 'classification');
    const vendor = readIntelField(intel, 'vendor') || readIntelField(intel, 'issuer');
    const amount = readIntelField(intel, 'amount');
    const currency = readIntelField(intel, 'currency') || '';
    const dueDate = readIntelField(intel, 'dueDate');
    const expirationDate = readIntelField(intel, 'expirationDate');
    const renewal = readIntelField(intel, 'renewalDate');
    const meta = [
      classification ? `Classification: ${classification}` : null,
      vendor ? `Provider: ${vendor}` : null,
      amount !== null && amount !== undefined ? `Amount: ${currency ? `${currency} ` : ''}${amount}` : null,
      dueDate ? `Due: ${dueDate}` : null,
      renewal ? `Renewal: ${renewal}` : null,
      expirationDate ? `Expires: ${expirationDate}` : null,
    ].filter(Boolean);
    if (meta.length > 0) parts.push(meta.join(' | '));
  }

  let bodySnippet = doc.summary || doc.description || '';
  if (doc.extractedText && (!bodySnippet || words.length > 0)) {
    const text = String(doc.extractedText);
    if (!text.startsWith('%PDF-') && !text.includes('obj<</')) {
      let bestPos = -1;
      for (const w of words) {
        const pos = text.toLowerCase().indexOf(w);
        if (pos !== -1 && (bestPos === -1 || pos < bestPos)) {
          bestPos = pos;
        }
      }
      if (bestPos !== -1) {
        const start = Math.max(0, bestPos - 60);
        const end = Math.min(text.length, bestPos + 240);
        bodySnippet = (start > 0 ? '...' : '') + text.slice(start, end).trim() + (end < text.length ? '...' : '');
      } else if (!bodySnippet) {
        bodySnippet = text.slice(0, 220).trim();
      }
    }
  }

  if (bodySnippet) parts.push(bodySnippet);
  const procStatus = (doc.processing as { currentStatus?: string } | undefined)?.currentStatus;
  if (parts.length === 0 && (procStatus === 'QUEUED' || procStatus === 'PROCESSING')) {
    return 'Extraction pending';
  }
  return parts.join(' — ');
}

export interface ResolvedFolderScope {
  folderId: string | null | undefined;
  scopeLabel: string;
  isScoped: boolean;
}

export async function resolveRequestedFolderScope(
  query: string,
  context: AssistantSecurityContext
): Promise<ResolvedFolderScope> {
  if (/\b(vault\s+roots?|in\s+root|from\s+root|root\s+folder|root\s+documents?)\b/i.test(query)) {
    return { folderId: null, scopeLabel: 'Vault Root', isScoped: true };
  }

  const folderModel = (
    prisma as unknown as {
      folder?: { findMany?: (args: Record<string, unknown>) => Promise<Array<{ id: string; name: string }>> };
    }
  ).folder;
  if (typeof folderModel?.findMany === 'function') {
    try {
      const folders = (await folderModel.findMany({
        where: { organizationId: context.organizationId, deletedAt: null },
        select: { id: true, name: true },
        take: 50,
      })) as Array<{ id: string; name: string }>;
      const qLower = query.toLowerCase();
      const matched = folders.find((f) => {
        const nameLower = f.name.trim().toLowerCase();
        return nameLower.length >= 3 && qLower.includes(nameLower) && /\bfolder\b|\bfrom\b|\bin\b/i.test(qLower);
      });
      if (matched) {
        return { folderId: matched.id, scopeLabel: matched.name, isScoped: true };
      }
    } catch {
      // Ignore folder lookup failures safely
    }
  }

  return { folderId: undefined, scopeLabel: 'All Vault Documents', isScoped: false };
}

function parseLooseCalendarDate(raw: string): string | null {
  const cleaned = raw.trim().replace(/[.,;]+$/, '');
  if (/^\d{4}-\d{2}-\d{2}$/.test(cleaned)) {
    const d = new Date(`${cleaned}T00:00:00.000Z`);
    return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === cleaned ? cleaned : null;
  }
  const slashMatch = cleaned.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (slashMatch) {
    const month = Number(slashMatch[1]);
    const day = Number(slashMatch[2]);
    const year = Number(slashMatch[3]);
    if (year < 1990 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return null;
    const utc = new Date(Date.UTC(year, month - 1, day));
    if (utc.getUTCFullYear() !== year || utc.getUTCMonth() !== month - 1 || utc.getUTCDate() !== day) {
      return null;
    }
    return utc.toISOString().slice(0, 10);
  }
  const hasExplicitYear = /\b(19|20)\d{2}\b/.test(cleaned);
  if (!hasExplicitYear) return null;
  const parsed = new Date(cleaned);
  if (!Number.isFinite(parsed.getTime())) return null;
  const year = parsed.getFullYear();
  if (year < 1990 || year > 2100) return null;
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  const day = String(parsed.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function matchDateNearLabel(text: string, labelPattern: string): string | null {
  const re = new RegExp(
    `(?:${labelPattern})[\\t :]*(?:on|by)?[\\t :]*(\\d{4}-\\d{2}-\\d{2}|\\d{1,2}\\/\\d{1,2}\\/\\d{4}|[A-Za-z]{3,9}\\s+\\d{1,2},?\\s+\\d{4})`,
    'i'
  );
  const match = text.match(re);
  return match?.[1] ? parseLooseCalendarDate(match[1]) : null;
}

function extractFallbackDatesFromText(text: unknown): {
  dueDate: string | null;
  renewalDate: string | null;
  expirationDate: string | null;
} {
  if (typeof text !== 'string' || !text.trim() || text.startsWith('%PDF-') || text.includes('obj<</')) {
    return { dueDate: null, renewalDate: null, expirationDate: null };
  }
  const head = text.slice(0, 12000);
  const recordedExp = recordedDate(head, expiryDateTerms)?.value ?? null;
  return {
    dueDate:
      recordedDate(head, 'due date|payment due(?: date)?|pay by')?.value ??
      matchDateNearLabel(head, 'payment\\s+due|amount\\s+due\\s+(?:on|by)|due\\s+date|due\\s+by'),
    renewalDate:
      recordedDate(head, 'renewal date|next billing(?: date)?|renews(?: on)?')?.value ??
      matchDateNearLabel(head, 'renewal\\s+date|renews\\s+(?:on)?|next\\s+billing\\s+date'),
    expirationDate:
      recordedExp ??
      matchDateNearLabel(head, 'expir(?:y|ation)\\s+date|expires(?:\\s+on)?|valid\\s+until'),
  };
}

export async function executeSearchDocuments(
  args: SearchDocumentsArgs & { folderId?: string | null },
  context: AssistantSecurityContext
): Promise<{
  documents: Array<{
    id: string;
    name: string;
    mimeType: string;
    documentType?: string;
    summary: string | null;
    snippet: string;
    score: number;
    url: string;
  }>;
  citations: DocumentCitation[];
}> {
  const validated = searchDocumentsSchema.parse(args);
  const words = extractSearchTerms(validated.query);

  // Multi-tenant database query: strictly scoped to caller's organizationId
  const docs = await prisma.document.findMany({
    where: {
      organizationId: context.organizationId,
      deletedAt: null,
      ...(args.folderId !== undefined ? { folderId: args.folderId } : {}),
      ...(words.length > 0
        ? {
            OR: [
              ...words.map(w => ({ name: { contains: w, mode: 'insensitive' as const } })),
              ...words.map(w => ({ summary: { contains: w, mode: 'insensitive' as const } })),
              ...words.map(w => ({ description: { contains: w, mode: 'insensitive' as const } })),
              ...words.map(w => ({ extractedText: { contains: w, mode: 'insensitive' as const } })),
              ...words.map(w => ({ tags: { has: w } })),
            ],
          }
        : {}),
    },
    select: {
      id: true,
      name: true,
      mimeType: true,
      documentType: true,
      summary: true,
      extractedText: true,
      tags: true,
      description: true,
      processing: true,
      analysis: true,
      updatedAt: true,
    },
    take: validated.limit,
    orderBy: { updatedAt: 'desc' },
  });

  const citations: DocumentCitation[] = [];
  const documents = docs.map((doc, idx) => {
    const snippet = formatDocumentExcerpt(doc, words);

    const docCitation: DocumentCitation = {
      type: 'document',
      documentId: doc.id,
      documentName: doc.name,
      snippet: snippet || 'Document in vault',
      pageNumber: 1,
      score: 1.0 - idx * 0.05,
      url: `/documents/${doc.id}`,
    };
    citations.push(docCitation);

    return {
      id: doc.id,
      name: doc.name,
      mimeType: doc.mimeType,
      documentType: (doc as { documentType?: string }).documentType,
      summary: doc.summary,
      snippet: snippet || 'No summary available',
      score: 1.0 - idx * 0.05,
      url: `/documents/${doc.id}`,
    };
  });

  return { documents, citations };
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
  limit = 100,
  folderId?: string | null,
  scopeLabel = 'All Vault Documents'
): Promise<VaultCatalogResult> {
  const scopeWhere = {
    organizationId: context.organizationId,
    deletedAt: null,
    ...(folderId !== undefined ? { folderId } : {}),
  };
  const docModel = prisma.document as unknown as {
    findMany: typeof prisma.document.findMany;
    count?: (args: { where: typeof scopeWhere }) => Promise<number>;
  };

  const [docs, exactCount] = await Promise.all([
    docModel.findMany({
      where: scopeWhere,
      select: {
        id: true,
        name: true,
        folderId: true,
        documentType: true,
        summary: true,
        description: true,
        extractedText: true,
        tags: true,
        processing: true,
        analysis: true,
      },
      take: limit,
      orderBy: { createdAt: 'desc' },
    }),
    typeof docModel.count === 'function'
      ? docModel.count({ where: scopeWhere }).catch(() => null)
      : Promise.resolve(null),
  ]);

  let extractedCount = 0;
  let pendingCount = 0;
  let failedCount = 0;

  const items: VaultCatalogItem[] = docs.map((doc: any) => {
    const intel = doc.analysis?.intelligence as Record<string, any> | undefined;
    const classification = (readIntelField(intel, 'classification') as string | null) ?? null;
    const vendor =
      (readIntelField(intel, 'vendor') as string | null) ??
      (readIntelField(intel, 'issuer') as string | null) ??
      null;
    const rawAmount = readIntelField(intel, 'amount');
    const amount = typeof rawAmount === 'number' ? rawAmount : null;
    const currency = (readIntelField(intel, 'currency') as string | null) ?? null;
    const fallbackDates = extractFallbackDatesFromText(doc.extractedText);
    const dueDate =
      parseLooseCalendarDate(String(readIntelField(intel, 'dueDate') ?? '')) ?? fallbackDates.dueDate;
    const expirationDate =
      parseLooseCalendarDate(String(readIntelField(intel, 'expirationDate') ?? '')) ??
      fallbackDates.expirationDate;
    const renewalDate =
      parseLooseCalendarDate(String(readIntelField(intel, 'renewalDate') ?? '')) ??
      fallbackDates.renewalDate;
    const terms = Array.isArray(intel?.relevantTerms) ? intel.relevantTerms.join(' ') : '';
    const procStatus =
      ((doc.processing as { currentStatus?: string } | undefined)?.currentStatus) ||
      (doc.extractedText ? 'COMPLETED' : 'QUEUED');

    if (procStatus === 'COMPLETED' || (doc.extractedText && String(doc.extractedText).length > 0)) {
      extractedCount += 1;
    } else if (procStatus === 'FAILED') {
      failedCount += 1;
    } else {
      pendingCount += 1;
    }

    const excerpt = formatDocumentExcerpt(doc, []);
    const searchable = [
      doc.name,
      doc.summary,
      doc.description,
      Array.isArray(doc.tags) ? doc.tags.join(' ') : '',
      terms,
      typeof doc.extractedText === 'string' ? doc.extractedText.slice(0, 4000) : '',
    ]
      .filter(Boolean)
      .join(' ');

    const isSubscriptionCandidate =
      SUBSCRIPTION_CUE_REGEX.test(searchable) ||
      Boolean(renewalDate && (classification === 'BILL' || classification === 'INVOICE' || classification === 'RECEIPT'));

    return {
      id: doc.id,
      name: doc.name,
      folderId: (doc as { folderId?: string | null }).folderId ?? null,
      documentType: doc.documentType || 'OTHER',
      classification,
      vendor,
      amount,
      currency,
      dueDate,
      expirationDate,
      renewalDate,
      summary: doc.summary ?? null,
      excerpt: excerpt.slice(0, 260),
      processingStatus: procStatus,
      isSubscriptionCandidate,
    };
  });

  return {
    totalDocuments: exactCount ?? items.length,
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
    const amountSuffix =
      item.amount !== null ? ` (${item.currency ? `${item.currency} ` : ''}${item.amount})` : '';
    const baseNote = `From "${item.name}"${amountSuffix}${item.summary ? ` — ${item.summary}` : ''}`.slice(0, 1900);

    const pickPriority = (dateStr: string): 'HIGH' | 'MEDIUM' => {
      const ts = new Date(`${dateStr}T09:00:00.000Z`).getTime();
      return ts - nowMs <= sevenDaysMs ? 'HIGH' : 'MEDIUM';
    };

    const isBillLikeDoc =
      item.classification === 'BILL' ||
      item.classification === 'INVOICE' ||
      item.documentType === 'TAXES_FINANCE' ||
      item.isSubscriptionCandidate ||
      Boolean(item.dueDate);

    if (item.dueDate) {
      raw.push({
        title: `Pay ${labelSubject}${amountSuffix}`.slice(0, 200),
        dueDate: `${item.dueDate}T09:00:00.000Z`,
        category,
        priority: pickPriority(item.dueDate),
        documentId: item.id,
        documentName: item.name,
        notes: baseNote,
        kind: 'due_date',
      });
    } else if (item.renewalDate && (!billsOnly || isBillLikeDoc)) {
      raw.push({
        title: `Renew ${labelSubject}${amountSuffix}`.slice(0, 200),
        dueDate: `${item.renewalDate}T09:00:00.000Z`,
        category,
        priority: pickPriority(item.renewalDate),
        documentId: item.id,
        documentName: item.name,
        notes: baseNote,
        kind: 'renewal_date',
      });
    } else if (item.expirationDate && !billsOnly) {
      raw.push({
        title: `${labelSubject} expires`.slice(0, 200),
        dueDate: `${item.expirationDate}T09:00:00.000Z`,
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

  const reminderModel = (
    prisma as unknown as {
      lifeReminder?: {
        findMany?: (args: Record<string, unknown>) => Promise<Array<{ documentId: string | null; dueDate: Date }>>;
      };
    }
  ).lifeReminder;
  const existingKeys = new Set<string>();
  if (typeof reminderModel?.findMany === 'function') {
    try {
      const existing = (await reminderModel.findMany({
        where: {
          organizationId: context.organizationId,
          documentId: { in: raw.map(c => c.documentId) },
          status: { notIn: ['COMPLETED', 'DISMISSED'] },
        },
        select: { documentId: true, dueDate: true },
      })) as Array<{ documentId: string | null; dueDate: Date }>;
      for (const row of existing) {
        if (row.documentId) {
          existingKeys.add(`${row.documentId}:${row.dueDate.toISOString().slice(0, 10)}`);
        }
      }
    } catch {
      // Ignore if reminder dedupe lookup unavailable
    }
  }

  const candidates: DiscoveredReminderCandidate[] = [];
  let skippedExistingCount = 0;
  for (const item of raw) {
    const key = `${item.documentId}:${item.dueDate.slice(0, 10)}`;
    if (existingKeys.has(key)) {
      skippedExistingCount += 1;
      continue;
    }
    candidates.push(item);
  }

  return { candidates: candidates.slice(0, 25), skippedExistingCount };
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

  // 1. Subscriptions
  if (shouldQuery('subscription')) {
    const subs = await prisma.personalSubscription.findMany({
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
      include: { documents: { select: { id: true, name: true } } },
      take: validated.limit,
      orderBy: { updatedAt: 'desc' },
    });
    for (const sub of subs) {
      results.push({
        type: 'subscription',
        id: sub.id,
        title: sub.name,
        subtitle: `${sub.provider} • $${sub.price.toFixed(2)} / ${sub.billingFrequency.toLowerCase()}`,
        details: {
          provider: sub.provider,
          price: sub.price,
          currency: sub.currency,
          billingFrequency: sub.billingFrequency,
          nextPaymentDate: sub.nextPaymentDate?.toISOString() || null,
          status: sub.status,
          linkedDocuments: sub.documents.map(d => ({ id: d.id, name: d.name })),
        },
        url: `/records?type=subscription&id=${sub.id}`,
      });
    }
  }

  // 2. Bills
  if (shouldQuery('bill')) {
    const bills = await prisma.personalBill.findMany({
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
      include: { documents: { select: { id: true, name: true } } },
      take: validated.limit,
      orderBy: { dueDate: 'asc' },
    });
    for (const bill of bills) {
      results.push({
        type: 'bill',
        id: bill.id,
        title: `${bill.provider} Bill`,
        subtitle: `$${bill.amount.toFixed(2)} ${bill.currency} • Due ${bill.dueDate.toLocaleDateString()}`,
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
        url: `/records?type=bill&id=${bill.id}`,
      });
    }
  }

  // 3. Warranties
  if (shouldQuery('warranty')) {
    const warranties = await prisma.personalWarranty.findMany({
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
      include: { receiptDocument: { select: { id: true, name: true } } },
      take: validated.limit,
      orderBy: { expirationDate: 'asc' },
    });
    for (const w of warranties) {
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
          receiptDocument: w.receiptDocument ? { id: w.receiptDocument.id, name: w.receiptDocument.name } : null,
        },
        url: `/records?type=warranty&id=${w.id}`,
      });
    }
  }

  // 4. Assets
  if (shouldQuery('asset')) {
    const assets = await prisma.lifeAsset.findMany({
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
        warranty: true,
        receiptDocument: { select: { id: true, name: true } },
      },
      take: validated.limit,
      orderBy: { createdAt: 'desc' },
    });
    for (const a of assets) {
      results.push({
        type: 'asset',
        id: a.id,
        title: a.name,
        subtitle: `${a.category} • ${
          a.purchasePrice ? `$${a.purchasePrice.toFixed(2)} ${a.currency}` : 'Tracked Asset'
        }`,
        details: {
          name: a.name,
          category: a.category,
          identifier: a.identifier,
          purchaseDate: a.purchaseDate?.toISOString() || null,
          purchasePrice: a.purchasePrice,
          warranty: a.warranty
            ? {
                id: a.warranty.id,
                expirationDate: a.warranty.expirationDate?.toISOString() || null,
                duration: a.warranty.warrantyDuration,
              }
            : null,
          receiptDocument: a.receiptDocument ? { id: a.receiptDocument.id, name: a.receiptDocument.name } : null,
        },
        url: `/records?type=asset&id=${a.id}`,
      });
    }
  }

  // 5. Reminders & Important Dates
  if (shouldQuery('reminder') || shouldQuery('important_date')) {
    const reminders = await prisma.lifeReminder.findMany({
      where: {
        organizationId: org,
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
    });
    for (const r of reminders) {
      results.push({
        type: 'reminder',
        id: r.id,
        title: r.title,
        subtitle: `${r.category} • Due ${r.dueDate.toLocaleDateString()}`,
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

  const whereClause: any = {
    organizationId: context.organizationId,
  };

  if (validated.status === 'OVERDUE') {
    whereClause.dueDate = { lt: now };
    whereClause.status = { not: 'COMPLETED' };
  } else if (validated.status === 'UPCOMING') {
    whereClause.dueDate = { gte: now, lte: futureLimit };
    whereClause.status = { not: 'COMPLETED' };
  } else if (validated.status === 'all') {
    whereClause.dueDate = { lte: futureLimit };
  } else {
    whereClause.status = validated.status;
  }

  const items = await prisma.lifeReminder.findMany({
    where: whereClause,
    orderBy: { dueDate: 'asc' },
    take: 30,
  });

  const reminders = items.map(r => ({
    id: r.id,
    title: r.title,
    dueDate: r.dueDate.toISOString(),
    reminderDate: r.reminderDate?.toISOString() || null,
    category: r.category,
    status: r.status,
    priority: r.priority,
    isOverdue: r.status !== 'COMPLETED' && r.dueDate < now,
  }));

  const citations: RecordCitation[] = items.map(r => ({
    type: 'record',
    recordType: 'reminder',
    recordId: r.id,
    title: r.title,
    subtitle: `Due ${r.dueDate.toLocaleDateString()} • ${r.status}`,
    details: { dueDate: r.dueDate, priority: r.priority },
    url: `/reminders?id=${r.id}`,
  }));

  const overdueCount = reminders.filter(r => r.isOverdue).length;
  const upcomingCount = reminders.filter(r => !r.isOverdue && r.status !== 'COMPLETED').length;

  return {
    reminders,
    summary: `Found ${reminders.length} reminder(s): ${upcomingCount} upcoming, ${overdueCount} overdue within the next ${validated.daysAhead} days.`,
    citations,
  };
}

// ============================================================================
// Tool Implementation 4: calculate_subscription_spending
// ============================================================================

export async function executeCalculateSubscriptionSpending(
  args: CalculateSubscriptionSpendingArgs,
  context: AssistantSecurityContext
): Promise<{
  totalMonthlySpend: number;
  totalAnnualSpend: number;
  activeCount: number;
  currency: string;
  breakdown: Array<{
    id: string;
    name: string;
    provider: string;
    price: number;
    billingFrequency: string;
    monthlyEquivalent: number;
  }>;
  duplicateWarnings: Array<{
    provider: string;
    subscriptions: string[];
    monthlyCost: number;
    reason: string;
  }>;
  citations: RecordCitation[];
}> {
  const validated = calculateSubscriptionSpendingSchema.parse(args);
  const targetCurrency = validated.currency.toUpperCase();

  const activeSubscriptions = await prisma.personalSubscription.findMany({
    where: {
      organizationId: context.organizationId,
      status: 'ACTIVE',
    },
    orderBy: { price: 'desc' },
  });

  let totalMonthlySpend = 0;
  const breakdown = activeSubscriptions.map(sub => {
    const monthlyEquivalent = normalizeMonthlyCost(sub.price, sub.billingFrequency);
    totalMonthlySpend += monthlyEquivalent;

    return {
      id: sub.id,
      name: sub.name,
      provider: sub.provider,
      price: sub.price,
      billingFrequency: sub.billingFrequency,
      monthlyEquivalent: Math.round(monthlyEquivalent * 100) / 100,
    };
  });

  // Duplicate detection algorithm
  const providerMap: Record<string, typeof breakdown> = {};
  for (const item of breakdown) {
    const normProvider = item.provider.trim().toLowerCase();
    if (!providerMap[normProvider]) providerMap[normProvider] = [];
    providerMap[normProvider].push(item);
  }

  const duplicateWarnings: Array<{
    provider: string;
    subscriptions: string[];
    monthlyCost: number;
    reason: string;
  }> = [];

  for (const [, items] of Object.entries(providerMap)) {
    if (items.length > 1) {
      const totalCost = items.reduce((sum, i) => sum + i.monthlyEquivalent, 0);
      duplicateWarnings.push({
        provider: items[0].provider,
        subscriptions: items.map(i => `${i.name} ($${i.price}/${i.billingFrequency.toLowerCase()})`),
        monthlyCost: Math.round(totalCost * 100) / 100,
        reason: `You have ${items.length} active subscriptions for "${items[0].provider}". Check if one is redundant.`,
      });
    }
  }

  // Name similarity duplicate detection
  for (let i = 0; i < breakdown.length; i++) {
    for (let j = i + 1; j < breakdown.length; j++) {
      const a = breakdown[i];
      const b = breakdown[j];
      if (a.provider.toLowerCase() !== b.provider.toLowerCase()) {
        const cleanA = a.name.toLowerCase().replace(/[^a-z0-9]/g, '');
        const cleanB = b.name.toLowerCase().replace(/[^a-z0-9]/g, '');
        if (cleanA.includes(cleanB) || cleanB.includes(cleanA)) {
          duplicateWarnings.push({
            provider: `${a.provider} / ${b.provider}`,
            subscriptions: [a.name, b.name],
            monthlyCost: Math.round((a.monthlyEquivalent + b.monthlyEquivalent) * 100) / 100,
            reason: `Potential overlap between "${a.name}" and "${b.name}".`,
          });
        }
      }
    }
  }

  const citations: RecordCitation[] = activeSubscriptions.map(s => ({
    type: 'record',
    recordType: 'subscription',
    recordId: s.id,
    title: s.name,
    subtitle: `${s.provider} • $${s.price.toFixed(2)} / ${s.billingFrequency.toLowerCase()}`,
    details: { price: s.price, frequency: s.billingFrequency },
    url: `/records?type=subscription&id=${s.id}`,
  }));

  const totalAnnualSpend = Math.round(totalMonthlySpend * 12 * 100) / 100;
  totalMonthlySpend = Math.round(totalMonthlySpend * 100) / 100;

  return {
    totalMonthlySpend,
    totalAnnualSpend,
    activeCount: activeSubscriptions.length,
    currency: targetCurrency,
    breakdown,
    duplicateWarnings,
    citations,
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
    message: `Suggested reminder "${validated.title}" due on ${new Date(validated.dueDate).toLocaleDateString()}. Ask to create this reminder when ready.`,
  };
}
