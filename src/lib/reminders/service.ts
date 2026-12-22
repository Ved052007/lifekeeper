import { alertReached, daysToDeadline, deadlineFilter, deadlinePassed } from './calendar';
import { actionableReminders } from './deadlines';
import { prisma } from '@/lib/db';
import { verifyReminderLinks } from '@/lib/records/service';
import {
  CreateReminderInput,
  UpdateReminderInput,
  SnoozeReminderInput,
  ListRemindersQuery,
  NotificationPreferences,
  ReminderCategory,
  mapReminderCategoryToLifeCategory,
  mapLifeCategoryToReminderCategory,
  computeNextRecurringDate,
  nextReminderVersion,
  DeliveryRecord,
} from './types';
import { computeReminderDate } from '@/lib/records/schemas';

export interface ReminderItem {
  id: string;
  organizationId: string;
  userId: string;
  title: string;
  description: string | null;
  category: ReminderCategory;
  dueDate: string;
  reminderDate: string | null;
  reminderLeadDays: number;
  channels: { inApp: boolean; email: boolean; push?: boolean; sms?: boolean };
  status: 'UPCOMING' | 'DUE_SOON' | 'OVERDUE' | 'COMPLETED' | 'DISMISSED';
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  isRecurring: boolean;
  recurrenceRule: string | null;
  isSnoozed: boolean;
  snoozedUntil: string | null;
  isOverdue: boolean;
  daysOverdue: number;
  daysUntilDue: number;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  deliveryCount: number;
  lastDeliveredAt: string | null;
  deliveryHistory: DeliveryRecord[];
  aiSuggested?: boolean;
  aiSuggestionReason?: string;
  documentId: string | null;
  assetId: string | null;
  subscriptionId: string | null;
  billId: string | null;
  warrantyId: string | null;
  document: { id: string; name: string; mimeType: string; documentType: string } | null;
  asset: { id: string; name: string; category: string } | null;
  subscription: { id: string; name: string; provider: string } | null;
  bill: { id: string; provider: string; amount: number; currency: string } | null;
  warranty: { id: string; product: string; expirationDate: string | null } | null;
}

function toIso(val: unknown): string | null {
  if (!val) return null;
  if (val instanceof Date) return isNaN(val.getTime()) ? null : val.toISOString();
  if (typeof val === 'string' || typeof val === 'number') {
    const d = new Date(val);
    return isNaN(d.getTime()) ? null : d.toISOString();
  }
  return null;
}

