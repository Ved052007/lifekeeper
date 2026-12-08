import Link from 'next/link';
import { LifekeeperShell } from '@/components/layout/lifekeeper-shell';
import { DocumentComparison } from '@/components/documents/document-comparison';
import { comparisonId } from '@/lib/documents/comparisons';

export const metadata = { title: 'Compare documents | Lifekeeper' };

export default async function ComparePage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const selected = comparisonId.safeParse(params.documentId);
  const earlier = comparisonId.safeParse(params.earlierId);
  const pair = selected.success && earlier.success && earlier.data !== selected.data
    ? { earlierId: earlier.data, currentId: selected.data } : undefined;
  return <LifekeeperShell breadcrumbs={['Lifekeeper', 'Document Vault', 'Compare documents']}>
    {selected.success ? <DocumentComparison key={selected.data + ':' + (pair?.earlierId ?? '')}
      documentId={selected.data} initialPair={pair} /> :
      <main className="mx-auto max-w-6xl space-y-4 px-4 py-8 sm:px-6">
        <h1 className="font-serif text-3xl">Compare documents</h1>
        <p>Open a document in your vault to compare it with another version.</p>
        <Link className="underline" href="/documents">Browse vault</Link>
      </main>}
  </LifekeeperShell>;
}
