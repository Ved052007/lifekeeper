import { prisma } from '@/lib/db';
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

function enrichReminderRecord(raw: any, now: Date = new Date()): ReminderItem {
  const metadata = (raw.extractedMetadata as Record<string, any>) || {};
  const category = mapLifeCategoryToReminderCategory(raw.category, metadata);
  const channels = (raw.reminderChannels as any) || { inApp: true, email: true, push: false, sms: false };
  const deliveryHistory: DeliveryRecord[] = Array.isArray(metadata.deliveryHistory) ? metadata.deliveryHistory : [];

  const due = new Date(raw.dueDate);
  const diffMs = due.getTime() - now.getTime();
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  const snoozedUntilStr = metadata.snoozedUntil || null;
  const isSnoozed = snoozedUntilStr ? new Date(snoozedUntilStr).getTime() > now.getTime() : false;

  let computedStatus = raw.status as 'UPCOMING' | 'DUE_SOON' | 'OVERDUE' | 'COMPLETED' | 'DISMISSED';
  if (computedStatus !== 'COMPLETED' && computedStatus !== 'DISMISSED') {
    if (diffMs < 0) {
      computedStatus = 'OVERDUE';
    } else if (raw.reminderDate && new Date(raw.reminderDate).getTime() <= now.getTime()) {
      computedStatus = 'DUE_SOON';
    } else {
      computedStatus = 'UPCOMING';
    }
  }

  const isOverdue = computedStatus === 'OVERDUE';
  const daysOverdue = isOverdue ? Math.max(1, Math.floor(Math.abs(diffMs) / (1000 * 60 * 60 * 24))) : 0;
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
      email: Boolean(channels.email ?? true),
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
  params: ListRemindersQuery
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
    where.status = { notIn: ['COMPLETED', 'DISMISSED'] };
    where.dueDate = { gte: now };
  } else if (params.view === 'overdue') {
    where.status = { notIn: ['COMPLETED', 'DISMISSED'] };
    where.dueDate = { lt: now };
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
    where.OR = [
      { category: lifeCategory },
      { extractedMetadata: { path: ['reminderCategory'], equals: params.category } },
    ];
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
      orderBy,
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
        status: { notIn: ['COMPLETED', 'DISMISSED'] },
        dueDate: { gte: now },
      },
    }),
    prisma.lifeReminder.count({
      where: {
        organizationId,
        status: { notIn: ['COMPLETED', 'DISMISSED'] },
        dueDate: { lt: now },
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
      status: { notIn: ['COMPLETED', 'DISMISSED'] },
      dueDate: { gte: now, lte: oneWeekFromNow },
    },
  });

  const items = rawItems.map((item) => enrichReminderRecord(item, now));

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

export async function getReminder(organizationId: string, id: string): Promise<ReminderItem | null> {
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
  return enrichReminderRecord(raw);
}

