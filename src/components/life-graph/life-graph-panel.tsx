'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useAuth } from '@clerk/nextjs';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowUpRight, Link2, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { invalidateRecordProjections } from '@/lib/queries/record-projections';
import {
  graphHref, graphKinds, graphLabels, recordHref, referenceKinds, relationAllowed, relationLabels, relationTypes,
  type GraphChange, type GraphItem, type GraphKey, type GraphKind, type GraphSuggestion, type RelationType,
} from '@/lib/life-graph/contracts';

type Connection = { id: string; type: RelationType; item: GraphItem };
type GraphData = { item: GraphItem; connections: Connection[]; suggestions: GraphSuggestion[]; next: string | null; canWrite: boolean; evidencePackId: string | null };
const selectStyle = 'min-h-11 w-full rounded-md border border-input bg-card px-3 text-sm';

async function read<T>(response: Response): Promise<T> {
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? 'Connections are unavailable.');
  return data;
}

const graphItemLabel = (item: GraphItem) => item.policy ? 'Insurance policy' : graphLabels[item.kind];

function RelationSelect({ source, target, initial = 'RELATED', label }: { source: GraphKind; target: GraphKind; initial?: RelationType; label: string }) {
  return <label className="grid min-w-0 gap-1 text-sm">
    {label}
    <select className={selectStyle} name="type" defaultValue={initial}>
      {relationTypes.filter(type => relationAllowed(type, source, target)).map(type => <option key={type} value={type}>{relationLabels[type]}</option>)}
    </select>
  </label>;
}

function ItemLink({ item }: { item: GraphItem }) {
  return <Link href={graphHref(item)} className="inline-flex min-h-10 items-center gap-2 font-medium text-primary underline underline-offset-4 [overflow-wrap:anywhere]">
    {item.label}<ArrowUpRight className="size-3.5 shrink-0" aria-hidden="true" />
  </Link>;
}

