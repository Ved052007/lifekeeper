import { z } from 'zod';
import type { LifeCategoryValue, ReminderPriorityValue } from '@/lib/records/schemas';

// =============================================================================
// REMINDER CATEGORIES (7 Core Lifekeeper Categories)
// =============================================================================
export const ReminderCategoryEnum = z.enum([
  'PAYMENTS',
  'RENEWALS',
  'WARRANTY_EXPIRATIONS',
  'DOCUMENT_EXPIRATIONS',
  'APPOINTMENTS',
  'PERSONAL_EVENTS',
  'CUSTOM',
]);
export type ReminderCategory = z.infer<typeof ReminderCategoryEnum>;

export const REMINDER_CATEGORY_CONFIG: Record<
  ReminderCategory,
  { label: string; icon: string; description: string; defaultLeadDays: number; defaultPriority: ReminderPriorityValue }
> = {
  PAYMENTS: {
    label: 'Payments',
    icon: 'CreditCard',
    description: 'Utility bills, invoices, credit card payments, rent, and loan deadlines',
    defaultLeadDays: 3,
    defaultPriority: 'HIGH',
  },
  RENEWALS: {
    label: 'Renewals',
    icon: 'RefreshCw',
    description: 'Insurance policies, SaaS subscriptions, club memberships, and leases',
    defaultLeadDays: 30,
    defaultPriority: 'HIGH',
  },
  WARRANTY_EXPIRATIONS: {
    label: 'Warranty Expirations',
    icon: 'ShieldAlert',
    description: 'Electronics, home appliances, vehicle coverage, and return windows',
    defaultLeadDays: 14,
    defaultPriority: 'MEDIUM',
  },
  DOCUMENT_EXPIRATIONS: {
    label: 'Document Expirations',
    icon: 'FileBadge',
    description: 'Passports, driver licenses, professional certificates, and IDs',
    defaultLeadDays: 60,
    defaultPriority: 'CRITICAL',
  },
  APPOINTMENTS: {
    label: 'Appointments',
    icon: 'CalendarClock',
    description: 'Health checkups, dental cleanings, vehicle servicing, and inspections',
    defaultLeadDays: 2,
    defaultPriority: 'MEDIUM',
  },
  PERSONAL_EVENTS: {
    label: 'Personal Events',
    icon: 'HeartHandshake',
    description: 'Birthdays, anniversaries, family milestones, and school schedules',
    defaultLeadDays: 7,
    defaultPriority: 'LOW',
  },
  CUSTOM: {
    label: 'Custom Reminders',
    icon: 'BellRing',
    description: 'Custom tasks, periodic reviews, household maintenance, and checklists',
    defaultLeadDays: 1,
    defaultPriority: 'MEDIUM',
  },
};

// =============================================================================
// RECURRENCE RULES
// =============================================================================
export const RecurrenceRuleEnum = z.enum([
  'NONE',
  'DAILY',
  'WEEKLY',
  'BIWEEKLY',
  'MONTHLY',
  'QUARTERLY',
  'SEMI_ANNUAL',
  'ANNUAL',
]);
export type RecurrenceRule = z.infer<typeof RecurrenceRuleEnum>;

// =============================================================================
// NOTIFICATION CHANNELS & PREFERENCES
// =============================================================================
export const NotificationChannelsSchema = z.object({
  inApp: z.boolean().default(true),
  email: z.boolean().default(false),
  push: z.boolean().default(false),
  sms: z.boolean().default(false),
});
export type NotificationChannels = z.infer<typeof NotificationChannelsSchema>;

export const NotificationPreferencesSchema = z.object({
  inApp: z.boolean(),
  email: z.boolean(),
  push: z.boolean(),
  sms: z.boolean(),
  defaultLeadDays: z.number().int().min(0).max(365),
  digestTime: z.string().trim().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Must be HH:MM format'),
  notifyOnOverdue: z.boolean(),
  dailySummaryEmail: z.boolean(),
}).strict();
export type NotificationPreferences = z.infer<typeof NotificationPreferencesSchema>;

// =============================================================================
// DELIVERY HISTORY & LOGS
// =============================================================================
export interface DeliveryRecord {
  id: string;
  channel: 'inApp' | 'email' | 'push' | 'sms';
  status: 'DELIVERED' | 'FAILED' | 'PENDING' | 'ACCEPTED';
  providerId?: string;
  deliveredAt: string;
  recipient?: string;
  notificationId?: string;
  error?: string;
  idempotencyKey?: string;
}