function enrichReminderRecord(raw: any, now: Date = new Date(), timeZone?: string | null): ReminderItem {
  const metadata = (raw.extractedMetadata as Record<string, any>) || {};
  const category = mapLifeCategoryToReminderCategory(raw.category, metadata);
  const channels = (raw.reminderChannels as any) || { inApp: true, email: false, push: false, sms: false };
  const deliveryHistory: DeliveryRecord[] = Array.isArray(metadata.deliveryHistory) ? metadata.deliveryHistory : [];

  const due = new Date(raw.dueDate);
  const diffDays = daysToDeadline(due, now, timeZone);

  const snoozedUntilStr = metadata.snoozedUntil || null;
  const isSnoozed = raw.status !== 'COMPLETED' && raw.status !== 'DISMISSED' && snoozedUntilStr ? new Date(snoozedUntilStr).getTime() > now.getTime() : false;

  let computedStatus = raw.status as 'UPCOMING' | 'DUE_SOON' | 'OVERDUE' | 'COMPLETED' | 'DISMISSED';
  if (computedStatus !== 'COMPLETED' && computedStatus !== 'DISMISSED') {
    if (isSnoozed) {
      computedStatus = 'UPCOMING';
    } else if (deadlinePassed(due, now, timeZone)) {
      computedStatus = 'OVERDUE';
    } else if (alertReached(new Date(raw.reminderDate ?? computeReminderDate(due, raw.reminderLeadDays ?? 7)), now, timeZone)) {
      computedStatus = 'DUE_SOON';
    } else {
      computedStatus = 'UPCOMING';
    }
  }

  const isOverdue = computedStatus === 'OVERDUE';
  const daysOverdue = isOverdue ? Math.max(1, -diffDays) : 0;
  const daysUntilDue = diffDays;

  return {
    id: raw.id,
    organizationId: raw.organizationId,
    userId: raw.userId,
    title: raw.title,
    description: raw.description,
    category,
    dueDate: raw.dueDate.toISOString(),
    reminderDate: raw.reminderDate ? raw.reminderDate.toISOString() : null,
    reminderLeadDays: raw.reminderLeadDays ?? 7,
    channels: {
      inApp: Boolean(channels.inApp ?? true),
      email: channels.email === true,
      push: Boolean(channels.push ?? false),
      sms: Boolean(channels.sms ?? false),
    },
    status: computedStatus,
    priority: raw.priority || 'MEDIUM',
    isRecurring: Boolean(raw.isRecurring),
    recurrenceRule: raw.recurrenceRule || null,
    isSnoozed,
    snoozedUntil: snoozedUntilStr,
    isOverdue,
    daysOverdue,
    daysUntilDue,
    createdAt: toIso(raw.createdAt) || new Date().toISOString(),
    updatedAt: toIso(raw.updatedAt) || new Date().toISOString(),
    completedAt: toIso(raw.completedAt),
    deliveryCount: deliveryHistory.length,
    lastDeliveredAt: metadata.lastNotifiedAt || null,
    deliveryHistory,
    aiSuggested: Boolean(metadata.aiSuggested),
    aiSuggestionReason: metadata.aiSuggestionReason || undefined,
    documentId: raw.documentId,
    assetId: raw.assetId,
    subscriptionId: raw.subscriptionId,
    billId: raw.billId,
    warrantyId: raw.warrantyId,
    document: raw.document ? {
      id: raw.document.id,
      name: raw.document.name,
      mimeType: raw.document.mimeType,
      documentType: raw.document.documentType,
    } : null,
    asset: raw.asset ? {
      id: raw.asset.id,
      name: raw.asset.name,
      category: raw.asset.category,
    } : null,
    subscription: raw.subscription ? {
      id: raw.subscription.id,
      name: raw.subscription.name,
      provider: raw.subscription.provider,
    } : null,
    bill: raw.bill ? {
      id: raw.bill.id,
      provider: raw.bill.provider,
      amount: raw.bill.amount,
      currency: raw.bill.currency,
    } : null,
    warranty: raw.warranty ? {
      id: raw.warranty.id,
      product: raw.warranty.product,
      expirationDate: toIso(raw.warranty.expirationDate),
    } : null,
  };
}

