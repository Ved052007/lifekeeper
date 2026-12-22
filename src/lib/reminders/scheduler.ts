import { alertReached, calendarDay, deadlineLabel, deadlinePassed } from './calendar';
import { randomUUID } from 'node:crypto';
import type { LifeReminder, Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { jsonObject } from '@/lib/documents/processing-state';
import { computeReminderDate } from '@/lib/records/schemas';
import { getUserNotificationPreferences } from './service';
import { sendReminderEmail } from './email';
import type { DeliveryRecord } from './types';

export interface SchedulerProcessOptions {
  organizationId?: string;
  now?: Date;
  dryRun?: boolean;
}

export interface SchedulerProcessResult {
  success: boolean;
  timestamp: string;
  totalEvaluated: number;
  statusUpdates: number;
  notificationsCreated: number;
  externalDeliveries: number;
  skippedDueToSnooze: number;
  skippedDuplicate: number;
  errors: Array<{ reminderId: string; error: string }>;
  durationMs: number;
}

export async function processDueReminders(
  options: SchedulerProcessOptions = {}
): Promise<SchedulerProcessResult> {
  const startTime = Date.now();
  const now = options.now || new Date();

  const result: SchedulerProcessResult = {
    success: true,
    timestamp: now.toISOString(),
    totalEvaluated: 0,
    statusUpdates: 0,
    notificationsCreated: 0,
    externalDeliveries: 0,
    skippedDueToSnooze: 0,
    skippedDuplicate: 0,
    errors: [],
    durationMs: 0,
  };

  const batchSize = 200;
  // In eastern zones tomorrow's UTC label can already be due locally.
  const nextLabel = new Date(calendarDay(now).getTime() + 86_400_000);
  let afterId: string | undefined;
  const preferences = new Map<string, Awaited<ReturnType<typeof getUserNotificationPreferences>>>();
  try {
    // Keyset pagination remains stable when a reminder changes status during the scan.
    for (;;) {
      const reminders: (LifeReminder & { user: { email: string; emailOptIn: boolean; organizationId: string; timezone: string | null } })[] = await prisma.lifeReminder.findMany({
        where: {
          organizationId: options.organizationId,
          organization: { deletedAt: null },
          user: { deletedAt: null },
          status: { in: ['UPCOMING', 'DUE_SOON', 'OVERDUE'] },
          OR: [{ reminderDate: { lte: now } }, { reminderDate: nextLabel }, { dueDate: { lte: now } }, { reminderDate: null }],
          ...(afterId ? { id: { gt: afterId } } : {}),
        },
        include: { user: { select: { email: true, emailOptIn: true, organizationId: true, timezone: true } } },
        orderBy: { id: 'asc' },
        take: batchSize,
      });
      result.totalEvaluated += reminders.length;
      for (const rem of reminders) {
        try {
          // A user may have moved to a different workspace since creation.
          if (rem.user.organizationId !== rem.organizationId) continue;
          const metadata = jsonObject(rem.extractedMetadata);
          const snooze = typeof metadata.snoozedUntil === 'string' ? metadata.snoozedUntil : null;
          if (snooze && new Date(snooze) > now) {
            result.skippedDueToSnooze++;
            continue;
          }

          // Older approvals persisted a lead time but no concrete alert date.
          const alertDate = rem.reminderDate ?? computeReminderDate(rem.dueDate, rem.reminderLeadDays);
          const overdue = deadlinePassed(rem.dueDate, now, rem.user.timezone);
          if (!overdue && !alertReached(alertDate, now, rem.user.timezone)) continue;
          const status = overdue ? 'OVERDUE' : 'DUE_SOON';
          const changed = status !== rem.status;
          const milestone = `rem_${rem.id}_${status}_${rem.dueDate.toISOString().slice(0, 10)}`;
          // Preserve pre-revision delivery keys for unedited reminders.
          const occurrence = Number.isSafeInteger(metadata.scheduleRevision)
            ? milestone + '_' + metadata.scheduleRevision : milestone;
          const key = snooze ? occurrence + '_' + snooze : occurrence;
          const keys = Array.isArray(metadata.idempotencyKeys) ? metadata.idempotencyKeys : [];
          const duplicate = keys.includes(key);
          if (duplicate) result.skippedDuplicate++;
          if (options.dryRun) {
            if (changed) result.statusUpdates++;
            continue;
          }

          const where = {
            id: rem.id, organizationId: rem.organizationId, userId: rem.userId,
            updatedAt: rem.updatedAt, status: rem.status, dueDate: rem.dueDate,
            reminderDate: rem.reminderDate, reminderLeadDays: rem.reminderLeadDays,
          };
          const channels = jsonObject(rem.reminderChannels);
          const history = Array.isArray(metadata.deliveryHistory) ? metadata.deliveryHistory : [];
          const prior = history.filter(entry => jsonObject(entry).idempotencyKey === key);
          const inAppDone = prior.some(entry => jsonObject(entry).channel === 'inApp' && jsonObject(entry).status === 'DELIVERED');
          const emailing = prior.some(entry => jsonObject(entry).channel === 'email' &&
            jsonObject(entry).status === 'PENDING' && Date.parse(String(jsonObject(entry).deliveredAt)) > now.getTime() - 300_000);
          let notify = !duplicate && !inAppDone && channels.inApp !== false;
          let email = !duplicate && channels.email === true && rem.user.emailOptIn;
          if (notify || email) {
            const preferenceKey = JSON.stringify([rem.organizationId, rem.userId]);
            const prefs = preferences.get(preferenceKey) ?? await getUserNotificationPreferences(rem.userId, rem.organizationId);
            preferences.set(preferenceKey, prefs);
            notify = notify && prefs.inApp && (!overdue || prefs.notifyOnOverdue);
            email = email && prefs.email && (!overdue || prefs.notifyOnOverdue);
          }
          if (emailing) continue;
          if (!notify && !email) {
            if (changed) result.statusUpdates += (await prisma.lifeReminder.updateMany({ where, data: { status } })).count;
            continue;
          }

          const date = deadlineLabel(rem.dueDate, rem.user.timezone).toISOString().slice(0, 10);
          const message = rem.title + (overdue ? ' was' : ' is') + ' due on ' + date + '.';
          const notificationId = randomUUID();
          const deliveredAt = now.toISOString();
          const attempt: DeliveryRecord = {
            id: randomUUID(), channel: 'email', status: 'PENDING', deliveredAt, idempotencyKey: key,
          };
          const deliveries = history.filter(entry => !(jsonObject(entry).channel === 'email' && jsonObject(entry).idempotencyKey === key));
          if (notify) deliveries.push({
            id: notificationId, notificationId, channel: 'inApp', status: 'DELIVERED',
            deliveredAt, idempotencyKey: key,
          });
          // Commit the notification and reserve email before contacting the external provider.
          const claimedAt = new Date(Math.max(Date.now(), (rem.updatedAt?.getTime() ?? 0) + 1));
          const committed = await prisma.$transaction(async tx => {
            const claimed = await tx.lifeReminder.updateMany({
              where: {
                ...where,
                organization: {
                  deletedAt: null,
                  ...(overdue && { organizationSettings: { none: {
                    category: 'REMINDER_PREFS_' + rem.userId,
                    settings: { path: ['notifyOnOverdue'], equals: false },
                  } } }),
                },
                user: {
                  organizationId: rem.organizationId, deletedAt: null, timezone: rem.user.timezone,
                  ...(email && { email: rem.user.email, emailOptIn: true }),
                  // Recheck cached channel permissions at the time of the claim.
                  notificationPreferences: {
                    none: {
                      organizationId: rem.organizationId, category: 'GENERAL',
                      OR: [...(notify ? [{ inApp: false }] : []), ...(email ? [{ email: false }] : [])],
                    },
                  },
                },
              },
              data: {
                status, updatedAt: claimedAt,
                extractedMetadata: {
                  ...metadata, idempotencyKeys: email ? keys : [...keys, key],
                  deliveryHistory: email ? [...deliveries, attempt] : deliveries,
                  ...(notify && { lastNotifiedAt: deliveredAt }),
                } as Prisma.InputJsonValue,
              },
            });
            if (!claimed.count) return false;
            if (!notify) return true;
            await tx.notification.create({
              data: {
                id: notificationId, organizationId: rem.organizationId, userId: rem.userId,
                type: 'SYSTEM', category: 'GENERAL',
                title: `${overdue ? 'Overdue' : 'Reminder'}: ${rem.title}`,
                message,
                actionUrl: `/reminders?record=${encodeURIComponent(rem.id)}`,
                priority: rem.priority === 'CRITICAL' ? 'URGENT' : rem.priority,
                metadata: { reminderId: rem.id, dueDate: rem.dueDate.toISOString(), threshold: status, idempotencyKey: key },
              },
            });
            await tx.notificationUserStatus.create({ data: { notificationId, userId: rem.userId } });
            return true;
          });
          if (!committed) continue;
          if (notify) result.notificationsCreated++;
          if (changed) result.statusUpdates++;
          if (!email) continue;

          // A failed email stays retryable. A previously delivered in-app notification is never recreated.
          let receipt: DeliveryRecord;
          try {
            if (!rem.user?.email) throw new Error('Missing recipient');
            const providerId = await sendReminderEmail(rem.user.email, message, key);
            receipt = { ...attempt, status: 'ACCEPTED', providerId };
            result.externalDeliveries++;
          } catch {
            const error = 'Email was not accepted. Check the recipient and email configuration.';
            receipt = { ...attempt, status: 'FAILED', error };
            result.success = false;
            result.errors.push({ reminderId: rem.id, error });
          }
          const accepted = receipt.status === 'ACCEPTED';
          const saved = await prisma.lifeReminder.updateMany({
            where: { ...where, updatedAt: claimedAt, status },
            data: {
              updatedAt: new Date(Math.max(Date.now(), claimedAt.getTime() + 1)),
              extractedMetadata: {
                ...metadata, idempotencyKeys: accepted ? [...keys, key] : keys,
                deliveryHistory: [...deliveries, receipt],
                ...((notify || accepted) && { lastNotifiedAt: deliveredAt }),
              } as Prisma.InputJsonValue,
            },
          });
          if (!saved.count) throw new Error('Reminder changed during email delivery. Check delivery status.');
        } catch {
          result.success = false;
          result.errors.push({ reminderId: rem.id, error: 'Reminder processing failed. Check preferences and delivery state before retrying.' });
        }
      }
      if (reminders.length < batchSize) break;
      afterId = reminders[reminders.length - 1].id;
    }
  } catch {
    result.success = false;
    result.errors.push({
      reminderId: 'GLOBAL',
      error: 'Could not load the reminder queue.',
    });
  }

  result.durationMs = Date.now() - startTime;
  return result;
}
