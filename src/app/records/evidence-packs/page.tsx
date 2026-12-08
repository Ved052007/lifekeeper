import { LifekeeperShell } from '@/components/layout/lifekeeper-shell';
import { EvidenceWorkspace } from '@/components/records/evidence-workspace';
import { claimId } from '@/lib/evidence-packs/contracts';

export const metadata = { title: 'Evidence Packs | Lifekeeper' };

export default async function EvidencePacksPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const selected = claimId.safeParse((await searchParams).collectionId);
  return <LifekeeperShell breadcrumbs={['Lifekeeper', 'Evidence Packs']}>
    <EvidenceWorkspace collectionId={selected.success ? selected.data : undefined} />
  </LifekeeperShell>;
}
