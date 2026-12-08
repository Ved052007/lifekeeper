/**
 * Lifekeeper AI Life Assistant - Safe AI Tools Engine
 *
 * Implements grounded, secure tool execution with strict multi-tenant isolation,
 * argument validation, and two-phase user confirmation for modifications.
 */

import { z } from 'zod';
import { prisma } from '@/lib/db';
import type {
  DocumentCitation,
  RecordCitation,
  RecordType,
  PendingConfirmation,
  SearchDocumentsArgs,
  SearchRecordsArgs,
  GetUpcomingRemindersArgs,
  CalculateSubscriptionSpendingArgs,
  SuggestReminderArgs,
  CreateReminderArgs,
  UpdateRecordArgs,
} from './types';
import { computeReminderDate, normalizeMonthlyCost } from '@/lib/records/schemas';

export interface AssistantSecurityContext {
  organizationId: string;
  userId: string;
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

export const createReminderSchema = z.object({
  title: z.string().min(1).max(200),
  dueDate: z.string().min(1),
  category: z.string().optional().default('PERSONAL'),
  priority: z.string().optional().default('MEDIUM'),
  notes: z.string().optional(),
  documentId: z.string().optional(),
  subscriptionId: z.string().optional(),
  billId: z.string().optional(),
  warrantyId: z.string().optional(),
  assetId: z.string().optional(),
  confirmed: z.boolean().optional().default(false),
  confirmationId: z.string().optional(),
});

export const updateRecordSchema = z.object({
  recordType: z.enum(['subscription', 'bill', 'warranty', 'asset', 'reminder', 'important_date']),
  id: z.string().min(1),
  updates: z.record(z.any()),
  confirmed: z.boolean().optional().default(false),
  confirmationId: z.string().optional(),
});

// ============================================================================
// Tool Implementation 1: search_documents
// ============================================================================

export async function executeSearchDocuments(
  args: SearchDocumentsArgs,
  context: AssistantSecurityContext
): Promise<{
  documents: Array<{
    id: string;
    name: string;
    mimeType: string;
    summary: string | null;
    snippet: string;
    score: number;
    url: string;
  }>;
  citations: DocumentCitation[];
}> {
  const validated = searchDocumentsSchema.parse(args);
  const words = validated.query.toLowerCase().split(/\s+/).filter(w => w.length > 2);

  // Multi-tenant database query: strictly scoped to caller's organizationId
  const docs = await prisma.document.findMany({
    where: {
      organizationId: context.organizationId,
      deletedAt: null,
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
      summary: true,
      extractedText: true,
      tags: true,
      description: true,
      updatedAt: true,
    },
    take: validated.limit,
    orderBy: { updatedAt: 'desc' },
  });

  const citations: DocumentCitation[] = [];
  const documents = docs.map((doc, idx) => {
    let snippet = doc.summary || doc.description || '';
    if (doc.extractedText && (!snippet || words.length > 0)) {
      const text = doc.extractedText;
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
          snippet = (start > 0 ? '...' : '') + text.slice(start, end).trim() + (end < text.length ? '...' : '');
        } else if (!snippet) {
          snippet = text.slice(0, 200).trim();
        }
      }
    }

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
      summary: doc.summary,
      snippet: snippet || 'No summary available',
      score: 1.0 - idx * 0.05,
      url: `/documents/${doc.id}`,
    };
  });

  return { documents, citations };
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

// ============================================================================
// Tool Implementation 6: create_reminder (Requires Explicit Confirmation)
// ============================================================================

