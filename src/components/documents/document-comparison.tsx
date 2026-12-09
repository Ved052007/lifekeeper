'use client';

import { useEffect, useId, useState, type FormEvent } from 'react';
import { useAuth } from '@clerk/nextjs';
import Link from 'next/link';
import { ArrowLeft, Check, GitCompareArrows, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { Evidence } from '@/lib/documents/compare-text';
import type { compareDocuments, comparisonOptions } from '@/lib/documents/comparisons';
import { useQueryClient } from '@tanstack/react-query';
import { invalidateRecordProjections } from '@/lib/queries/record-projections';

type Result = Awaited<ReturnType<typeof compareDocuments>>;
type Options = Awaited<ReturnType<typeof comparisonOptions>> & { canSave: boolean };
type Pair = { earlierId: string; currentId: string };
const endpoint = '/api/v1/documents/compare';
const panels = 'rounded-lg border border-border bg-card p-4';

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error || 'Document comparison is unavailable.');
  return data;
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Document comparison is unavailable.';
}

function formattedDate(value: Date) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value));
}

function Preview({ side, document, evidence }: { side: string; document: Result['earlier']; evidence: Evidence | null }) {
  const [showOriginal, setShowOriginal] = useState(false);
  const previewId = useId();
  const offset = evidence?.excerpt.lastIndexOf(evidence.value) ?? -1;
  const original = `/api/v1/documents/${document.id}/download${evidence?.page ? `#page=${evidence.page}` : ''}`;
  return <section aria-label={side + ' source'} className={panels + ' min-w-0 space-y-2'}>
    <p className="text-xs font-medium text-muted-foreground">{side}</p>
    <h3 className="break-words font-medium">{document.name}</h3>
    <p className="text-xs text-muted-foreground">{evidence?.page ? `Page ${evidence.page}` : document.source}</p>
    {evidence ? <blockquote className="whitespace-pre-wrap break-words rounded-md border border-border bg-muted p-3 text-sm">
      {offset >= 0 ? <>
        {evidence.excerpt.slice(0, offset)}
        <mark className="rounded-sm bg-amber-100 text-stone-900 dark:bg-amber-800 dark:text-amber-50">{evidence.value}</mark>
        {evidence.excerpt.slice(offset + evidence.value.length)}
      </> : evidence.excerpt}
    </blockquote> : <p className="text-sm text-muted-foreground">No matching excerpt in this version.</p>}
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
      <Link className="underline underline-offset-4" href={`/documents/${document.id}`}>Open document</Link>
      <a className="underline underline-offset-4" href={original} target="_blank" rel="noreferrer">Open original<span className="sr-only"> (new tab)</span></a>
      <Link className="underline underline-offset-4" href={`/records/evidence-packs?source=${encodeURIComponent(document.id)}`}>Review in evidence pack</Link>
      <Link className="underline underline-offset-4" href={`/chat?docId=${encodeURIComponent(document.id)}`}>Ask about this document</Link>
      {document.source === 'PDF text' && <button type="button" className="underline underline-offset-4" aria-expanded={showOriginal}
        aria-controls={previewId} onClick={() => setShowOriginal(value => !value)}>{showOriginal ? 'Hide PDF preview' : 'Show PDF preview'}</button>}
    </div>
    <div id={previewId} hidden={!showOriginal}>
      {showOriginal && <iframe src={original} title={side + ' PDF preview'} className="h-72 w-full rounded-md border border-border" />}
    </div>
  </section>;
}