// =============================================================================
// AI SUGGESTION TYPES
// =============================================================================
export interface AIReminderSuggestion {
  id: string;
  title: string;
  description: string;
  category: ReminderCategory;
  dueDate: string; // ISO date string
  reminderLeadDays: number;
  priority: ReminderPriorityValue;
  deadlineKind?: 'due_date' | 'renewal_date' | 'expiration_date';
  reason: string;
  sourceType: 'SUBSCRIPTION' | 'BILL' | 'WARRANTY' | 'ASSET' | 'DOCUMENT';
  sourceId: string;
  sourceLabel: string;
  documentId?: string;
  isApproved?: boolean;
}

// =============================================================================
// CRUD VALIDATION SCHEMAS
// =============================================================================
const optionalTrimmedString = z
  .string()
  .transform((v) => v.trim())
  .refine((v) => v.length > 0, { message: 'Must not be empty string' })
  .nullable()
  .optional();

// Reject coercions such as null -> 1970 and February 30 -> March 2.
const reminderDateInput = z.union([z.date(), z.iso.date(), z.iso.datetime({ offset: true })])
  .transform(value => new Date(value));

// The same reminder can be edited from Reminders or Personal Records.
export function nextReminderVersion(previous: Date) {
  return new Date(Math.max(Date.now(), previous.getTime() + 1));
}

const reservedMetadata = new Set([
  'scheduleRevision', 'deadlineKind', 'sourceType', 'sourceId', 'approvedAt',
  'idempotencyKeys', 'deliveryHistory', 'lastNotifiedAt', 'previousReminderId',
  'snoozedUntil', 'snoozedAt', 'snoozeReason', 'suggestionKey', 'dismissedSuggestionKeys',
  'aiSuggested', 'aiSuggestionReason', 'reminderCategory', 'recurrenceRule',
]);
const customMetadata = z.record(z.string(), z.unknown())
  .refine(value => !Object.keys(value).some(key => reservedMetadata.has(key)), 'Reserved reminder metadata');

export const CreateReminderInputSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200),
  description: optionalTrimmedString,
  category: ReminderCategoryEnum.default('CUSTOM'),
  dueDate: reminderDateInput,
  reminderLeadDays: z.coerce.number().int().min(0).max(365).default(7),
  reminderDate: reminderDateInput.optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).default('MEDIUM'),
  isRecurring: z.boolean().default(false),
  recurrenceRule: RecurrenceRuleEnum.default('NONE'),
  channels: NotificationChannelsSchema.default({ inApp: true, email: false, push: false, sms: false }),
  documentId: optionalTrimmedString,
  assetId: optionalTrimmedString,
  subscriptionId: optionalTrimmedString,
  billId: optionalTrimmedString,
  warrantyId: optionalTrimmedString,
  metadata: customMetadata.optional(),
});
export type CreateReminderInput = z.infer<typeof CreateReminderInputSchema>;

export const UpdateReminderInputSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  description: optionalTrimmedString,
  category: ReminderCategoryEnum.optional(),
  dueDate: reminderDateInput.optional(),
  reminderLeadDays: z.coerce.number().int().min(0).max(365).optional(),
  reminderDate: reminderDateInput.optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).optional(),
  status: z.enum(['UPCOMING', 'DUE_SOON', 'OVERDUE', 'COMPLETED', 'DISMISSED']).optional(),
  isRecurring: z.boolean().optional(),
  recurrenceRule: RecurrenceRuleEnum.optional(),
  channels: z.object({
    inApp: NotificationChannelsSchema.shape.inApp.removeDefault().optional(),
    email: NotificationChannelsSchema.shape.email.removeDefault().optional(),
    push: NotificationChannelsSchema.shape.push.removeDefault().optional(),
    sms: NotificationChannelsSchema.shape.sms.removeDefault().optional(),
  }).optional(),
  documentId: optionalTrimmedString,
  assetId: optionalTrimmedString,
  subscriptionId: optionalTrimmedString,
  billId: optionalTrimmedString,
  warrantyId: optionalTrimmedString,
  metadata: customMetadata.optional(),
});
export type UpdateReminderInput = z.infer<typeof UpdateReminderInputSchema>;

export const SnoozeReminderInputSchema = z.object({
  durationHours: z.coerce.number().min(1).max(720).optional(),
  days: z.coerce.number().min(1).max(365).optional(),
  snoozeUntil: reminderDateInput.refine(date => date.getTime() > Date.now(), "Choose a future date").optional(),
  reason: optionalTrimmedString,
}).strict().refine(input => [input.days, input.durationHours, input.snoozeUntil].filter(v => v !== undefined).length === 1,
  "Choose one snooze interval or a future date");