export async function executeCreateReminder(
  args: CreateReminderArgs,
  context: AssistantSecurityContext
): Promise<{
  status: 'REQUIRES_CONFIRMATION' | 'COMPLETED';
  confirmation?: PendingConfirmation;
  reminder?: any;
  citation?: RecordCitation;
  message: string;
}> {
  const validated = createReminderSchema.parse(args);

  // Safety Confirmation Gate: If not explicitly confirmed, do NOT create in database!
  if (!validated.confirmed) {
    const confirmationId = validated.confirmationId || `conf_rem_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const pending: PendingConfirmation = {
      id: confirmationId,
      toolName: 'create_reminder',
      title: `Create Reminder: "${validated.title}"`,
      description: `Schedule a reminder due on ${new Date(validated.dueDate).toLocaleDateString()} (${validated.category} category, ${validated.priority} priority).`,
      payload: {
        title: validated.title,
        dueDate: validated.dueDate,
        category: validated.category,
        priority: validated.priority,
        notes: validated.notes,
        documentId: validated.documentId,
        subscriptionId: validated.subscriptionId,
        billId: validated.billId,
        warrantyId: validated.warrantyId,
        assetId: validated.assetId,
      },
      status: 'pending',
      createdAt: new Date().toISOString(),
    };

    return {
      status: 'REQUIRES_CONFIRMATION',
      confirmation: pending,
      message: `I have prepared the reminder "${validated.title}" due on ${new Date(validated.dueDate).toLocaleDateString()}. Please confirm before I add it to your timeline.`,
    };
  }

  // User has confirmed: verify tenant ownership of any linked records before persisting
  if (validated.documentId) {
    const ownedDoc = await prisma.document.findFirst({
      where: { id: validated.documentId, organizationId: context.organizationId, deletedAt: null },
      select: { id: true },
    });
    if (!ownedDoc) throw new Error('Linked document not found or access denied.');
  }
  if (validated.subscriptionId) {
    const ownedSub = await prisma.personalSubscription.findFirst({
      where: { id: validated.subscriptionId, organizationId: context.organizationId },
      select: { id: true },
    });
    if (!ownedSub) throw new Error('Linked subscription not found or access denied.');
  }
  if (validated.billId) {
    const ownedBill = await prisma.personalBill.findFirst({
      where: { id: validated.billId, organizationId: context.organizationId },
      select: { id: true },
    });
    if (!ownedBill) throw new Error('Linked bill not found or access denied.');
  }
  if (validated.warrantyId) {
    const ownedWarranty = await prisma.personalWarranty.findFirst({
      where: { id: validated.warrantyId, organizationId: context.organizationId },
      select: { id: true },
    });
    if (!ownedWarranty) throw new Error('Linked warranty not found or access denied.');
  }
  if (validated.assetId) {
    const ownedAsset = await prisma.lifeAsset.findFirst({
      where: { id: validated.assetId, organizationId: context.organizationId },
      select: { id: true },
    });
    if (!ownedAsset) throw new Error('Linked asset not found or access denied.');
  }

  const dueDate = new Date(validated.dueDate);
  if (isNaN(dueDate.getTime())) {
    throw new Error('Invalid due date provided.');
  }
  const reminderLeadDays = 7;
  const reminderDate = computeReminderDate(dueDate, reminderLeadDays);

  const created = await prisma.lifeReminder.create({
    data: {
      organizationId: context.organizationId,
      userId: context.userId,
      title: validated.title,
      description: validated.notes || null,
      category: validated.category as any,
      dueDate,
      reminderDate,
      reminderLeadDays,
      priority: validated.priority as any,
      status: 'UPCOMING',
      documentId: validated.documentId || null,
      subscriptionId: validated.subscriptionId || null,
      billId: validated.billId || null,
      warrantyId: validated.warrantyId || null,
      assetId: validated.assetId || null,
    },
  });

  const citation: RecordCitation = {
    type: 'record',
    recordType: 'reminder',
    recordId: created.id,
    title: created.title,
    subtitle: `Scheduled for ${created.dueDate.toLocaleDateString()}`,
    url: `/reminders?id=${created.id}`,
  };

  return {
    status: 'COMPLETED',
    reminder: created,
    citation,
    message: `Reminder "${created.title}" successfully created and scheduled for ${created.dueDate.toLocaleDateString()}.`,
  };
}

// ============================================================================
// Tool Implementation 7: update_record (Requires Explicit Confirmation)
// ============================================================================

export async function executeUpdateRecord(
  args: UpdateRecordArgs,
  context: AssistantSecurityContext
): Promise<{
  status: 'REQUIRES_CONFIRMATION' | 'COMPLETED';
  confirmation?: PendingConfirmation;
  updated?: boolean;
  updatedRecord?: any;
  citation?: RecordCitation;
  message: string;
}> {
  const validated = updateRecordSchema.parse(args);
  const org = context.organizationId;

  // Verify ownership & get existing record
  let existingRecord: any = null;
  let recordTitle = '';

  switch (validated.recordType) {
    case 'subscription':
      existingRecord = await prisma.personalSubscription.findFirst({
        where: { id: validated.id, organizationId: org },
      });
      recordTitle = existingRecord?.name || 'Subscription';
      break;
    case 'bill':
      existingRecord = await prisma.personalBill.findFirst({
        where: { id: validated.id, organizationId: org },
      });
      recordTitle = `${existingRecord?.provider || 'Bill'}`;
      break;
    case 'warranty':
      existingRecord = await prisma.personalWarranty.findFirst({
        where: { id: validated.id, organizationId: org },
      });
      recordTitle = `${existingRecord?.product || 'Warranty'}`;
      break;
    case 'asset':
      existingRecord = await prisma.lifeAsset.findFirst({
        where: { id: validated.id, organizationId: org },
      });
      recordTitle = existingRecord?.name || 'Asset';
      break;
    case 'reminder':
    case 'important_date':
      existingRecord = await prisma.lifeReminder.findFirst({
        where: { id: validated.id, organizationId: org },
      });
      recordTitle = existingRecord?.title || 'Reminder';
      break;
  }

  if (!existingRecord) {
    throw new Error(`Record ${validated.recordType}:${validated.id} not found or access denied.`);
  }

  // Safety Confirmation Gate: If not explicitly confirmed, do NOT modify!
  if (!validated.confirmed) {
    const confirmationId = validated.confirmationId || `conf_upd_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const pending: PendingConfirmation = {
      id: confirmationId,
      toolName: 'update_record',
      title: `Update ${validated.recordType}: "${recordTitle}"`,
      description: `Apply updates: ${Object.entries(validated.updates).map(([k, v]) => `${k} -> ${JSON.stringify(v)}`).join(', ')}`,
      payload: {
        recordType: validated.recordType,
        id: validated.id,
        updates: validated.updates,
      },
      status: 'pending',
      createdAt: new Date().toISOString(),
    };

    return {
      status: 'REQUIRES_CONFIRMATION',
      confirmation: pending,
      message: `I have prepared updates for "${recordTitle}". Please review and confirm before I save the changes to your vault.`,
    };
  }

  // User confirmed: strictly allowlist editable fields per record type (blocks mass-assignment of organizationId/userId/foreign keys)
  const ALLOWED_FIELDS: Record<RecordType, Set<string>> = {
    subscription: new Set(['name', 'provider', 'price', 'currency', 'billingFrequency', 'nextPaymentDate', 'startDate', 'status', 'notes']),
    bill: new Set(['provider', 'amount', 'currency', 'dueDate', 'billingFrequency', 'paymentStatus', 'paidAt', 'notes']),
    warranty: new Set(['product', 'manufacturer', 'purchaseDate', 'warrantyDuration', 'expirationDate', 'notes']),
    asset: new Set(['name', 'category', 'description', 'identifier', 'purchaseDate', 'purchasePrice', 'estimatedValue', 'currency', 'notes']),
    reminder: new Set(['title', 'description', 'category', 'dueDate', 'reminderLeadDays', 'priority', 'status', 'isRecurring', 'recurrenceRule']),
    important_date: new Set(['title', 'description', 'category', 'dueDate', 'reminderLeadDays', 'priority', 'status', 'isRecurring', 'recurrenceRule']),
  };

  const allowedSet = ALLOWED_FIELDS[validated.recordType];
  const updates: Record<string, any> = {};
  for (const [key, value] of Object.entries(validated.updates)) {
    if (allowedSet.has(key)) {
      updates[key] = value;
    }
  }

  if (Object.keys(updates).length === 0) {
    throw new Error('No permitted editable fields were supplied for update.');
  }

  let updatedRecord: any = null;

  switch (validated.recordType) {
    case 'subscription':
      if (updates.nextPaymentDate) updates.nextPaymentDate = new Date(updates.nextPaymentDate);
      if (updates.startDate) updates.startDate = new Date(updates.startDate);
      updatedRecord = await prisma.personalSubscription.update({
        where: { id: validated.id },
        data: updates,
      });
      break;
    case 'bill':
      if (updates.dueDate) updates.dueDate = new Date(updates.dueDate);
      if (updates.paidAt) updates.paidAt = new Date(updates.paidAt);
      updatedRecord = await prisma.personalBill.update({
        where: { id: validated.id },
        data: updates,
      });
      break;
    case 'warranty':
      if (updates.purchaseDate) updates.purchaseDate = new Date(updates.purchaseDate);
      if (updates.expirationDate) updates.expirationDate = new Date(updates.expirationDate);
      updatedRecord = await prisma.personalWarranty.update({
        where: { id: validated.id },
        data: updates,
      });
      break;
    case 'asset':
      if (updates.purchaseDate) updates.purchaseDate = new Date(updates.purchaseDate);
      updatedRecord = await prisma.lifeAsset.update({
        where: { id: validated.id },
        data: updates,
      });
      break;
    case 'reminder':
    case 'important_date':
      if (updates.dueDate) {
        updates.dueDate = new Date(updates.dueDate);
        updates.reminderDate = computeReminderDate(updates.dueDate, existingRecord.reminderLeadDays || 7);
      }
      updatedRecord = await prisma.lifeReminder.update({
        where: { id: validated.id },
        data: updates,
      });
      break;
  }

  const citation: RecordCitation = {
    type: 'record',
    recordType: validated.recordType,
    recordId: updatedRecord.id,
    title: recordTitle,
    subtitle: 'Updated record',
    details: updates,
    url: `/records?type=${validated.recordType}&id=${updatedRecord.id}`,
  };

  return {
    status: 'COMPLETED',
    updated: true,
    updatedRecord,
    citation,
    message: `Successfully updated "${recordTitle}".`,
  };
}
