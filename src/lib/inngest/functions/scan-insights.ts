import { prisma } from '@/lib/db';
import { registerInsights } from '@/lib/insights/service';
import { inngest } from '../client';

export const scanWorkspaceInsights = inngest.createFunction(
  { id: 'scan-workspace-insights', retries: 2, concurrency: { limit: 1 } },
  [{ cron: '0 6 * * *' }, { event: 'records/insights.scan.requested' }],
  async ({ event, step }) => {
    const requested = event.name === 'records/insights.scan.requested' ? event.data.organizationId : null;
    if (requested !== null && (typeof requested !== 'string' || !requested)) return { created: 0 };
    // Process a fixed daily window so retries use the same eligibility rules.
    const now = new Date(event.ts ?? Date.now());
    let after: string | undefined;
    let created = 0;
    for (;;) {
      const page: { after?: string; created?: number } = await step.run('scan-workspaces-' + (after ?? 'start'), async () => {
        const workspaces = await prisma.organization.findMany({
          where: {
            deletedAt: null,
            id: typeof requested === 'string' ? requested : after ? { gt: after } : undefined,
            OR: [
              { personalWarranties: { some: {} } }, { personalBills: { some: {} } },
              { personalSubscriptions: { some: {} } }, { lifeReminders: { some: {} } },
              { lifeGraphNodes: { some: { kind: 'DOCUMENT' } } },
            ],
          },
          select: { id: true }, orderBy: { id: 'asc' }, take: 20,
        });
        let added = 0;
        for (const workspace of workspaces) added += await registerInsights(workspace.id, now);
        return { after: workspaces.length === 20 ? workspaces.at(-1)?.id : undefined, created: added };
      });
      if (typeof page.created !== 'number') throw new Error('Insight scan result is incomplete.');
      created += page.created;
      if (!page.after) break;
      after = page.after;
    }
    return { created };
  },
);