export type SnoozeReminderInput = z.infer<typeof SnoozeReminderInputSchema>;

export const ApproveSuggestionInputSchema = z.object({
  suggestionId: z.string().trim().min(1),
  title: z.string().trim().min(1).max(200).optional(),
  category: ReminderCategoryEnum.optional(),
  dueDate: reminderDateInput.optional(),
  reminderLeadDays: z.coerce.number().int().min(0).max(365).optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).optional(),
  channels: NotificationChannelsSchema.optional(),
});
export type ApproveSuggestionInput = z.infer<typeof ApproveSuggestionInputSchema>;

export const ListRemindersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  view: z.enum(['all', 'upcoming', 'overdue', 'completed', 'timeline', 'calendar']).default('all'),
  category: ReminderCategoryEnum.or(z.literal('ALL')).default('ALL'),
  priority: z.enum(['ALL', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).default('ALL'),
  status: z.enum(['ALL', 'UPCOMING', 'DUE_SOON', 'OVERDUE', 'COMPLETED', 'DISMISSED']).default('ALL'),
  search: z.string().trim().optional(),
  sortBy: z.enum(['dueDate', 'createdAt', 'priority', 'title']).default('dueDate'),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
  from: reminderDateInput.optional(),
  // A calendar end includes the full printed day. An explicit instant stays exact.
  to: z.union([
    z.iso.date().transform(day => new Date(day + 'T23:59:59.999Z')),
    reminderDateInput,
  ]).optional(),
}).refine(range => !range.from || !range.to || range.from <= range.to, {
  path: ['to'], message: 'End date must be on or after the start date',
});
export type ListRemindersQuery = z.infer<typeof ListRemindersQuerySchema>;

// =============================================================================
// DOMAIN MAPPERS
// =============================================================================
export function mapReminderCategoryToLifeCategory(category: ReminderCategory): LifeCategoryValue {
  switch (category) {
    case 'PAYMENTS':
      return 'TAXES_FINANCE';
    case 'RENEWALS':
      return 'INSURANCE';
    case 'WARRANTY_EXPIRATIONS':
      return 'RECEIPTS_WARRANTIES';
    case 'DOCUMENT_EXPIRATIONS':
      return 'FAMILY_IDENTITY';
    case 'APPOINTMENTS':
      return 'HEALTH_MEDICAL';
    case 'PERSONAL_EVENTS':
      return 'PERSONAL';
    case 'CUSTOM':
    default:
      return 'PERSONAL';
  }
}

export function mapLifeCategoryToReminderCategory(lifeCategory?: string | null, metadata?: any): ReminderCategory {
  if (metadata?.reminderCategory && ReminderCategoryEnum.safeParse(metadata.reminderCategory).success) {
    return metadata.reminderCategory as ReminderCategory;
  }
  switch (lifeCategory) {
    case 'TAXES_FINANCE':
      return 'PAYMENTS';
    case 'INSURANCE':
      return 'RENEWALS';
    case 'RECEIPTS_WARRANTIES':
      return 'WARRANTY_EXPIRATIONS';
    case 'FAMILY_IDENTITY':
    case 'LEGAL_ESTATE':
      return 'DOCUMENT_EXPIRATIONS';
    case 'HEALTH_MEDICAL':
      return 'APPOINTMENTS';
    case 'PERSONAL':
    default:
      return 'CUSTOM';
  }
}

export function computeNextRecurringDate(currentDueDate: Date, rule: RecurrenceRule): Date {
  const next = new Date(currentDueDate.getTime());
  switch (rule) {
    case 'DAILY':
      next.setUTCDate(next.getUTCDate() + 1);
      break;
    case 'WEEKLY':
      next.setUTCDate(next.getUTCDate() + 7);
      break;
    case 'BIWEEKLY':
      next.setUTCDate(next.getUTCDate() + 14);
      break;
    case 'MONTHLY':
    case 'QUARTERLY':
    case 'SEMI_ANNUAL':
    case 'ANNUAL': {
      const months = { MONTHLY: 1, QUARTERLY: 3, SEMI_ANNUAL: 6, ANNUAL: 12 }[rule];
      // Day zero of the following month is the target month's last valid day.
      next.setUTCMonth(next.getUTCMonth() + months + 1, 0);
      next.setUTCDate(Math.min(currentDueDate.getUTCDate(), next.getUTCDate()));
      break;
    }
    case 'NONE':
    default:
      break;
  }
  return next;
}