export async function createReminder(
  organizationId: string,
  userId: string,
  input: CreateReminderInput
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

  const created = await prisma.lifeReminder.create({
    data: {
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

  return enrichReminderRecord(created);
}

export async function updateReminder(
  organizationId: string,
  id: string,
  input: UpdateReminderInput
): Promise<ReminderItem | null> {
  const existing = await prisma.lifeReminder.findFirst({
    where: { id, organizationId },
  });
  if (!existing) return null;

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
  const reminderDate = input.reminderDate || computeReminderDate(effectiveDueDate, effectiveLead);

  const lifeCategory = input.category
    ? mapReminderCategoryToLifeCategory(input.category)
    : existing.category;

  const updated = await prisma.lifeReminder.update({
    where: { id },
    data: {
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
      documentId: input.documentId !== undefined ? input.documentId : existing.documentId,
      assetId: input.assetId !== undefined ? input.assetId : existing.assetId,
      subscriptionId: input.subscriptionId !== undefined ? input.subscriptionId : existing.subscriptionId,
      billId: input.billId !== undefined ? input.billId : existing.billId,
      warrantyId: input.warrantyId !== undefined ? input.warrantyId : existing.warrantyId,
    },
    include: {
      document: { select: { id: true, name: true, mimeType: true, documentType: true } },
      asset: { select: { id: true, name: true, category: true } },
      subscription: { select: { id: true, name: true, provider: true } },
      bill: { select: { id: true, provider: true, amount: true, currency: true } },
      warranty: { select: { id: true, product: true, expirationDate: true } },
    },
  });

  return enrichReminderRecord(updated);
}

export async function deleteReminder(organizationId: string, id: string): Promise<boolean> {
  const existing = await prisma.lifeReminder.findFirst({
    where: { id, organizationId },
  });
  if (!existing) return false;

  await prisma.lifeReminder.delete({ where: { id } });
  return true;
}

export async function snoozeReminder(
  organizationId: string,
  id: string,
  input: SnoozeReminderInput
): Promise<ReminderItem | null> {
  const existing = await prisma.lifeReminder.findFirst({
    where: { id, organizationId },
  });
  if (!existing) return null;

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
    where: { id },
    data: {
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

  return enrichReminderRecord(updated);
}

export async function completeReminder(
  organizationId: string,
  id: string
): Promise<{ reminder: ReminderItem; nextRecurringInstance: ReminderItem | null }> {
  const existing = await prisma.lifeReminder.findFirst({
    where: { id, organizationId },
  });
  if (!existing) throw new Error('Reminder not found');

  const now = new Date();
  const completed = await prisma.lifeReminder.update({
    where: { id },
    data: {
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
    const nextDueDate = computeNextRecurringDate(existing.dueDate, existing.recurrenceRule as any);
    const nextReminderDate = computeReminderDate(nextDueDate, existing.reminderLeadDays);

    const metadata = (existing.extractedMetadata as Record<string, any>) || {};
    const nextMetadata = {
      ...metadata,
      previousReminderId: existing.id,
      deliveryHistory: [],
      snoozedUntil: null,
      lastNotifiedAt: null,
    };

    const nextCreated = await prisma.lifeReminder.create({
      data: {
        organizationId: existing.organizationId,
        userId: existing.userId,
        title: existing.title,
        description: existing.description,
        category: existing.category,
        dueDate: nextDueDate,
        reminderDate: nextReminderDate,
        reminderLeadDays: existing.reminderLeadDays,
        reminderChannels: existing.reminderChannels || { inApp: true, email: true },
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

    nextRecurringInstance = enrichReminderRecord(nextCreated);
  }

  return {
    reminder: enrichReminderRecord(completed),
    nextRecurringInstance,
  };
}

export async function dismissReminder(organizationId: string, id: string): Promise<ReminderItem | null> {
  const existing = await prisma.lifeReminder.findFirst({
    where: { id, organizationId },
  });
  if (!existing) return null;

  const updated = await prisma.lifeReminder.update({
    where: { id },
    data: {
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

  return enrichReminderRecord(updated);
}

export async function reopenReminder(organizationId: string, id: string): Promise<ReminderItem | null> {
  const existing = await prisma.lifeReminder.findFirst({
    where: { id, organizationId },
  });
  if (!existing) return null;

  const updated = await prisma.lifeReminder.update({
    where: { id },
    data: {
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

  return enrichReminderRecord(updated);
}

export async function getUserNotificationPreferences(
  userId: string,
  organizationId: string
): Promise<NotificationPreferences> {
  const [pref, orgSetting] = await Promise.all([
    prisma.notificationPreference.findFirst({
      where: { userId, category: 'GENERAL' },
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
      .catch(() => null) ?? Promise.resolve(null),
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
  await Promise.all([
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
        inApp: prefs.inApp,
        email: prefs.email,
        push: prefs.push,
        sms: prefs.sms,
        digestTime: prefs.digestTime,
      },
    }),
    prisma.organizationSettings?.upsert?.({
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
    }) ?? Promise.resolve(null),
  ]);

  return prefs;
}
