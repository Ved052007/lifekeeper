import { inngest } from '../client';
import { processDueReminders } from '@/lib/reminders/scheduler';

/**
 * Inngest Background Function: Process Scheduled Reminders
 * Evaluates reminders, persists in-app alerts and submits opted-in email. Failed deliveries can retry safely.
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
      const run = await processDueReminders();
      if (!run.success) throw new Error(`Reminder processing failed for ${run.errors.length} item(s)`);
      return run;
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
