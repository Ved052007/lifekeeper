import { LifekeeperShell } from '@/components/layout/lifekeeper-shell';
import { ReadinessWorkspace } from '@/components/records/readiness-workspace';
import { eventId } from '@/lib/readiness/contracts';

export const metadata = { title: 'Life Readiness | Lifekeeper' };

export default async function ReadinessPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const selected = eventId.safeParse((await searchParams).eventId);
  return <LifekeeperShell breadcrumbs={['Lifekeeper', 'Life Readiness']}>
    <ReadinessWorkspace eventId={selected.success ? selected.data : undefined} />
  </LifekeeperShell>;
}
