import Link from 'next/link';
import { LifekeeperShell } from '@/components/layout/lifekeeper-shell';
import { LifeGraphPanel } from '@/components/life-graph/life-graph-panel';
import { graphKey } from '@/lib/life-graph/contracts';

export default async function RecordConnectionsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const parsed = graphKey.safeParse(await searchParams);
  return <LifekeeperShell breadcrumbs={['Lifekeeper', 'Personal Records', 'Connections']}>
    {parsed.success ? <LifeGraphPanel key={`${parsed.data.kind}:${parsed.data.id}`} source={parsed.data} /> :
      <div className="mx-auto max-w-5xl space-y-3 p-6">
        <h1 className="font-serif text-2xl">Connections</h1>
        <p>Open a record to see and manage its connections.</p>
        <Link href="/records" className="text-primary underline">Browse personal records</Link>
      </div>}
  </LifekeeperShell>;
}
