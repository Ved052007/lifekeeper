import { inngest } from '../client';
import { processDueReminders } from '@/lib/reminders/scheduler';

/**
 * Inngest Background Function: Process Scheduled Reminders
 * Runs periodically to evaluate due/overdue reminders, generate in-app notifications,
 * dispatch external alerts, and update lifecycle statuses with duplicate prevention.
 */
export const processScheduledReminders = inngest.createFunction(
  {
    id: 'process-scheduled-reminders',
    retries: 3,
  },
  [
    { cron: '*/15 * * * *' }, // Run every 15 minutes
    { event: 'reminders/process.due' }, // On-demand event trigger
  ],
  async ({ step }) => {
    const result = await step.run('evaluate-and-dispatch-reminders', async () => {
      return await processDueReminders();
    });

    return {
      status: 'completed',
      evaluated: result.totalEvaluated,
      statusUpdates: result.statusUpdates,
      notificationsCreated: result.notificationsCreated,
      externalDeliveries: result.externalDeliveries,
      skippedDueToSnooze: result.skippedDueToSnooze,
      durationMs: result.durationMs,
    };
  }
);
