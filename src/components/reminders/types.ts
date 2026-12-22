import type {
  ReminderCategory,
  NotificationChannels,
  DeliveryRecord,
} from '@/lib/reminders/types';
import type { LinkedDocumentSummary } from '@/components/records/types';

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
  channels: NotificationChannels;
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
  document: LinkedDocumentSummary | null;
  asset: { id: string; name: string; category: string } | null;
  subscription: { id: string; name: string; provider: string } | null;
  bill: { id: string; provider: string; amount: number; currency: string } | null;
  warranty: { id: string; product: string; expirationDate: string | null } | null;
}

export type TimelineViewMode = 'upcoming' | 'overdue' | 'completed' | 'calendar' | 'timeline';

export const CATEGORY_BADGE_STYLE: Record<ReminderCategory, { bg: string; text: string; border: string; label: string }> = {
  PAYMENTS: {
    bg: 'bg-emerald-50 dark:bg-emerald-950/40',
    text: 'text-emerald-800 dark:text-emerald-300',
    border: 'border-emerald-200 dark:border-emerald-800',
    label: 'Payment',
  },
  RENEWALS: {
    bg: 'bg-sky-50 dark:bg-sky-950/40',
    text: 'text-sky-800 dark:text-sky-300',
    border: 'border-sky-200 dark:border-sky-800',
    label: 'Renewal',
  },
  WARRANTY_EXPIRATIONS: {
    bg: 'bg-indigo-50 dark:bg-indigo-950/40',
    text: 'text-indigo-800 dark:text-indigo-300',
    border: 'border-indigo-200 dark:border-indigo-800',
    label: 'Warranty Expiration',
  },
  DOCUMENT_EXPIRATIONS: {
    bg: 'bg-purple-50 dark:bg-purple-950/40',
    text: 'text-purple-800 dark:text-purple-300',
    border: 'border-purple-200 dark:border-purple-800',
    label: 'Document Expiration',
  },
  APPOINTMENTS: {
    bg: 'bg-teal-50 dark:bg-teal-950/40',
    text: 'text-teal-800 dark:text-teal-300',
    border: 'border-teal-200 dark:border-teal-800',
    label: 'Appointment',
  },
  PERSONAL_EVENTS: {
    bg: 'bg-rose-50 dark:bg-rose-950/40',
    text: 'text-rose-800 dark:text-rose-300',
    border: 'border-rose-200 dark:border-rose-800',
    label: 'Personal Event',
  },
  CUSTOM: {
    bg: 'bg-stone-100 dark:bg-stone-800',
    text: 'text-stone-800 dark:text-stone-200',
    border: 'border-stone-200 dark:border-stone-700',
    label: 'Custom Reminder',
  },
};

export const PRIORITY_BADGE_STYLE: Record<string, string> = {
  CRITICAL: 'bg-[#B9785C]/20 text-[#7F3F25] border-[#B9785C]/40',
  HIGH: 'bg-amber-100/80 text-amber-900 border-amber-300',
  MEDIUM: 'bg-sage text-forest border-forest/20',
  LOW: 'bg-stone-100 text-stone-700 border-stone-200',
};

export const STATUS_BADGE_STYLE: Record<string, string> = {
  UPCOMING: 'bg-blue-50 text-blue-700 border-blue-200',
  DUE_SOON: 'bg-amber-50 text-amber-800 border-amber-300 animate-pulse',
  OVERDUE: 'bg-red-50 text-red-800 border-red-300',
  COMPLETED: 'bg-emerald-50 text-emerald-800 border-emerald-300',
  DISMISSED: 'bg-stone-100 text-stone-600 border-stone-200',
};

export function isClosedReminder(item: ReminderItem): boolean {
  return item.status === 'COMPLETED' || item.status === 'DISMISSED';
}

export function formatUrgencyText(item: ReminderItem): string {
  if (item.status === 'COMPLETED') {
    return item.completedAt ? `Completed on ${new Date(item.completedAt).toLocaleDateString()}` : 'Completed';
  }
  if (item.status === 'DISMISSED') {
    return 'Dismissed';
  }
  if (item.isSnoozed && item.snoozedUntil) {
    return `Snoozed until ${new Date(item.snoozedUntil).toLocaleDateString(undefined, { timeZone: 'UTC' })}`;
  }
  if (item.isOverdue) {
    return item.daysOverdue === 1 ? 'Overdue by 1 day' : `Overdue by ${item.daysOverdue} days`;
  }
  if (item.daysUntilDue === 0) {
    return 'Due today';
  }
  if (item.daysUntilDue === 1) {
    return 'Due tomorrow';
  }
  if (item.daysUntilDue > 1) {
    return `Due in ${item.daysUntilDue} days`;
  }
  return `Due ${new Date(item.dueDate).toLocaleDateString(undefined, { timeZone: 'UTC' })}`;
}
