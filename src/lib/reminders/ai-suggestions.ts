import { prisma } from '@/lib/db';
import { AIReminderSuggestion, ReminderCategory } from './types';
import { createReminder } from './service';
import type { ExtractedIntelligence } from '@/lib/ai/intelligence/types';

export async function getReminderSuggestions(
  organizationId: string,
  userId: string
): Promise<AIReminderSuggestion[]> {
  const now = new Date();

  // 1. Fetch all existing active reminders to prevent proposing duplicate reminders
  const existingReminders = await prisma.lifeReminder.findMany({
    where: {
      organizationId,
      status: { notIn: ['COMPLETED', 'DISMISSED'] },
    },
    select: {
      subscriptionId: true,
      billId: true,
      warrantyId: true,
      assetId: true,
      documentId: true,
      title: true,
      dueDate: true,
      extractedMetadata: true,
    },
  });

  const existingSubscriptionIds = new Set(existingReminders.map((r) => r.subscriptionId).filter(Boolean));
  const existingBillIds = new Set(existingReminders.map((r) => r.billId).filter(Boolean));
  const existingWarrantyIds = new Set(existingReminders.map((r) => r.warrantyId).filter(Boolean));
  const existingDocumentIds = new Set(existingReminders.map((r) => r.documentId).filter(Boolean));

  // Extract previously dismissed suggestions from metadata
  const dismissedKeys = new Set<string>();
  for (const r of existingReminders) {
    const meta = (r.extractedMetadata as any) || {};
    if (Array.isArray(meta.dismissedSuggestionKeys)) {
      meta.dismissedSuggestionKeys.forEach((k: string) => dismissedKeys.add(k));
    }
  }

  const suggestions: AIReminderSuggestion[] = [];

  // 2. Scan Personal Subscriptions
  const subscriptions = await prisma.personalSubscription.findMany({
    where: {
      organizationId,
      status: 'ACTIVE',
      nextPaymentDate: { gte: now },
    },
    include: {
      documents: { select: { id: true, name: true } },
    },
    take: 10,
  });

  for (const sub of subscriptions) {
    if (existingSubscriptionIds.has(sub.id)) continue;
    const cleanId = sub.id.replace(/^sub_/, '');
    const key = `sub_${cleanId}_${sub.nextPaymentDate?.toISOString().slice(0, 10)}`;
    if (dismissedKeys.has(key)) continue;

    if (sub.nextPaymentDate) {
      suggestions.push({
        id: key,
        title: `${sub.provider || sub.name} Subscription Renewal`,
        description: `Upcoming ${sub.billingFrequency.toLowerCase()} charge of ${sub.currency} ${sub.price.toFixed(2)} for ${sub.name}.`,
        category: 'RENEWALS',
        dueDate: sub.nextPaymentDate.toISOString(),
        reminderLeadDays: sub.billingFrequency === 'ANNUAL' ? 30 : 3,
        priority: 'HIGH',
        confidence: 0.95,
        reason: `Active subscription payment detected for ${sub.name} on ${sub.nextPaymentDate.toLocaleDateString()}.`,
        sourceType: 'SUBSCRIPTION',
        sourceId: sub.id,
        sourceLabel: `${sub.name} (${sub.provider})`,
        documentId: sub.documents?.[0]?.id,
      });
    }
  }

  // 3. Scan Personal Bills
  const bills = await prisma.personalBill.findMany({
    where: {
      organizationId,
      paymentStatus: { in: ['UPCOMING', 'DUE_SOON'] },
      dueDate: { gte: now },
    },
    include: {
      documents: { select: { id: true, name: true } },
    },
    take: 10,
  });

  for (const bill of bills) {
    if (existingBillIds.has(bill.id)) continue;
    const cleanId = bill.id.replace(/^bill_/, '');
    const key = `bill_${cleanId}_${bill.dueDate.toISOString().slice(0, 10)}`;
    if (dismissedKeys.has(key)) continue;

    suggestions.push({
      id: key,
      title: `${bill.provider} Bill Due Date`,
      description: `Bill of ${bill.currency} ${bill.amount.toFixed(2)} due to ${bill.provider}.`,
      category: 'PAYMENTS',
      dueDate: bill.dueDate.toISOString(),
      reminderLeadDays: 5,
      priority: 'HIGH',
      confidence: 0.96,
      reason: `Upcoming bill payment detected for ${bill.provider} due on ${bill.dueDate.toLocaleDateString()}.`,
      sourceType: 'BILL',
      sourceId: bill.id,
      sourceLabel: `${bill.provider} Bill`,
      documentId: bill.documents?.[0]?.id,
    });
  }

  // 4. Scan Personal Warranties
  const warranties = await prisma.personalWarranty.findMany({
    where: {
      organizationId,
      expirationDate: { gte: now },
    },
    include: {
      receiptDocument: { select: { id: true, name: true } },
    },
    take: 10,
  });

  for (const war of warranties) {
    if (existingWarrantyIds.has(war.id)) continue;
    if (!war.expirationDate) continue;
    const cleanId = war.id.replace(/^warranty_|^war_/, '');
    const key = `warranty_${cleanId}_${war.expirationDate.toISOString().slice(0, 10)}`;
    if (dismissedKeys.has(key)) continue;

    suggestions.push({
      id: key,
      title: `${war.product} Warranty Expiration`,
      description: `Manufacturer coverage (${war.manufacturer || 'Standard'}) expiring for ${war.product}. Check device condition before coverage ends.`,
      category: 'WARRANTY_EXPIRATIONS',
      dueDate: war.expirationDate.toISOString(),
      reminderLeadDays: 14,
      priority: 'MEDIUM',
      confidence: 0.92,
      reason: `Warranty expiration date detected for ${war.product} expiring on ${war.expirationDate.toLocaleDateString()}.`,
      sourceType: 'WARRANTY',
      sourceId: war.id,
      sourceLabel: war.product,
      documentId: war.receiptDocument?.id,
    });
  }

  // 5. Scan Life Assets with warranties
  const assets = await prisma.lifeAsset.findMany({
    where: {
      organizationId,
      warrantyId: { not: null },
    },
    include: {
      warranty: true,
      receiptDocument: { select: { id: true, name: true } },
    },
    take: 10,
  });

  for (const asset of assets) {
    if (!asset.warranty?.expirationDate) continue;
    if (asset.warranty.expirationDate < now) continue;
    const cleanId = asset.id.replace(/^asset_/, '');
    const key = `asset_${cleanId}_${asset.warranty.expirationDate.toISOString().slice(0, 10)}`;
    if (dismissedKeys.has(key) || existingWarrantyIds.has(asset.warranty.id)) continue;

    suggestions.push({
      id: key,
      title: `${asset.name} Coverage Expiration`,
      description: `Asset warranty for ${asset.name} is scheduled to expire. Review return/repair options.`,
      category: 'WARRANTY_EXPIRATIONS',
      dueDate: asset.warranty.expirationDate.toISOString(),
      reminderLeadDays: 14,
      priority: 'MEDIUM',
      confidence: 0.91,
      reason: `Asset warranty coverage detected for ${asset.name}.`,
      sourceType: 'ASSET',
      sourceId: asset.id,
      sourceLabel: asset.name,
      documentId: asset.receiptDocumentId || undefined,
    });
  }

  // 6. Scan Vault Documents for Expiration Dates (Passports, Policies, Leases, Licenses)
  const docs = await prisma.document.findMany({
    where: {
      organizationId,
      deletedAt: null,
    },
    select: {
      id: true,
      name: true,
      documentType: true,
      analysis: true,
    },
    take: 30,
  });

  for (const doc of docs) {
    if (existingDocumentIds.has(doc.id)) continue;
    const analysisObj = (doc.analysis as Record<string, any>) || {};
    const intel = (analysisObj.intelligence || analysisObj.documentIntelligence || null) as ExtractedIntelligence | null;
    if (!intel) continue;

    // Check expirationDate or renewalDate
    const targetDateStr = intel.expirationDate?.value || intel.renewalDate?.value || intel.dueDate?.value;
    if (!targetDateStr) continue;

    const targetDate = new Date(targetDateStr);
    if (isNaN(targetDate.getTime()) || targetDate < now) continue;

    const cleanId = doc.id.replace(/^doc_/, '');
    const key = `doc_${cleanId}_${targetDate.toISOString().slice(0, 10)}`;
    if (dismissedKeys.has(key)) continue;

    let category: ReminderCategory = 'DOCUMENT_EXPIRATIONS';
    let leadDays = 60;
    let priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' = 'HIGH';

    const docTypeStr = String(doc.documentType || '').toUpperCase();
    const classificationStr = String(intel.classification?.value || '').toUpperCase();

    if (docTypeStr === 'INSURANCE' || classificationStr === 'INSURANCE' || classificationStr === 'POLICY') {
      category = 'RENEWALS';
      leadDays = 30;
      priority = 'CRITICAL';
    } else if (docTypeStr === 'TAXES_FINANCE' || classificationStr === 'INVOICE' || classificationStr === 'RECEIPT' || classificationStr === 'BILL') {
      category = 'PAYMENTS';
      leadDays = 5;
    } else if (classificationStr === 'WARRANTY') {
      category = 'WARRANTY_EXPIRATIONS';
      leadDays = 14;
    }

    suggestions.push({
      id: key,
      title: `${doc.name.replace(/\.[^/.]+$/, '')} Expiration / Renewal`,
      description: `Official expiration or renewal date detected in document "${doc.name}".`,
      category,
      dueDate: targetDate.toISOString(),
      reminderLeadDays: leadDays,
      priority,
      confidence: Math.max(0.85, intel.expirationDate?.confidence || intel.renewalDate?.confidence || 0.9),
      reason: `Document intelligence detected an active deadline (${targetDate.toLocaleDateString()}) in ${doc.name}.`,
      sourceType: 'DOCUMENT',
      sourceId: doc.id,
      sourceLabel: doc.name,
      documentId: doc.id,
    });
  }

  // Sort suggestions by due date
  return suggestions.sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());
}

