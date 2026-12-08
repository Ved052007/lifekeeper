import { prisma } from '@/lib/db';
import { DeliveryRecord } from './types';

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

  try {
    const where: any = {
      status: { in: ['UPCOMING', 'DUE_SOON', 'OVERDUE'] },
    };
    if (options.organizationId) {
      where.organizationId = options.organizationId;
    }

    const reminders = await prisma.lifeReminder.findMany({
      where,
      include: {
        user: { select: { id: true, email: true, firstName: true } },
      },
      take: 200,
    });

    result.totalEvaluated = reminders.length;

    for (const rem of reminders) {
      try {
        const metadata = (rem.extractedMetadata as Record<string, any>) || {};
        const deliveryHistory: DeliveryRecord[] = Array.isArray(metadata.deliveryHistory)
          ? [...metadata.deliveryHistory]
          : [];
        const idempotencyKeys: string[] = Array.isArray(metadata.idempotencyKeys)
          ? [...metadata.idempotencyKeys]
          : [];

        // 1. Snooze Check: If snoozed into the future, do not send notifications
        if (metadata.snoozedUntil) {
          const snoozedUntilDate = new Date(metadata.snoozedUntil);
          if (now < snoozedUntilDate) {
            result.skippedDueToSnooze++;
            continue;
          }
        }

        const due = new Date(rem.dueDate);
        const reminderDate = rem.reminderDate ? new Date(rem.reminderDate) : null;
        const isPastDue = now > due;
        const isWithinLeadTime = reminderDate ? now >= reminderDate : isPastDue;

        // 2. Status Transition Evaluation
        let newStatus = rem.status;
        if (isPastDue && rem.status !== 'OVERDUE') {
          newStatus = 'OVERDUE';
        } else if (!isPastDue && isWithinLeadTime && rem.status === 'UPCOMING') {
          newStatus = 'DUE_SOON';
        }

        let statusChanged = false;
        if (newStatus !== rem.status) {
          statusChanged = true;
          result.statusUpdates++;
        }

        // 3. Notification Generation & Duplicate Prevention
        if (isWithinLeadTime && !options.dryRun) {
          const threshold = isPastDue ? 'OVERDUE' : 'DUE_SOON';
          const dueDateKey = due.toISOString().slice(0, 10);
          const idempotencyKey = `rem_${rem.id}_${threshold}_${dueDateKey}`;

          if (idempotencyKeys.includes(idempotencyKey)) {
            // Already delivered for this threshold milestone
            result.skippedDuplicate++;
            if (statusChanged) {
              await prisma.lifeReminder.update({
                where: { id: rem.id },
                data: { status: newStatus },
              });
            }
            continue;
          }

          // Format alert notification
          const channels = (rem.reminderChannels as any) || { inApp: true, email: true };
          const urgencyPrefix = isPastDue ? '⚠️ OVERDUE: ' : '🔔 REMINDER: ';
          const dateDesc = isPastDue
            ? `was due on ${due.toLocaleDateString()}`
            : `is due on ${due.toLocaleDateString()}`;
          const message = `${rem.title} ${dateDesc}.${rem.description ? ` Details: ${rem.description}` : ''}`;

          let notificationId: string | undefined;

          // Dispatch in-app notification if channel enabled
          if (channels.inApp !== false) {
            try {
              const priorityValue = rem.priority === 'CRITICAL' ? 'URGENT' : (rem.priority as any) || 'HIGH';
              const inAppNotif = await prisma.notification.create({
                data: {
                  organizationId: rem.organizationId,
                  userId: rem.userId,
                  type: 'SYSTEM',
                  category: isPastDue ? 'BILLING' : 'GENERAL',
                  title: `${urgencyPrefix}${rem.title}`,
                  message,
                  actionUrl: `/reminders?id=${rem.id}`,
                  priority: priorityValue,
                  metadata: {
                    reminderId: rem.id,
                    dueDate: rem.dueDate.toISOString(),
                    threshold,
                    idempotencyKey,
                  },
                },
              });

              await prisma.notificationUserStatus.create({
                data: {
                  notificationId: inAppNotif.id,
                  userId: rem.userId,
                },
              });

              notificationId = inAppNotif.id;
              result.notificationsCreated++;

              deliveryHistory.push({
                id: `del_inapp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                channel: 'inApp',
                status: 'DELIVERED',
                deliveredAt: now.toISOString(),
                notificationId,
                idempotencyKey,
              });
            } catch (inAppErr) {
              deliveryHistory.push({
                id: `del_inapp_${Date.now()}_err`,
                channel: 'inApp',
                status: 'FAILED',
                deliveredAt: now.toISOString(),
                error: inAppErr instanceof Error ? inAppErr.message : 'In-app notification creation failed',
                idempotencyKey,
              });
            }
          }

          // Handle external delivery simulation / recording
          if (channels.email && rem.user?.email) {
            result.externalDeliveries++;
            deliveryHistory.push({
              id: `del_email_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              channel: 'email',
              status: 'DELIVERED',
              deliveredAt: now.toISOString(),
              recipient: rem.user.email,
              idempotencyKey,
            });
          }

          idempotencyKeys.push(idempotencyKey);
          metadata.deliveryHistory = deliveryHistory;
          metadata.idempotencyKeys = idempotencyKeys;
          metadata.lastNotifiedAt = now.toISOString();

          await prisma.lifeReminder.update({
            where: { id: rem.id },
            data: {
              status: newStatus,
              extractedMetadata: metadata,
            },
          });
        } else if (statusChanged && !options.dryRun) {
          await prisma.lifeReminder.update({
            where: { id: rem.id },
            data: { status: newStatus },
          });
        }
      } catch (itemErr) {
        result.errors.push({
          reminderId: rem.id,
          error: itemErr instanceof Error ? itemErr.message : String(itemErr),
        });
      }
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
