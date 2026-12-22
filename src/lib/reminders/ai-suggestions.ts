import { formatRecordCurrency } from '@/lib/records/spending';
import { prisma } from '@/lib/db';
import { calendarDay } from './calendar';
import { deadlineDay, deadlineId, documentReminderFields, documentReminderIndex } from './deadlines';
import { AIReminderSuggestion, ReminderCategory, NotificationChannels } from './types';
import { createReminder } from './service';
import type { ExtractedIntelligence } from '@/lib/ai/intelligence/types';

export async function getReminderSuggestions(
  organizationId: string,
  userId: string,
  timeZone?: string | null,
): Promise<AIReminderSuggestion[]> {
  const now = calendarDay(new Date(), timeZone);

  // Keep completed and dismissed occurrences suppressed, without hiding future dates.
  const existingReminders = await prisma.lifeReminder.findMany({
    where: {
      organizationId,
    },
    select: {
      ...documentReminderFields,
      assetId: true,
    },
  });

  const scheduled = documentReminderIndex(organizationId, existingReminders);
  const occurrence = (id: string | null, date: Date) => JSON.stringify([id, date.toISOString().slice(0, 10)]);
  const existingSubscriptionIds = new Set(existingReminders.map(r => occurrence(r.subscriptionId, r.dueDate)));
  const existingBillIds = new Set(existingReminders.map(r => occurrence(r.billId, r.dueDate)));
  const existingWarrantyIds = new Set(existingReminders.map(r => occurrence(r.warrantyId, r.dueDate)));

  // Extract previously dismissed suggestions from metadata
  const dismissedKeys = new Set<string>();
  for (const r of existingReminders) {
    const meta = (r.extractedMetadata as any) || {};
    if (typeof meta.suggestionKey === 'string') dismissedKeys.add(meta.suggestionKey);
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
      billingFrequency: { not: 'ONE_TIME' },
      nextPaymentDate: { gte: now },
    },
    include: {
      documents: {
        where: { organizationId, deletedAt: null, workflowStatus: { notIn: ['ARCHIVED', 'REJECTED'] } },
        select: { id: true }, orderBy: { id: 'asc' }, take: 1,
      },
    },
  });

  for (const sub of subscriptions) {
    if (!sub.nextPaymentDate || existingSubscriptionIds.has(occurrence(sub.id, sub.nextPaymentDate))) continue;
    if (sub.startDate && sub.nextPaymentDate < sub.startDate) continue;
    const cleanId = sub.id.replace(/^sub_/, '');
    const key = `sub_${cleanId}_${sub.nextPaymentDate?.toISOString().slice(0, 10)}`;
    if (dismissedKeys.has(key)) continue;

    if (sub.nextPaymentDate) {
      suggestions.push({
        id: key,
        title: `${sub.provider || sub.name} Subscription Renewal`,
        description: `Upcoming ${sub.billingFrequency.toLowerCase()} charge of ${formatRecordCurrency(sub.price, sub.currency)} for ${sub.name}.`,
        category: 'RENEWALS',
        dueDate: sub.nextPaymentDate.toISOString(),
        reminderLeadDays: sub.billingFrequency === 'ANNUAL' ? 30 : 3,
        priority: 'HIGH',
        reason: `Active subscription payment detected for ${sub.name} on ${sub.nextPaymentDate.toISOString().slice(0, 10)}.`,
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
      paidAt: null,
      paymentStatus: { in: ['UPCOMING', 'DUE_SOON'] },
      dueDate: { gte: now },
    },
    include: {
      documents: {
        where: { organizationId, deletedAt: null, workflowStatus: { notIn: ['ARCHIVED', 'REJECTED'] } },
        select: { id: true }, orderBy: { id: 'asc' }, take: 1,
      },
    },
  });

  for (const bill of bills) {
    if (existingBillIds.has(occurrence(bill.id, bill.dueDate))) continue;
    const cleanId = bill.id.replace(/^bill_/, '');
    const key = `bill_${cleanId}_${bill.dueDate.toISOString().slice(0, 10)}`;
    if (dismissedKeys.has(key)) continue;

    suggestions.push({
      id: key,
      title: `${bill.provider} Bill Due Date`,
      description: `Bill of ${formatRecordCurrency(bill.amount, bill.currency)} due to ${bill.provider}.`,
      category: 'PAYMENTS',
      dueDate: bill.dueDate.toISOString(),
      reminderLeadDays: 5,
      priority: 'HIGH',
      reason: `Upcoming bill payment detected for ${bill.provider} due on ${bill.dueDate.toISOString().slice(0, 10)}.`,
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
      receiptDocument: { select: { id: true, organizationId: true, deletedAt: true, workflowStatus: true } },
    },
  });

  for (const war of warranties) {
    if (!war.expirationDate || existingWarrantyIds.has(occurrence(war.id, war.expirationDate))) continue;
    existingWarrantyIds.add(occurrence(war.id, war.expirationDate));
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
      reason: `Warranty expiration date detected for ${war.product} expiring on ${war.expirationDate.toISOString().slice(0, 10)}.`,
      sourceType: 'WARRANTY',
      sourceId: war.id,
      sourceLabel: war.product,
      documentId: war.receiptDocument?.organizationId === organizationId &&
        war.receiptDocument.deletedAt === null && !['ARCHIVED', 'REJECTED'].includes(war.receiptDocument.workflowStatus)
        ? war.receiptDocument.id : undefined,
    });
  }

  // Assets reference PersonalWarranty directly. The scoped query above
  // already covers each linked warranty, including ones shared by assets.
  // Keep the working set of analysis JSON bounded, even for large vaults.
  const suppressed = new Set<string>();
  let after: string | undefined;
  const fields = [
    ['dueDate', 'due_date', 'Payment due', 'PAYMENTS', 5],
    ['renewalDate', 'renewal_date', 'Renewal', 'RENEWALS', 30],
    ['expirationDate', 'expiration_date', 'Expiration', 'DOCUMENT_EXPIRATIONS', 60],
  ] as const;
  for (;;) {
    const docs = await prisma.document.findMany({
      where: {
        organizationId, deletedAt: null, workflowStatus: { notIn: ['ARCHIVED', 'REJECTED'] },
        ...(after ? { id: { gt: after } } : {}),
      },
      select: {
        id: true, name: true, analysis: true,
        personalBills: { where: { organizationId }, select: { id: true, dueDate: true } },
        personalSubscriptions: { where: { organizationId }, select: { id: true, nextPaymentDate: true } },
        warrantyReceipts: { where: { organizationId }, select: { id: true, expirationDate: true } },
      },
      orderBy: { id: 'asc' },
      take: 100,
    });
    for (const doc of docs) {
      const analysis = doc.analysis as Record<string, unknown> | null;
      const intel = (analysis?.intelligence ?? analysis?.documentIntelligence) as ExtractedIntelligence | undefined;
      if (!intel) continue;
      const dates = {
        dueDate: deadlineDay(intel.dueDate?.value), renewalDate: deadlineDay(intel.renewalDate?.value),
        expirationDate: deadlineDay(intel.expirationDate?.value),
      };
      for (const [field, kind, label, category, lead] of fields) {
        const day = dates[field];
        if (!day || day < now.toISOString().slice(0, 10)) continue;
        const key = deadlineId(organizationId, doc.id, kind, day);
        // The structured record owns this occurrence, including a paid bill or paused plan.
        // A prior document reminder also suppresses its linked record suggestion.
        const linked = kind === 'due_date'
          ? doc.personalBills?.filter(row => row.dueDate.toISOString().slice(0, 10) === day)
          : kind === 'renewal_date'
            ? doc.personalSubscriptions?.filter(row => row.nextPaymentDate?.toISOString().slice(0, 10) === day)
            : doc.warrantyReceipts?.filter(row => row.expirationDate?.toISOString().slice(0, 10) === day);
        if (scheduled(doc.id, kind, day, dates) || dismissedKeys.has(key)) {
          for (const row of linked ?? []) suppressed.add(JSON.stringify([kind, row.id, day]));
          continue;
        }
        if (linked?.length) continue;
        suggestions.push({
          id: key, deadlineKind: kind,
          title: (label + ' - ' + doc.name).slice(0, 200),
          description: label + ' on ' + day + '. Confirm the date against the original before scheduling.',
          category, dueDate: day + 'T00:00:00.000Z', reminderLeadDays: lead, priority: 'HIGH',
          reason: 'Extracted from ' + doc.name,
          sourceType: 'DOCUMENT', sourceId: doc.id, sourceLabel: doc.name, documentId: doc.id,
        });
      }
    }
    if (docs.length < 100) break;
    after = docs[docs.length - 1].id;
  }

  // Sort suggestions by due date
  return suggestions.filter(row => {
    if (row.sourceType === 'DOCUMENT') return true;
    const kind = row.sourceType === 'BILL' ? 'due_date' :
      row.sourceType === 'SUBSCRIPTION' ? 'renewal_date' : 'expiration_date';
    return !suppressed.has(JSON.stringify([kind, row.sourceId, row.dueDate.slice(0, 10)]));
  }).sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());
}

export async function approveReminderSuggestion(
  organizationId: string,
  userId: string,
  suggestion: {
    suggestionId: string;
    channels?: NotificationChannels;
    title?: string;
    category?: ReminderCategory;
    dueDate?: Date;
    reminderLeadDays?: number;
    priority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  },
  timeZone?: string | null,
) {
  // Re-fetch suggestions to ensure the target suggestion is valid
  const allSuggestions = await getReminderSuggestions(organizationId, userId, timeZone);
  const found = allSuggestions.find(s => s.id === suggestion.suggestionId);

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
    metadata: {
      aiSuggested: true,
      aiSuggestionReason: found.reason,
      sourceType: found.sourceType,
      sourceId: found.sourceId,
      suggestionKey: found.id,
      ...(found.deadlineKind ? { deadlineKind: found.deadlineKind } : {}),
    },
    channels: suggestion.channels ?? { inApp: true, email: false, push: false, sms: false },
  }, found.deadlineKind ? found.id : deadlineId(organizationId, found.sourceId, found.sourceType, found.dueDate.slice(0, 10)), timeZone);

  return reminder;
}