export async function approveReminderSuggestion(
  organizationId: string,
  userId: string,
  suggestion: {
    suggestionId: string;
    title?: string;
    category?: ReminderCategory;
    dueDate?: Date;
    reminderLeadDays?: number;
    priority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  }
) {
  // Re-fetch suggestions to ensure the target suggestion is valid
  const allSuggestions = await getReminderSuggestions(organizationId, userId);
  const found = allSuggestions.find(
    (s) =>
      s.id === suggestion.suggestionId ||
      s.id.replace(/^(sub|bill|war|warranty|asset|doc)_/, '') ===
        suggestion.suggestionId.replace(/^(sub|bill|war|warranty|asset|doc)_/, '')
  );

  if (!found) {
    throw new Error('AI suggestion not found or already scheduled/dismissed');
  }

  const effectiveTitle = suggestion.title || found.title;
  const effectiveCategory = suggestion.category || found.category;
  const effectiveDueDate = suggestion.dueDate || new Date(found.dueDate);
  const effectiveLead = suggestion.reminderLeadDays !== undefined ? suggestion.reminderLeadDays : found.reminderLeadDays;
  const effectivePriority = suggestion.priority || found.priority;

  // Build linked relations
  const documentId = found.sourceType === 'DOCUMENT' ? found.sourceId : found.documentId;
  const subscriptionId = found.sourceType === 'SUBSCRIPTION' ? found.sourceId : undefined;
  const billId = found.sourceType === 'BILL' ? found.sourceId : undefined;
  const warrantyId = found.sourceType === 'WARRANTY' ? found.sourceId : undefined;
  const assetId = found.sourceType === 'ASSET' ? found.sourceId : undefined;

  const reminder = await createReminder(organizationId, userId, {
    title: effectiveTitle,
    description: found.description,
    category: effectiveCategory,
    dueDate: effectiveDueDate,
    reminderLeadDays: effectiveLead,
    priority: effectivePriority,
    isRecurring: false,
    recurrenceRule: 'NONE',
    documentId,
    subscriptionId,
    billId,
    warrantyId,
    assetId,
    metadata: {
      aiSuggested: true,
      aiSuggestionReason: found.reason,
      aiConfidence: found.confidence,
      sourceType: found.sourceType,
      sourceId: found.sourceId,
      suggestionKey: found.id,
    },
    channels: { inApp: true, email: true, push: false, sms: false },
  });

  return reminder;
}