export function LifeGraphPanel({ source }: { source: GraphKey }) {
  const { isLoaded, userId, orgId } = useAuth();
  const cache = useQueryClient();
  const [after, setAfter] = useState<string>();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string>();
  const [removing, setRemoving] = useState<string>();
  const [notice, setNotice] = useState('');
  const key = ['life-graph', userId, orgId];
  const query = useQuery<GraphData, Error>({
    queryKey: [...key, source.kind, source.id, after], enabled: isLoaded && Boolean(userId), gcTime: 0, staleTime: 0,
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({ ...source, ...(after ? { after } : {}) });
      return read(await fetch(`/api/v1/relationships?${params}`, { signal, cache: 'no-store' }));
    },
  });
  const mutation = useMutation({
    mutationFn: async (change: GraphChange) => read(await fetch('/api/v1/relationships', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(change),
    })),
    onSuccess: async (_, change) => {
      if (change.action === 'connect' || change.action === 'create-reference') setAdding(false);
      setEditing(undefined);
      setRemoving(undefined);
      setAfter(undefined);
      setNotice(change.action === 'remove' ? 'Connection removed.' : 'Connection saved.');
      await invalidateRecordProjections(cache);
    },
  });
  const act = (change: GraphChange) => {
    setNotice('');
    mutation.mutate(change);
  };
  const data = query.data;
  const href = data && recordHref(data.item);

  return <div className="mx-auto max-w-5xl space-y-5 p-4 sm:p-6 xl:p-8">
    <header className="archive-page-heading">
      <div className="min-w-0">
        <p className="text-sm text-muted-foreground">{data ? graphItemLabel(data.item) : 'Personal records'}</p>
        <h1 className="break-words">{data?.item.label ?? 'Connections'}</h1>
      </div>
      {href && <Button asChild variant="outline" className="min-h-11"><Link href={href}>Open record</Link></Button>}
      {data?.item.kind === 'EVENT' && <Button asChild variant="outline" className="min-h-11">
        <Link href={`/records/readiness?eventId=${encodeURIComponent(data.item.id)}`}>Open readiness plan</Link>
      </Button>}
      {data?.evidencePackId && <Button asChild variant="outline" className="min-h-11">
        <Link href={`/records/evidence-packs?collectionId=${encodeURIComponent(data.evidencePackId)}`}>Open evidence pack</Link>
      </Button>}
    </header>
    <div role="status" className="text-sm text-muted-foreground">{notice}</div>
    {query.isPending && isLoaded && userId && <p role="status">Loading connections…</p>}
    {isLoaded && !userId && <p role="status">Sign in to see your connections.</p>}
    {query.error && <p role="alert" className="text-sm">{query.error.message} <Button variant="outline" onClick={() => void query.refetch()}>Retry</Button></p>}
    {mutation.error && <p role="alert" className="text-sm text-destructive">{mutation.error.message}</p>}
    {data && <>
      <section aria-label="Connections" className="rounded-lg border border-border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
          <h2 className="flex items-center gap-2 font-serif text-xl"><Link2 aria-hidden="true" className="size-4" /> Connections</h2>
          {data.canWrite && <Button type="button" variant="outline" disabled={mutation.isPending} aria-expanded={adding} onClick={() => { mutation.reset(); setAdding(value => !value); }}>
            {adding ? 'Close picker' : <><Plus aria-hidden="true" className="size-4" /> Add connection</>}
          </Button>}
        </div>
        {adding && data.canWrite && <ConnectionPicker source={source} scope={key} busy={mutation.isPending} save={act} />}
        {data.connections.length === 0 && <p className="p-4 text-sm text-muted-foreground">No confirmed connections on this page.</p>}
        <ul className="divide-y divide-border">
          {data.connections.map(edge => <li key={edge.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
            <div className="min-w-0 flex-1 basis-48">
              <p className="text-xs text-muted-foreground">{relationLabels[edge.type]}
                {relationLabels[edge.type] !== graphItemLabel(edge.item) && ` · ${graphItemLabel(edge.item)}`}
              </p>
              <ItemLink item={edge.item} />
            </div>
            {data.canWrite && (editing === edge.id ? <form className="flex min-w-0 flex-wrap items-end gap-2" onSubmit={event => {
              event.preventDefault();
              act({ action: 'change-type', source, edgeId: edge.id, type: new FormData(event.currentTarget).get('type') as RelationType });
            }}>
              <RelationSelect source={source.kind} target={edge.item.kind} initial={edge.type} label="Connection type" />
              <Button disabled={mutation.isPending}>Save type</Button>
              <Button type="button" variant="ghost" onClick={() => setEditing(undefined)}>Cancel</Button>
            </form> : removing === edge.id ? <div className="flex flex-wrap items-center gap-2">
              <Button variant="destructive" disabled={mutation.isPending} onClick={() => act({ action: 'remove', source, edgeId: edge.id })}>Remove connection</Button>
              <Button variant="ghost" onClick={() => setRemoving(undefined)}>Keep</Button>
            </div> : <div className="flex flex-wrap items-center gap-1">
              <Button variant="ghost" disabled={mutation.isPending} aria-label={`Edit connection to ${edge.item.label}`} onClick={() => { mutation.reset(); setRemoving(undefined); setEditing(edge.id); }}>Edit type</Button>
              <Button variant="ghost" disabled={mutation.isPending} aria-label={`Remove connection to ${edge.item.label}`} onClick={() => { mutation.reset(); setEditing(undefined); setRemoving(edge.id); }}>Remove</Button>
            </div>)}
          </li>)}
        </ul>
        {(after || data.next) && <div className="flex flex-wrap gap-2 border-t border-border p-3">
          {after && <Button variant="outline" onClick={() => setAfter(undefined)}>First page</Button>}
          {data.next && <Button variant="outline" onClick={() => setAfter(data.next ?? undefined)}>Next page</Button>}
        </div>}
      </section>
      {data.suggestions.length > 0 && <section aria-label="Suggested connections" className="rounded-lg border border-border bg-card">
        <h2 className="border-b border-border px-4 py-3 font-serif text-xl">Suggested connections</h2>
        <ul className="divide-y divide-border">
          {data.suggestions.map(({ item, type, reason }) => <li key={`${item.kind}:${item.id}`} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0 flex-1 basis-56">
              <p className="text-xs text-muted-foreground">{relationLabels[type]}</p>
              <ItemLink item={item} />
              <p className="text-sm text-muted-foreground">{reason}</p>
            </div>
            {data.canWrite && <Button variant="outline" disabled={mutation.isPending} aria-label={`Confirm connection to ${item.label}`} onClick={() => act({ action: 'connect', source, target: item, type })}>Confirm</Button>}
          </li>)}
        </ul>
      </section>}
    </>}
  </div>;
}

