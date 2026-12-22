import { actionableReminders } from '@/lib/reminders/deadlines';
import { prisma } from '@/lib/db';

export function readVaultTotals(organizationId: string) {
  return prisma.document.aggregate({
    where: { organizationId, deletedAt: null },
    _count: { _all: true },
    _sum: { size: true },
  });
}

export function storageMetrics(vaultStorageBytes: number) {
  const limitBytes = 10 * 1024 ** 3;
  return {
    vaultStorageBytes,
    vaultStorageFormatted: `${(vaultStorageBytes / (1024 ** 2)).toFixed(1)} MB of 10.0 GB`,
    vaultStoragePercent: Math.min(100, Math.round(vaultStorageBytes / limitBytes * 100)),
  };
}

export function readUpcomingReminders(organizationId: string) {
  return prisma.lifeReminder.findMany({
    where: { organizationId, ...actionableReminders(new Date()) },
    orderBy: [{ dueDate: 'asc' }, { id: 'asc' }],
    take: 6,
    select: {
      id: true, title: true, description: true, category: true, dueDate: true, priority: true, status: true, extractedMetadata: true,
      document: { select: { id: true, name: true } },
      asset: { select: { id: true, name: true } },
    },
  });
}

export function upcomingActivity(reminders: Awaited<ReturnType<typeof readUpcomingReminders>>, timeZone?: string | null) {
  return reminders.map(({ id, title, description, category, dueDate, priority, status, document, asset }) => ({
    id, title, description, category, dueDate: dueDate.toISOString(), priority, status, timeZone,
    documentName: document?.name ?? null, assetName: asset?.name ?? null,
  }));
}
