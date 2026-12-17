import { randomUUID } from 'node:crypto';
import type { LifeReminder, Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { jsonObject } from '@/lib/documents/processing-state';
import { computeReminderDate } from '@/lib/records/schemas';
import { getUserNotificationPreferences } from './service';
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
  let afterId: string | undefined;
  const preferences = new Map<string, Awaited<ReturnType<typeof getUserNotificationPreferences>>>();
  try {
    // Keyset pagination remains stable when a reminder changes status during the scan.
    for (;;) {
      const reminders: LifeReminder[] = await prisma.lifeReminder.findMany({
        where: {
          organizationId: options.organizationId,
          organization: { deletedAt: null },
          status: { in: ['UPCOMING', 'DUE_SOON', 'OVERDUE'] },
          OR: [{ reminderDate: { lte: now } }, { dueDate: { lte: now } }, { reminderDate: null }],
          ...(afterId ? { id: { gt: afterId } } : {}),
        },
        orderBy: { id: 'asc' },
        take: batchSize,
      });
      result.totalEvaluated += reminders.length;
      for (const rem of reminders) {
        try {
          const metadata = jsonObject(rem.extractedMetadata);
          const snooze = typeof metadata.snoozedUntil === 'string' ? metadata.snoozedUntil : null;
          if (snooze && new Date(snooze) > now) {
            result.skippedDueToSnooze++;
            continue;
          }

          // Older approvals persisted a lead time but no concrete alert date.
          const alertDate = rem.reminderDate ?? computeReminderDate(rem.dueDate, rem.reminderLeadDays);
          const overdue = now > rem.dueDate;
          if (!overdue && now < alertDate) continue;
          const status = overdue ? 'OVERDUE' : 'DUE_SOON';
          const changed = status !== rem.status;
          const milestone = `rem_${rem.id}_${status}_${rem.dueDate.toISOString().slice(0, 10)}`;
          const key = snooze ? `${milestone}_${snooze}` : milestone;
          const keys = Array.isArray(metadata.idempotencyKeys) ? metadata.idempotencyKeys : [];
          const duplicate = keys.includes(key);
          if (duplicate) result.skippedDuplicate++;
          if (options.dryRun) {
            if (changed) result.statusUpdates++;
            continue;
          }

          const where = { id: rem.id, organizationId: rem.organizationId, updatedAt: rem.updatedAt, status: rem.status };
          let notify = !duplicate && jsonObject(rem.reminderChannels).inApp !== false;
          if (notify) {
            const prefs = preferences.get(rem.userId) ?? await getUserNotificationPreferences(rem.userId, rem.organizationId);
            preferences.set(rem.userId, prefs);
            notify = prefs.inApp && (!overdue || prefs.notifyOnOverdue);
          }
          if (!notify) {
            if (changed) result.statusUpdates += (await prisma.lifeReminder.updateMany({ where, data: { status } })).count;
            continue;
          }

          // The claim, alert and read status commit together. A failed write leaves the key available for retry.
          const notificationId = randomUUID();
          const history = Array.isArray(metadata.deliveryHistory) ? metadata.deliveryHistory : [];
          const delivery: DeliveryRecord = {
            id: notificationId, notificationId, channel: 'inApp', status: 'DELIVERED',
            deliveredAt: now.toISOString(), idempotencyKey: key,
          };
          const committed = await prisma.$transaction(async tx => {
            const claimed = await tx.lifeReminder.updateMany({
              where,
              data: {
                status,
                extractedMetadata: {
                  ...metadata, idempotencyKeys: [...keys, key], deliveryHistory: [...history, delivery],
                  lastNotifiedAt: now.toISOString(),
                } as Prisma.InputJsonValue,
              },
            });
            if (!claimed.count) return false;
            const date = rem.dueDate.toISOString().slice(0, 10);
            await tx.notification.create({
              data: {
                id: notificationId, organizationId: rem.organizationId, userId: rem.userId,
                type: 'SYSTEM', category: 'GENERAL',
                title: `${overdue ? 'Overdue' : 'Reminder'}: ${rem.title}`,
                message: `${rem.title} ${overdue ? 'was' : 'is'} due on ${date}.`,
                actionUrl: `/reminders?record=${encodeURIComponent(rem.id)}`,
                priority: rem.priority === 'CRITICAL' ? 'URGENT' : rem.priority,
                metadata: { reminderId: rem.id, dueDate: rem.dueDate.toISOString(), threshold: status, idempotencyKey: key },
              },
            });
            await tx.notificationUserStatus.create({ data: { notificationId, userId: rem.userId } });
            return true;
          });
          if (committed) {
            result.notificationsCreated++;
            if (changed) result.statusUpdates++;
          }
        } catch (err) {
          result.success = false;
          result.errors.push({ reminderId: rem.id, error: err instanceof Error ? err.message : 'Reminder processing failed' });
        }
      }
      if (reminders.length < batchSize) break;
      afterId = reminders[reminders.length - 1].id;
    }
  } catch (err) {
    result.success = false;
    result.errors.push({
      reminderId: 'GLOBAL',
      error: err instanceof Error ? err.message : String(err),
    });
  }

  result.durationMs = Date.now() - startTime;
  return result;
}
