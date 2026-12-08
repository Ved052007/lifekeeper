'use client';

import { invalidateRecordProjections } from '@/lib/queries/record-projections';

import { useState } from 'react';
import { useAuth } from '@clerk/nextjs';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ChevronDown, RefreshCw } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { graphHref, recordHref } from '@/lib/life-graph/contracts';
import type { Evidence, Insight, ReviewInput, ReviewStatus } from '@/lib/insights/contracts';

const path = '/api/v1/records/insights';
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' });
const statuses: Record<ReviewStatus, string> = {
  OPEN: 'Open', ACKNOWLEDGED: 'Acknowledged', SNOOZED: 'Snoozed', DISMISSED: 'Dismissed', RESOLVED: 'Resolved',
};
const actions: { label: string; status: ReviewStatus }[] = [
  { label: 'Acknowledge', status: 'ACKNOWLEDGED' }, { label: 'Snooze 7 days', status: 'SNOOZED' },
  { label: 'Dismiss', status: 'DISMISSED' }, { label: 'Resolve', status: 'RESOLVED' },
];

type Payload = { items: Insight[]; total: number; limited: boolean; canWrite: boolean };

async function load<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error ?? 'Insights are temporarily unavailable.');
  return data;
}

function sourceHref({ kind, id }: Evidence) {
  if (kind === 'WARRANTY') return `/records?tab=warranties&record=${encodeURIComponent(id)}` as const;
  if (kind === 'EVENT') return graphHref({ kind, id });
  return recordHref({ kind, id });
}

function FindingRow({ item, canWrite, pending, onChange }: {
  item: Insight; canWrite: boolean; pending: boolean; onChange: (status: ReviewStatus) => void;
}) {
  const active = item.status === 'OPEN' || item.status === 'ACKNOWLEDGED';
  const available = active ? actions.filter(action => action.status !== item.status) : [{ label: 'Reopen', status: 'OPEN' as const }];

  return <li className="border-b border-border last:border-b-0">
    <details>
      <summary className="group flex cursor-pointer list-none items-start gap-3 px-4 py-4 hover:bg-muted/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring sm:px-5 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1 space-y-1.5">
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-medium">{item.title}</span>
            <span className={item.certainty === 'Possible match' ? 'text-xs text-foreground underline decoration-dotted underline-offset-4' : 'text-xs text-muted-foreground'}>
              {item.certainty}
            </span>
          </span>
          <span className="block break-words text-sm text-muted-foreground">{item.evidence[0]?.label}</span>
          <span className="block text-xs text-muted-foreground">
            {item.snoozedUntil ? 'Snoozed until ' + dateFormat.format(new Date(item.snoozedUntil)) :
              [item.date && dateFormat.format(new Date(item.date)), item.status !== 'OPEN' && statuses[item.status]].filter(Boolean).join(' · ')}
          </span>
        </span>
        <ChevronDown className="mt-1 size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="space-y-4 px-4 pb-5 sm:px-5">
        <p className="text-sm">{item.explanation}</p>
        <ul aria-label="Supporting evidence" className="grid gap-2 sm:grid-cols-2">
          {item.evidence.map((source, index) => {
            const href = sourceHref(source);
            return <li className="min-w-0 rounded-md border border-border bg-muted/35 p-3 text-sm" key={index}>
              {href ? <Link href={href} className="break-words font-medium underline underline-offset-4">{source.label}</Link> : <span className="break-words font-medium">{source.label}</span>}
              <p className="mt-1 whitespace-pre-wrap break-words text-xs text-muted-foreground">{source.detail}</p>
            </li>;
          })}
        </ul>
        <p className="text-sm text-muted-foreground"><span className="font-medium text-foreground">Suggested next step</span> {item.action}</p>
        {canWrite && <div className="flex flex-wrap gap-2">
          {available.map(action => <Button key={action.status} variant="outline" size="sm" className="min-h-10" disabled={pending}
            type="button" onClick={() => onChange(action.status)}>{action.label}</Button>)}
        </div>}
      </div>
    </details>
  </li>;
}