function ComparisonWorkspace({ documentId, initialPair }: { documentId: string; initialPair?: Pair }) {
  const cache = useQueryClient();
  const [search, setSearch] = useState('');
  const [options, setOptions] = useState<Options | null>(null);
  const [listingError, setListingError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [otherId, setOtherId] = useState(initialPair?.earlierId ?? '');
  const [baseIsEarlier, setBaseIsEarlier] = useState(false);
  const [pair, setPair] = useState<Pair | null>(initialPair ?? null);
  const [result, setResult] = useState<Result | null>(null);
  const [pending, setPending] = useState(Boolean(initialPair));
  const [activeRow, setActiveRow] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const abort = new AbortController();
    const params = new URLSearchParams({ documentId, search });
    const timer = setTimeout(() => {
      request<Options>(endpoint + '?' + params, { signal: abort.signal })
        .then(value => {
          if (abort.signal.aborted) return;
          setOptions(value);
          setListingError('');
        })
        .catch(error => { if (!abort.signal.aborted) setListingError(errorMessage(error)); });
    }, search ? 250 : 0);
    return () => { clearTimeout(timer); abort.abort(); };
  }, [documentId, search, refresh]);

  useEffect(() => {
    if (!pair) return;
    const abort = new AbortController();
    request<Result>(endpoint + '?' + new URLSearchParams(pair), { signal: abort.signal })
      .then(value => { if (!abort.signal.aborted) setResult(value); })
      .catch(error => { if (!abort.signal.aborted) setError(errorMessage(error)); })
      .finally(() => { if (!abort.signal.aborted) setPending(false); });
    return () => abort.abort();
  }, [pair]);

  function start(next: Pair) {
    setError('');
    setResult(null);
    setActiveRow(0);
    setPending(true);
    setPair(next);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!otherId) return;
    start(baseIsEarlier ? { earlierId: documentId, currentId: otherId } : { earlierId: otherId, currentId: documentId });
  }

  async function save() {
    if (!pair || !result || saving) return;
    setSaving(true);
    setError('');
    try {
      const saved = await request<NonNullable<Result['saved']>>(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(pair),
      });
      setResult(value => value ? { ...value, saved } : value);
      setRefresh(value => value + 1);
      void invalidateRecordProjections(cache);
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  const selected = result?.differences[activeRow];
  return <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
    <header className="space-y-2">
      <Link href={`/documents/${documentId}`} className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" aria-hidden="true" /> Back to document</Link>
      <h1 className="font-serif text-3xl">Compare documents</h1>
      <p className="break-words text-sm text-muted-foreground">{options?.current.name ?? 'Choose two versions from the vault.'}</p>
    </header>
    {listingError && <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-destructive">
      {listingError} <Button variant="outline" size="sm" onClick={() => setRefresh(value => value + 1)}>Retry</Button>
    </div>}
    {!options && !listingError && <p role="status" className="text-sm text-muted-foreground">Loading vault documents…</p>}
    {options && options.versions.length > 0 && <section className={panels + ' space-y-2'} aria-label="Possible policy versions">
      <h2 className="font-serif text-xl">Possible policy versions</h2>
      <p className="text-sm text-muted-foreground">These files share a recorded policy identity and have different effective dates.</p>
      <div className="flex flex-wrap gap-2">{options.versions.map(({ id, name, date, earlierId, currentId }) =>
        <Button key={id} type="button" variant="outline" className="h-auto max-w-full whitespace-normal text-left" disabled={pending || saving}
          onClick={() => start({ earlierId, currentId })}>Compare with {name} · {date}</Button>)}</div>
    </section>}
    {options && <form className={panels + ' grid items-end gap-4 md:grid-cols-[1fr_1.3fr_auto_auto]'} onSubmit={submit}>
      <label className="grid min-w-0 gap-1.5 text-sm font-medium">
        Search documents
        <Input type="search" value={search} maxLength={120} placeholder="Search by file name" onChange={event => { setSearch(event.target.value); setOtherId(''); }} />
      </label>
      <label className="grid min-w-0 gap-1.5 text-sm font-medium">
        Other version
        <select className="h-9 w-full truncate rounded-md border border-input bg-background px-2 text-sm" value={otherId} onChange={event => setOtherId(event.target.value)}>
          <option value="">Choose a document</option>
          {options.options.map(item => <option value={item.id} key={item.id}>{item.name} ({formattedDate(item.uploadDate)})</option>)}
        </select>
      </label>
      <label className="inline-flex min-h-9 items-center gap-2 text-sm">
        <input type="checkbox" checked={baseIsEarlier} onChange={event => setBaseIsEarlier(event.target.checked)} /> Opened document is earlier
      </label>
      <Button type="submit" disabled={!otherId || pending || saving}><GitCompareArrows className="size-4" aria-hidden="true" /> Compare</Button>
    </form>}
    {pending && <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" aria-hidden="true" /> Reading both versions…</p>}
    {error && <p role="alert" className="rounded-md border border-destructive/30 p-3 text-sm text-destructive">{error}</p>}
    {result && <section aria-labelledby="comparison-result" className="space-y-4">
      <div className={panels + ' flex flex-wrap items-center justify-between gap-3'}>
        <div>
          <h2 id="comparison-result" className="font-serif text-2xl">Differences</h2>
          <p className="text-sm text-muted-foreground">{result.totalDifferences} {result.totalDifferences === 1 ? 'difference' : 'differences'} · {result.matched} unchanged entries</p>
        </div>
        {result.saved ? <span className="inline-flex items-center gap-1.5 text-sm"><Check className="size-4" aria-hidden="true" />
          {result.saved.sameOrder ? 'Saved to version history' : 'Saved in the opposite order'}
        </span> : options?.canSave && <Button variant="outline" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save to version history'}</Button>}
      </div>
      {!result.complete && <p className="rounded-md border border-border bg-muted p-3 text-sm">Source text is limited. Only entries with evidence on both sides are shown.</p>}
      {selected && <p role="status" className="text-sm font-medium">Source passages · {selected.label}</p>}
      <div className="grid gap-3 md:grid-cols-2" aria-label="Side-by-side evidence">
        <Preview key={result.earlier.id} side="Earlier version" document={result.earlier} evidence={selected?.earlier ?? null} />
        <Preview key={result.current.id} side="Current version" document={result.current} evidence={selected?.current ?? null} />
      </div>
      {result.differences.length ? <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full table-fixed text-left text-sm">
          <caption className="sr-only">Select an entry to inspect its earlier and current evidence.</caption>
          <thead className="bg-muted text-xs"><tr><th scope="col" className="w-1/3 p-2 sm:p-3">Entry</th><th scope="col" className="p-2 sm:p-3">Earlier</th><th scope="col" className="p-2 sm:p-3">Current</th></tr></thead>
          <tbody>{result.differences.map((row, index) => <tr key={index} className={`border-t border-border align-top ${index === activeRow ? 'bg-muted/60' : 'bg-card'}`}>
            <th scope="row" className="break-words p-2 font-medium sm:p-3">
              <button type="button" className="text-left underline decoration-muted-foreground underline-offset-4" aria-pressed={index === activeRow} onClick={() => setActiveRow(index)}>{row.label}</button>
              <span className="mt-1 block text-xs font-normal text-muted-foreground">{row.category}</span>
            </th>
            {[row.earlier, row.current].map((item, side) => <td className="break-words p-2 sm:p-3" key={side}>
              {item?.value ?? <span className="text-muted-foreground">No match</span>}
              {item?.page && <span className="mt-1 block text-xs text-muted-foreground">Page {item.page}</span>}
            </td>)}
          </tr>)}</tbody>
        </table>
      </div> : <p className="text-sm text-muted-foreground">No differences detected in the supported entries from both documents.</p>}
      {result.totalDifferences > result.differences.length && <p className="text-sm text-muted-foreground">Showing the first {result.differences.length} differences.</p>}
      {result.actions.length > 0 && <section className={panels + ' space-y-3'} aria-labelledby="comparison-actions">
        <h3 id="comparison-actions" className="font-medium">Suggested checks</h3>
        <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">{result.actions.map(action => <li key={action}>{action}</li>)}</ul>
        <Link href={`/records/connections?kind=DOCUMENT&id=${result.current.id}`} className="text-sm underline underline-offset-4">Review connected records</Link>
      </section>}
    </section>}
    {options && options.history.length > 0 && <details className={panels + ' space-y-3'}>
      <summary className="cursor-pointer font-serif text-xl">Recent version comparisons</summary>
      <ol className="divide-y divide-border">{options.history.map(entry => <li key={entry.earlier.id + ':' + entry.current.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
        <span className="min-w-0 break-words text-sm">{entry.earlier.name} → {entry.current.name} <span className="text-muted-foreground">· {formattedDate(entry.savedAt)}</span></span>
        <Button variant="outline" size="sm" type="button" disabled={saving} onClick={() => start({ earlierId: entry.earlier.id, currentId: entry.current.id })}>Reopen comparison</Button>
      </li>)}</ol>
    </details>}
  </main>;
}

export function DocumentComparison({ documentId, initialPair }: { documentId: string; initialPair?: Pair }) {
  const { isLoaded, userId, orgId } = useAuth();
  if (!isLoaded) return <p className="p-6 text-sm text-muted-foreground">Checking access…</p>;
  if (!userId) return <p className="p-6 text-sm">Sign in to compare your vault documents.</p>;
  return <ComparisonWorkspace key={`${userId}:${orgId ?? ''}:${documentId}`} documentId={documentId} initialPair={initialPair} />;
}