function ConnectionPicker({ source, scope, busy, save }: { source: GraphKey; scope: unknown[]; busy: boolean; save: (change: GraphChange) => void }) {
  const [kind, setKind] = useState<GraphKind>('DOCUMENT');
  const [mode, setMode] = useState<'existing' | 'new'>('existing');
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState('');
  const reference = useRef<{ id: string; kind: GraphKind; label: string } | null>(null);
  const isReference = (value: GraphKind): value is typeof referenceKinds[number] => referenceKinds.some(kind => kind === value);
  useEffect(() => {
    const timer = setTimeout(() => setSearch(input.trim()), 250);
    return () => clearTimeout(timer);
  }, [input]);
  const options = useQuery<{ items: GraphItem[] }, Error>({
    queryKey: [...scope, 'picker', kind, search], gcTime: 0, enabled: mode === 'existing',
    queryFn: async ({ signal }) => read(await fetch(`/api/v1/relationships?${new URLSearchParams({ kind, search })}`, { signal, cache: 'no-store' })),
  });
  const choices = options.data?.items.filter(item => item.kind !== source.kind || item.id !== source.id) ?? [];
  const target = choices.find(item => item.id === selected);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const type = values.get('type') as RelationType;
    if (mode === 'new' && isReference(kind)) {
      const label = String(values.get('label')).trim();
      if (reference.current?.kind !== kind || reference.current.label !== label) {
        reference.current = { id: crypto.randomUUID(), kind, label };
      }
      save({ action: 'create-reference', source, referenceId: reference.current.id, kind, label, type });
    } else if (target) save({ action: 'connect', source, target, type });
  }

  return <form aria-label="Add a connection" onSubmit={submit} className="grid gap-3 border-b border-border bg-muted/30 p-4 sm:grid-cols-2">
    <label className="grid min-w-0 gap-1 text-sm">Record type
      <select className={selectStyle} value={kind} onChange={event => {
        const next = event.target.value as GraphKind;
        setKind(next); setMode('existing'); setSelected('');
      }}>
        {graphKinds.map(value => <option key={value} value={value}>{graphLabels[value]}</option>)}
      </select>
    </label>
    {isReference(kind) && <label className="grid min-w-0 gap-1 text-sm">Record source
      <select className={selectStyle} value={mode} onChange={event => setMode(event.target.value === 'new' ? 'new' : 'existing')}>
        <option value="existing">Use an existing record</option>
        <option value="new">Create a named reference</option>
      </select>
    </label>}
    {mode === 'new' ? <label className="grid min-w-0 gap-1 text-sm">Name
      <Input name="label" required maxLength={160} className="min-h-11" />
    </label> : <>
      <label className="grid min-w-0 gap-1 text-sm">Search records
        <Input type="search" value={input} maxLength={100} onChange={event => { setInput(event.target.value); setSelected(''); }} className="min-h-11" />
      </label>
      <label className="grid min-w-0 gap-1 text-sm">Record
        <select className={selectStyle} value={target?.id ?? ''} onChange={event => setSelected(event.target.value)} required>
          <option value="">{options.isPending ? 'Loading…' : choices.length ? 'Choose a record' : 'No matching records'}</option>
          {choices.map(item => <option value={item.id} key={item.id}>{item.label}</option>)}
        </select>
      </label>
      {options.error && <p role="alert" className="text-sm">{options.error.message}</p>}
    </>}
    <RelationSelect key={kind} source={source.kind} target={kind} label="Relationship type" />
    <Button className="justify-self-start" disabled={busy || (mode === 'existing' && !target)}>Connect records</Button>
  </form>;
}
