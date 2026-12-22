import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { isCalendarDate } from '@/lib/documents/recorded-terms';

// Snoozes are stored as UTC ISO strings by both Reminders and Action Center.
export function actionableReminders(now: Date, snoozed = false): Prisma.LifeReminderWhereInput {
  const path = ['snoozedUntil'];
  return {
    status: { in: ['UPCOMING', 'DUE_SOON', 'OVERDUE'] },
    ...(snoozed ? { extractedMetadata: { path, gt: now.toISOString() } } : {
      OR: [
        { extractedMetadata: { path, equals: Prisma.AnyNull } },
        { extractedMetadata: { path, lte: now.toISOString() } },
      ],
    }),
  };
}

// A document deadline is a calendar label. Keep the recorded day even when
// an extraction provider returns a midnight timestamp with a UTC offset.
export function deadlineDay(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const value = raw.trim().replace(/[.,;]+$/, '');
  if (isCalendarDate(value)) return value;
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/i.test(value)) {
    return isCalendarDate(value.slice(0, 10)) && Number.isFinite(Date.parse(value)) ? value.slice(0, 10) : null;
  }
  const numeric = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  const named = value.match(/^([a-z]+)\s+(\d{1,2}),?\s+(\d{4})$/i);
  let month: number, day: number, year: string;
  if (numeric) {
    const a = Number(numeric[1]), b = Number(numeric[2]);
    if (a !== b && a <= 12 && b <= 12) return null;
    [month, day] = a > 12 ? [b, a] : [a, b];
    year = numeric[3];
  } else if (named) {
    const months = 'january february march april may june july august september october november december'.split(' ');
    const label = named[1].toLowerCase();
    month = months.findIndex(m => m === label || m.slice(0, 3) === label) + 1;
    day = Number(named[2]);
    year = named[3];
  } else return null;
  const candidate = [year, String(month).padStart(2, '0'), String(day).padStart(2, '0')].join('-');
  return isCalendarDate(candidate) ? candidate : null;
}

export function deadlineId(organizationId: string, sourceId: string, kind: string, day: string) {
  const identity = JSON.stringify([organizationId, sourceId, kind, day]);
  return 'deadline_' + createHash('sha256').update(identity).digest('hex');
}

// A linked record can be settled after the source document was reviewed.
export function inactivePaymentLinks(organizationId: string) {
  return {
    personalBills: {
      where: { organizationId, OR: [{ paidAt: { not: null } }, { paymentStatus: { in: ['PAID', 'CANCELLED'] } }] },
      select: { dueDate: true },
    },
    personalSubscriptions: {
      where: { organizationId, status: { not: 'ACTIVE' } },
      select: { nextPaymentDate: true },
    },
  } satisfies Prisma.DocumentSelect;
}

export function inactivePaymentDays(links: {
  personalBills?: { dueDate: Date }[];
  personalSubscriptions?: { nextPaymentDate: Date | null }[];
}) {
  return {
    due_date: links.personalBills?.map(row => row.dueDate.toISOString().slice(0, 10)) ?? [],
    renewal_date: links.personalSubscriptions?.flatMap(row =>
      row.nextPaymentDate ? [row.nextPaymentDate.toISOString().slice(0, 10)] : []) ?? [],
    expiration_date: [],
  };
}

export const documentReminderFields = {
  id: true, documentId: true, title: true, description: true, dueDate: true,
  extractedMetadata: true, billId: true, subscriptionId: true, warrantyId: true,
} as const;

type Reminder = Prisma.LifeReminderGetPayload<{ select: typeof documentReminderFields }>;
type Dates = { dueDate: string | null; renewalDate: string | null; expirationDate: string | null };

// Older rows used random IDs. Match only the specific occurrence supported by
// the original writer's metadata or record link. Never rewrite historical rows.
export function documentReminderIndex(organizationId: string, rows: Reminder[]) {
  const byId = new Map(rows.map(row => [row.id, row]));
  const legacySuggestions = new Map<string, Reminder>();
  for (const row of rows) {
    const { documentId, title, extractedMetadata } = row;
    if (!documentId) continue;
    const meta = extractedMetadata && typeof extractedMetadata === 'object' && !Array.isArray(extractedMetadata)
      ? extractedMetadata : {};
    const day = row.dueDate.toISOString().slice(0, 10);
    const legacyKey = 'doc_' + documentId.replace(/^doc_/, '') + '_' + day;
    if (meta.sourceType === 'DOCUMENT' && meta.suggestionKey === legacyKey) {
      legacySuggestions.set(JSON.stringify([documentId, day]), row);
      continue;
    }
    // Keep the original ID reserved after an edit. Index the current day as
    // well so a corrected document cannot create a second alert for that day.
    let kind = meta.deadlineKind;
    if (!kind && meta.sourceType === 'DOCUMENT' && meta.suggestionKey === row.id) {
      kind = Object.entries({ PAYMENTS: 'due_date', RENEWALS: 'renewal_date', DOCUMENT_EXPIRATIONS: 'expiration_date' })
        .find(([category]) => category === meta.reminderCategory)?.[1];
    }
    if (!kind && row.billId) kind = 'due_date';
    if (!kind && row.subscriptionId) kind = 'renewal_date';
    if (!kind && row.warrantyId) kind = 'expiration_date';
    if (!kind && (typeof meta.approvedAt === 'string' || row.description?.startsWith('From "'))) {
      if (title.startsWith('Pay ')) kind = 'due_date';
      else if (title.startsWith('Renew ') || title.endsWith(' Renewal')) kind = 'renewal_date';
      else if (/ (?:Expiration|expires)$/.test(title)) kind = 'expiration_date';
    }
    if (kind === 'due_date' || kind === 'renewal_date' || kind === 'expiration_date') {
      const key = deadlineId(organizationId, documentId, kind, day);
      if (!byId.has(key)) byId.set(key, row);
    }
  }
  return (documentId: string, kind: string, day: string, dates: Dates) => {
    const direct = byId.get(deadlineId(organizationId, documentId, kind, day));
    if (direct) return direct;
    // The old suggestion writer chose expiration, renewal, then payment.
    const legacy = legacySuggestions.get(JSON.stringify([documentId, day]));
    if (!legacy) return;
    const selected = dates.expirationDate === day ? 'expiration_date'
      : dates.renewalDate === day ? 'renewal_date' : 'due_date';
    return kind === selected ? legacy : undefined;
  };
}
