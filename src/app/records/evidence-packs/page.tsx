import { LifekeeperShell } from '@/components/layout/lifekeeper-shell';
import { EvidenceWorkspace } from '@/components/records/evidence-workspace';
import { claimId, evidenceId } from '@/lib/evidence-packs/contracts';

export const metadata = { title: 'Evidence Packs | Lifekeeper' };

export default async function EvidencePacksPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const selected = claimId.safeParse(params.collectionId);
  const source = evidenceId.safeParse(params.source);
  return <LifekeeperShell breadcrumbs={['Lifekeeper', 'Evidence Packs']}>
    <EvidenceWorkspace collectionId={selected.success ? selected.data : undefined} sourceId={source.success ? source.data : undefined} />
  </LifekeeperShell>;
}
