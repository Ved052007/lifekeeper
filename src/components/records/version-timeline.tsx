import Link from 'next/link';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { policyComparisonHref } from '@/lib/documents/policy-terms';
import { requireRecordUser } from '@/lib/records/api-auth';

const format = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' });
const active = { deletedAt: null, workflowStatus: { notIn: ['ARCHIVED', 'REJECTED'] } } satisfies Prisma.DocumentWhereInput;
const doc = { id: true, name: true, uploadDate: true } as const;

async function fetchTimeline(organizationId: string) {
  const comparisons = await prisma.documentComparison.findMany({
    where: { organizationId, first: active, second: active },
    select: { first: { select: doc }, second: { select: doc }, firstIsEarlier: true, createdAt: true },
    orderBy: [{ createdAt: 'desc' }, { firstId: 'asc' }, { secondId: 'asc' }],
    take: 20,
  });
  const ids = [...new Set(comparisons.flatMap(row => [row.first.id, row.second.id]))];
  const reminders = ids.length ? await prisma.lifeReminder.findMany({
    where: { organizationId, documentId: { in: ids } },
    select: { id: true, documentId: true, title: true, dueDate: true },
    orderBy: [{ dueDate: 'asc' }, { id: 'asc' }], take: 40,
  }) : [];
  return { comparisons, reminders };
}

export async function VersionTimeline() {
  const { user } = await requireRecordUser();
  if (!user) return null;
  const timeline = await fetchTimeline(user.organizationId).catch(() => null);
  return <details id="version-timeline" className="rounded-lg border border-border bg-card px-4 py-3">
    <summary className="cursor-pointer rounded-sm font-serif text-xl">Document version timeline</summary>
    {!timeline ? <p role="status" className="mt-3 text-sm text-muted-foreground">Version history is unavailable. Reload to try again.</p>
      : timeline.comparisons.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">
        Saved comparisons and their linked reminders appear here. <Link href="/documents" className="underline underline-offset-4">Open Documents</Link>
      </p> : <ol className="mt-3 divide-y divide-border">
        {timeline.comparisons.map(row => {
          const [earlier, current] = row.firstIsEarlier ? [row.first, row.second] : [row.second, row.first];
          const reminders = timeline.reminders.filter(reminder => reminder.documentId === earlier.id || reminder.documentId === current.id);
          return <li className="py-3" key={earlier.id + ':' + current.id}>
            <details>
              <summary className="cursor-pointer break-words text-sm">
                <span className="font-medium">{current.name}</span> · Compared {format.format(row.createdAt)}
              </summary>
              <dl className="my-3 grid gap-2 text-sm sm:grid-cols-2">
                <div className="min-w-0"><dt className="text-muted-foreground">Earlier version · added {format.format(earlier.uploadDate)}</dt>
                  <dd className="break-words">{earlier.name}</dd></div>
                <div className="min-w-0"><dt className="text-muted-foreground">Current in this comparison · added {format.format(current.uploadDate)}</dt>
                  <dd className="break-words">{current.name}</dd></div>
              </dl>
              <Link className="text-sm underline underline-offset-4" href={policyComparisonHref(earlier.id, current.id)}>Review changed values</Link>
              {reminders.length > 0 && <ul className="mt-2 space-y-1 text-sm">
                {reminders.map(reminder => <li key={reminder.id} className="break-words">
                  <Link href={`/reminders?record=${encodeURIComponent(reminder.id)}`} className="underline underline-offset-4">{reminder.title}</Link> · Due {format.format(reminder.dueDate)}
                </li>)}
              </ul>}
            </details>
          </li>;
        })}
      </ol>}
  </details>;
}