function ReviewWorkspace({ identity }: { identity: string }) {
  const [view, setView] = useState<'active' | 'reviewed'>('active');
  const [page, setPage] = useState(0);
  const [status, setStatus] = useState('');
  const client = useQueryClient();
  const queryKey = ['record-insights', identity];
  const list = useQuery({
    queryKey: [...queryKey, view, page],
    staleTime: 0,
    queryFn: ({ signal }) => load<Payload>(path + '?' + new URLSearchParams({ view, page: String(page) }), { signal }),
    refetchOnWindowFocus: true,
  });
  const review = useMutation({
    mutationFn: (input: ReviewInput) => load(path, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input),
    }),
    onMutate: () => setStatus(''),
    onSuccess: async (_data, input) => {
      setStatus(input.status === 'OPEN' ? 'Insight reopened.' : 'Insight ' + statuses[input.status].toLowerCase() + '.');
      await invalidateRecordProjections(client);
    },
  });
  const data = list.data;
  return <main className="mx-auto max-w-5xl space-y-5 px-4 py-6 sm:px-6 sm:py-8">
    <header className="space-y-2">
      <Link href="/records" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden="true" /> Personal Records
      </Link>
      <h1 className="font-serif text-3xl">Record insights</h1>
      <p className="text-sm text-muted-foreground">Review upcoming dates and possible issues in your records.</p>
    </header>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Insight view">
        {(['active', 'reviewed'] as const).map(value => <Button key={value} size="sm" variant={view === value ? 'default' : 'outline'} aria-pressed={view === value}
          type="button" onClick={() => { setView(value); setPage(0); }}>{value === 'active' ? 'Active' : 'Reviewed'}</Button>)}
      </div>
      <Button size="sm" variant="outline" type="button" disabled={list.isFetching} onClick={() => void list.refetch()}>
        <RefreshCw className="size-4" aria-hidden="true" /> Refresh
      </Button>
    </div>
    <p role="status" className="text-sm text-muted-foreground empty:hidden">{status}</p>
    {review.error && <p role="alert" className="text-sm text-destructive">{review.error.message}</p>}
    {list.isError ? <p role="alert" className="text-sm text-destructive">{list.error.message}</p> : list.isPending ?
      <p role="status" className="text-sm text-muted-foreground">Checking your records…</p> : <>
        {data?.limited && <p className="rounded-md border border-border bg-muted p-3 text-sm">The workspace exceeds the scan limit. Insights cover the sources scanned.</p>}
        {data?.items.length ? <ul className="rounded-lg border border-border bg-card">
          {data.items.map(item => <FindingRow key={item.id} item={item} canWrite={data.canWrite} pending={review.isPending}
            onChange={next => review.mutate({ id: item.id, revision: item.revision, status: next })} />)}
        </ul> : <p className="rounded-lg border border-border bg-card p-6 text-sm text-muted-foreground">
          {page ? 'This page is empty.' : view === 'active' ? 'No active insights in the records checked.' : 'There are no reviewed insights.'}
        </p>}
        {data && (page > 0 || data.total > 24) && <div className="flex items-center justify-between gap-2 text-sm">
          <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(value => value - 1)}>Previous</Button>
          <span>Page {page + 1}</span>
          <Button variant="outline" size="sm" disabled={(page + 1) * 24 >= data.total} onClick={() => setPage(value => value + 1)}>Next</Button>
        </div>}
      </>}
  </main>;
}

export function InsightsWorkspace() {
  const { isLoaded, userId, orgId } = useAuth();
  if (!isLoaded) return <p className="p-6 text-sm">Checking access…</p>;
  if (!userId) return <p className="p-6 text-sm">Sign in to review record insights.</p>;
  const identity = `${userId}:${orgId ?? ''}`;
  return <ReviewWorkspace key={identity} identity={identity} />;
}