export async function listReminders(
  organizationId: string,
  params: ListRemindersQuery,
  timeZone?: string | null,
): Promise<{
  items: ReminderItem[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
  counts: {
    total: number;
    upcoming: number;
    overdue: number;
    completed: number;
    dueThisWeek: number;
  };
}> {
  const now = new Date();
  const page = Math.max(1, params.page || 1);
  const limit = Math.min(100, Math.max(1, params.limit || 20));
  const skip = (page - 1) * limit;

  const where: any = { organizationId };

  // View-based filtering
  if (params.view === 'upcoming') {
    where.AND = [actionableReminders(now), deadlineFilter(now, false, timeZone)];
  } else if (params.view === 'overdue') {
    where.AND = [actionableReminders(now), deadlineFilter(now, true, timeZone)];
  } else if (params.view === 'completed') {
    where.status = 'COMPLETED';
  } else if (params.view === 'calendar') {
    if (params.from || params.to) {
      where.dueDate = {};
      if (params.from) where.dueDate.gte = params.from;
      if (params.to) where.dueDate.lte = params.to;
    }
  }

  // Priority filter
  if (params.priority && params.priority !== 'ALL') {
    where.priority = params.priority;
  }

  // Status filter (if not already set by view)
  if (params.status && params.status !== 'ALL' && params.view === 'all') {
    where.status = params.status;
  }

  // Search filter
  if (params.search) {
    where.OR = [
      { title: { contains: params.search, mode: 'insensitive' } },
      { description: { contains: params.search, mode: 'insensitive' } },
    ];
  }

  // Date range filter
  if (params.from && !where.dueDate?.gte) {
    where.dueDate = { ...(where.dueDate || {}), gte: params.from };
  }
  if (params.to && !where.dueDate?.lte) {
    where.dueDate = { ...(where.dueDate || {}), lte: params.to };
  }

  // Category filter
  if (params.category && params.category !== 'ALL') {
    const lifeCategory = mapReminderCategoryToLifeCategory(params.category as ReminderCategory);
    where.AND = [...(where.AND ?? []), { OR: [
      { category: lifeCategory },
      { extractedMetadata: { path: ['reminderCategory'], equals: params.category } },
    ] }];
  }

  // Ordering
  let orderBy: any = { dueDate: params.sortOrder || 'asc' };
  if (params.sortBy === 'createdAt') {
    orderBy = { createdAt: params.sortOrder || 'desc' };
  } else if (params.sortBy === 'priority') {
    orderBy = { priority: params.sortOrder || 'desc' };
  } else if (params.sortBy === 'title') {
    orderBy = { title: params.sortOrder || 'asc' };
  }

  const [rawItems, total, totalAll, upcomingCount, overdueCount, completedCount] = await Promise.all([
    prisma.lifeReminder.findMany({
      where,
      skip,
      take: limit,
      orderBy: [orderBy, { id: 'asc' }],
      include: {
        document: { select: { id: true, name: true, mimeType: true, documentType: true } },
        asset: { select: { id: true, name: true, category: true } },
        subscription: { select: { id: true, name: true, provider: true } },
        bill: { select: { id: true, provider: true, amount: true, currency: true } },
        warranty: { select: { id: true, product: true, expirationDate: true } },
      },
    }),
    prisma.lifeReminder.count({ where }),
    prisma.lifeReminder.count({ where: { organizationId } }),
    prisma.lifeReminder.count({
      where: {
        organizationId,
        ...actionableReminders(now),
        AND: [deadlineFilter(now, false, timeZone)],
      },
    }),
    prisma.lifeReminder.count({
      where: {
        organizationId,
        ...actionableReminders(now),
        AND: [deadlineFilter(now, true, timeZone)],
      },
    }),
    prisma.lifeReminder.count({
      where: {
        organizationId,
        status: 'COMPLETED',
      },
    }),
  ]);

  const oneWeekFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const dueThisWeekCount = await prisma.lifeReminder.count({
    where: {
      organizationId,
      ...actionableReminders(now),
      AND: [deadlineFilter(now, false, timeZone)],
      dueDate: { lte: oneWeekFromNow },
    },
  });

  const items = rawItems.map((item) => enrichReminderRecord(item, now, timeZone));

  return {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
    counts: {
      total: totalAll,
      upcoming: upcomingCount,
      overdue: overdueCount,
      completed: completedCount,
      dueThisWeek: dueThisWeekCount,
    },
  };
}

export async function getReminder(organizationId: string, id: string, timeZone?: string | null): Promise<ReminderItem | null> {
  const raw = await prisma.lifeReminder.findFirst({
    where: { id, organizationId },
    include: {
      document: { select: { id: true, name: true, mimeType: true, documentType: true } },
      asset: { select: { id: true, name: true, category: true } },
      subscription: { select: { id: true, name: true, provider: true } },
      bill: { select: { id: true, provider: true, amount: true, currency: true } },
      warranty: { select: { id: true, product: true, expirationDate: true } },
    },
  });

  if (!raw) return null;
  return enrichReminderRecord(raw, new Date(), timeZone);
}

export async function createReminder(
  organizationId: string,
  userId: string,
  input: CreateReminderInput,
  id?: string,
  timeZone?: string | null,
): Promise<ReminderItem> {
  const reminderDate =
    input.reminderDate || computeReminderDate(input.dueDate, input.reminderLeadDays ?? 7);

  const lifeCategory = mapReminderCategoryToLifeCategory(input.category);
  const metadata: Record<string, any> = {
    ...(input.metadata || {}),
    reminderCategory: input.category,
    recurrenceRule: input.recurrenceRule,
    deliveryHistory: [],
  };

  await verifyReminderLinks(organizationId, input);
  const created = await prisma.lifeReminder.create({
    data: {
      ...(id ? { id } : {}),
      organizationId,
      userId,
      title: input.title,
      description: input.description || null,
      category: lifeCategory,
      dueDate: input.dueDate,
      reminderDate,
      reminderLeadDays: input.reminderLeadDays ?? 7,
      reminderChannels: input.channels,
      status: 'UPCOMING',
      priority: input.priority || 'MEDIUM',
      isRecurring: Boolean(input.isRecurring),
      recurrenceRule: input.isRecurring && input.recurrenceRule !== 'NONE' ? input.recurrenceRule : null,
      extractedMetadata: metadata,
      documentId: input.documentId || null,
      assetId: input.assetId || null,
      subscriptionId: input.subscriptionId || null,
      billId: input.billId || null,
      warrantyId: input.warrantyId || null,
    },
    include: {
      document: { select: { id: true, name: true, mimeType: true, documentType: true } },
      asset: { select: { id: true, name: true, category: true } },
      subscription: { select: { id: true, name: true, provider: true } },
      bill: { select: { id: true, provider: true, amount: true, currency: true } },
      warranty: { select: { id: true, product: true, expirationDate: true } },
    },
  });

  return enrichReminderRecord(created, new Date(), timeZone);
}

export async function updateReminder(
  organizationId: string,
  id: string,
  input: UpdateReminderInput,
  timeZone?: string | null,
): Promise<ReminderItem | null> {
  const existing = await prisma.lifeReminder.findFirst({
    where: { id, organizationId },
  });
  if (!existing) return null;
  await verifyReminderLinks(organizationId, input);

  const metadata = (existing.extractedMetadata as Record<string, any>) || {};
  if (input.category) {
    metadata.reminderCategory = input.category;
  }
  if (input.recurrenceRule) {
    metadata.recurrenceRule = input.recurrenceRule;
  }
  if (input.metadata) {
    Object.assign(metadata, input.metadata);
  }

  const effectiveDueDate = input.dueDate || existing.dueDate;
  const effectiveLead = input.reminderLeadDays !== undefined ? input.reminderLeadDays : existing.reminderLeadDays;
  const changedSchedule = effectiveDueDate.getTime() !== existing.dueDate.getTime() || effectiveLead !== existing.reminderLeadDays;
  const reminderDate = input.reminderDate ?? (changedSchedule
    ? computeReminderDate(effectiveDueDate, effectiveLead)
    : existing.reminderDate);

  const updatedAt = nextReminderVersion(existing.updatedAt);
  // A new occurrence must not reuse an earlier delivery key on the same day.
  // Keep the old receipts, and leave the key alone for unrelated edits.
  if (changedSchedule || reminderDate?.getTime() !== existing.reminderDate?.getTime()) {
    metadata.scheduleRevision = updatedAt.getTime();
  }

  const lifeCategory = input.category
    ? mapReminderCategoryToLifeCategory(input.category)
    : existing.category;

  const updated = await prisma.lifeReminder.update({
    where: { id, organizationId, updatedAt: existing.updatedAt },
    data: {
      updatedAt,
      title: input.title !== undefined ? input.title : existing.title,
      description: input.description !== undefined ? input.description : existing.description,
      category: lifeCategory,
      dueDate: effectiveDueDate,
      reminderDate,
      reminderLeadDays: effectiveLead,
      priority: input.priority || existing.priority,
      status: input.status || existing.status,
      isRecurring: input.isRecurring !== undefined ? input.isRecurring : existing.isRecurring,
      recurrenceRule:
        input.recurrenceRule !== undefined
          ? input.recurrenceRule !== 'NONE' ? input.recurrenceRule : null
          : existing.recurrenceRule,
      reminderChannels: input.channels
        ? { ...((existing.reminderChannels as any) || {}), ...input.channels }
        : existing.reminderChannels,
      extractedMetadata: metadata,
      documentId: input.documentId,
      assetId: input.assetId,
      subscriptionId: input.subscriptionId,
      billId: input.billId,
      warrantyId: input.warrantyId,
    },
    include: {
      document: { select: { id: true, name: true, mimeType: true, documentType: true } },
      asset: { select: { id: true, name: true, category: true } },
      subscription: { select: { id: true, name: true, provider: true } },
      bill: { select: { id: true, provider: true, amount: true, currency: true } },
      warranty: { select: { id: true, product: true, expirationDate: true } },
    },
  });

  return enrichReminderRecord(updated, new Date(), timeZone);
}

export async function deleteReminder(organizationId: string, id: string): Promise<boolean> {
  const existing = await prisma.lifeReminder.findFirst({
    where: { id, organizationId },
  });
  if (!existing) return false;

  await prisma.lifeReminder.delete({ where: { id, organizationId, updatedAt: existing.updatedAt } });
  return true;
}

export async function snoozeReminder(
  organizationId: string,
  id: string,
  input: SnoozeReminderInput,
  timeZone?: string | null,
): Promise<ReminderItem | null> {
  const existing = await prisma.lifeReminder.findFirst({
    where: { id, organizationId },
  });
  if (!existing) return null;

  if (existing.status === 'COMPLETED' || existing.status === 'DISMISSED') {
    throw new Error('Reopen this reminder before snoozing it.');
  }
  const now = new Date();
  let snoozeUntilDate: Date;

  if (input.snoozeUntil) {
    snoozeUntilDate = new Date(input.snoozeUntil);
  } else if (input.days) {
    snoozeUntilDate = new Date(now.getTime() + input.days * 24 * 60 * 60 * 1000);
  } else if (input.durationHours) {
    snoozeUntilDate = new Date(now.getTime() + input.durationHours * 60 * 60 * 1000);
  } else {
    // Default to +1 day
    snoozeUntilDate = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  }

  const metadata = (existing.extractedMetadata as Record<string, any>) || {};
  metadata.snoozedUntil = snoozeUntilDate.toISOString();
  metadata.snoozedAt = now.toISOString();
  if (input.reason) metadata.snoozeReason = input.reason;

  const updated = await prisma.lifeReminder.update({
    where: { id, organizationId, updatedAt: existing.updatedAt },
    data: {
      updatedAt: nextReminderVersion(existing.updatedAt),
      reminderDate: snoozeUntilDate,
      status: 'UPCOMING', // reset status to UPCOMING while snoozed
      extractedMetadata: metadata,
    },
    include: {
      document: { select: { id: true, name: true, mimeType: true, documentType: true } },
      asset: { select: { id: true, name: true, category: true } },
      subscription: { select: { id: true, name: true, provider: true } },
      bill: { select: { id: true, provider: true, amount: true, currency: true } },
      warranty: { select: { id: true, product: true, expirationDate: true } },
    },
  });

  return enrichReminderRecord(updated, new Date(), timeZone);
}

export async function completeReminder(
  organizationId: string,
  id: string,
  timeZone?: string | null,
): Promise<{ reminder: ReminderItem; nextRecurringInstance: ReminderItem | null }> {
  return prisma.$transaction(async tx => {
    const existing = await tx.lifeReminder.findFirst({
      where: { id, organizationId },
    });
    if (!existing) throw new Error('Reminder not found');

    if (existing.status === 'COMPLETED') return { reminder: enrichReminderRecord(existing, new Date(), timeZone), nextRecurringInstance: null };
    const now = new Date();
    const completed = await tx.lifeReminder.update({
      where: { id, organizationId, updatedAt: existing.updatedAt },
      data: {
        updatedAt: nextReminderVersion(existing.updatedAt),
        status: 'COMPLETED',
        completedAt: now,
      },
      include: {
        document: { select: { id: true, name: true, mimeType: true, documentType: true } },
        asset: { select: { id: true, name: true, category: true } },
        subscription: { select: { id: true, name: true, provider: true } },
        bill: { select: { id: true, provider: true, amount: true, currency: true } },
        warranty: { select: { id: true, product: true, expirationDate: true } },
      },
    });

    let nextRecurringInstance: ReminderItem | null = null;

    // Handle recurring reminders: schedule the next instance automatically!
    if (existing.isRecurring && existing.recurrenceRule && existing.recurrenceRule !== 'NONE') {
      // Reopening and completing again must not fork the recurring series.
      const successor = await tx.lifeReminder.findFirst({
        where: { organizationId, extractedMetadata: { path: ['previousReminderId'], equals: id } },
        select: { id: true },
      });
      if (successor) return { reminder: enrichReminderRecord(completed, new Date(), timeZone), nextRecurringInstance: null };
      const nextDueDate = computeNextRecurringDate(existing.dueDate, existing.recurrenceRule as any);
      const nextReminderDate = computeReminderDate(nextDueDate, existing.reminderLeadDays);

      const metadata = (existing.extractedMetadata as Record<string, any>) || {};
      const nextMetadata = {
        ...metadata,
        previousReminderId: existing.id,
        idempotencyKeys: [],
        deliveryHistory: [],
        snoozedUntil: null,
        lastNotifiedAt: null,
      };

      const nextCreated = await tx.lifeReminder.create({
        data: {
          organizationId: existing.organizationId,
          userId: existing.userId,
          title: existing.title,
          description: existing.description,
          category: existing.category,
          dueDate: nextDueDate,
          reminderDate: nextReminderDate,
          reminderLeadDays: existing.reminderLeadDays,
          reminderChannels: existing.reminderChannels || { inApp: true, email: false },
          status: 'UPCOMING',
          priority: existing.priority,
          isRecurring: true,
          recurrenceRule: existing.recurrenceRule,
          extractedMetadata: nextMetadata,
          documentId: existing.documentId,
          assetId: existing.assetId,
          subscriptionId: existing.subscriptionId,
          billId: existing.billId,
          warrantyId: existing.warrantyId,
        },
        include: {
          document: { select: { id: true, name: true, mimeType: true, documentType: true } },
          asset: { select: { id: true, name: true, category: true } },
          subscription: { select: { id: true, name: true, provider: true } },
          bill: { select: { id: true, provider: true, amount: true, currency: true } },
          warranty: { select: { id: true, product: true, expirationDate: true } },
        },
      });

      nextRecurringInstance = enrichReminderRecord(nextCreated, new Date(), timeZone);
    }

    return {
      reminder: enrichReminderRecord(completed, new Date(), timeZone),
      nextRecurringInstance,
    };
  });
}

export async function dismissReminder(organizationId: string, id: string, timeZone?: string | null): Promise<ReminderItem | null> {
  const existing = await prisma.lifeReminder.findFirst({
    where: { id, organizationId },
  });
  if (!existing) return null;

  const updated = await prisma.lifeReminder.update({
    where: { id, organizationId, updatedAt: existing.updatedAt },
    data: {
      updatedAt: nextReminderVersion(existing.updatedAt),
      status: 'DISMISSED',
    },
    include: {
      document: { select: { id: true, name: true, mimeType: true, documentType: true } },
      asset: { select: { id: true, name: true, category: true } },
      subscription: { select: { id: true, name: true, provider: true } },
      bill: { select: { id: true, provider: true, amount: true, currency: true } },
      warranty: { select: { id: true, product: true, expirationDate: true } },
    },
  });

  return enrichReminderRecord(updated, new Date(), timeZone);
}

export async function reopenReminder(organizationId: string, id: string, timeZone?: string | null): Promise<ReminderItem | null> {
  const existing = await prisma.lifeReminder.findFirst({
    where: { id, organizationId },
  });
  if (!existing) return null;

  const updated = await prisma.lifeReminder.update({
    where: { id, organizationId, updatedAt: existing.updatedAt },
    data: {
      updatedAt: nextReminderVersion(existing.updatedAt),
      status: 'UPCOMING',
      completedAt: null,
    },
    include: {
      document: { select: { id: true, name: true, mimeType: true, documentType: true } },
      asset: { select: { id: true, name: true, category: true } },
      subscription: { select: { id: true, name: true, provider: true } },
      bill: { select: { id: true, provider: true, amount: true, currency: true } },
      warranty: { select: { id: true, product: true, expirationDate: true } },
    },
  });

  return enrichReminderRecord(updated, new Date(), timeZone);
}

export async function getUserNotificationPreferences(
  userId: string,
  organizationId: string
): Promise<NotificationPreferences> {
  const [pref, orgSetting] = await Promise.all([
    prisma.notificationPreference.findFirst({
      where: { userId, organizationId, category: 'GENERAL' },
    }),
    prisma.organizationSettings
      ?.findUnique?.({
        where: {
          organizationId_category: {
            organizationId,
            category: `REMINDER_PREFS_${userId}`,
          },
        },
      })
      ?? Promise.resolve(null),
  ]);

  const extra = (orgSetting?.settings ?? {}) as Record<string, unknown>;
  const defaultLeadDays =
    typeof extra.defaultLeadDays === 'number' && Number.isFinite(extra.defaultLeadDays)
      ? extra.defaultLeadDays
      : 7;
  const notifyOnOverdue =
    typeof extra.notifyOnOverdue === 'boolean' ? extra.notifyOnOverdue : true;
  const dailySummaryEmail =
    typeof extra.dailySummaryEmail === 'boolean' ? extra.dailySummaryEmail : false;

  if (!pref) {
    return {
      inApp: true,
      email: true,
      push: false,
      sms: false,
      defaultLeadDays,
      digestTime: '09:00',
      notifyOnOverdue,
      dailySummaryEmail,
    };
  }

  return {
    inApp: pref.inApp,
    email: pref.email,
    push: pref.push,
    sms: pref.sms,
    defaultLeadDays,
    digestTime: pref.digestTime || '09:00',
    notifyOnOverdue,
    dailySummaryEmail,
  };
}

export async function updateUserNotificationPreferences(
  userId: string,
  organizationId: string,
  prefs: NotificationPreferences
): Promise<NotificationPreferences> {
  await prisma.$transaction([
    prisma.notificationPreference.upsert({
      where: {
        userId_category: {
          userId,
          category: 'GENERAL',
        },
      },
      create: {
        userId,
        organizationId,
        category: 'GENERAL',
        inApp: prefs.inApp,
        email: prefs.email,
        push: prefs.push,
        sms: prefs.sms,
        digestTime: prefs.digestTime,
      },
      update: {
        // A workspace transfer can leave an earlier user + category row.
        organizationId,
        inApp: prefs.inApp,
        email: prefs.email,
        push: prefs.push,
        sms: prefs.sms,
        digestTime: prefs.digestTime,
      },
    }),
    prisma.organizationSettings.upsert({
      where: {
        organizationId_category: {
          organizationId,
          category: `REMINDER_PREFS_${userId}`,
        },
      },
      create: {
        organizationId,
        category: `REMINDER_PREFS_${userId}`,
        createdBy: userId,
        updatedBy: userId,
        settings: {
          defaultLeadDays: prefs.defaultLeadDays,
          notifyOnOverdue: prefs.notifyOnOverdue,
          dailySummaryEmail: prefs.dailySummaryEmail,
        },
      },
      update: {
        updatedBy: userId,
        settings: {
          defaultLeadDays: prefs.defaultLeadDays,
          notifyOnOverdue: prefs.notifyOnOverdue,
          dailySummaryEmail: prefs.dailySummaryEmail,
        },
      },
    }),
  ]);

  return prefs;
}
