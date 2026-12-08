'use client';

import { useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@clerk/nextjs';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowUpRight, CalendarDays, Plus, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Textarea } from '@/components/ui/textarea';
import { graphHref, graphLabels, recordHref, type GraphChange, type GraphItem } from '@/lib/life-graph/contracts';
import { kindLabels, planDate, readinessKinds, type PlanChange, type PreparationTask, type ReadinessKind, type ReadinessPlan } from '@/lib/readiness/contracts';
import type { listReadinessEvents, readReadiness } from '@/lib/readiness/service';
import { invalidateRecordProjections } from '@/lib/queries/record-projections';

const endpoint = '/api/v1/records/readiness';
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' });
const formatDate = (date: string) => dateFormat.format(new Date(date));
const planHref = (id: string) => `/records/readiness?eventId=${encodeURIComponent(id)}` as const;
const box = 'rounded-lg border border-border bg-card p-4 sm:p-5';
const select = 'h-10 w-full rounded-md border border-input bg-background px-2 text-sm';
const linkKinds = ['DOCUMENT', 'REMINDER', 'ASSET', 'EXPENSE', 'SUBSCRIPTION'] as const;
type LinkKind = typeof linkKinds[number];
type EventList = Awaited<ReturnType<typeof listReadinessEvents>> & { canWrite: boolean };
type Detail = Awaited<ReturnType<typeof readReadiness>> & { canWrite: boolean };

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error || 'Readiness plans are temporarily unavailable.');
  return data;
}

function send<T>(url: string, body: unknown) {
  return request<T>(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
}

function RecordLink({ record, children }: { record: GraphItem; children?: string }) {
  return <Link href={recordHref(record) ?? graphHref(record)} className="inline-flex max-w-full items-baseline gap-1 underline underline-offset-4">
    <span className="min-w-0 [overflow-wrap:anywhere]">{children ?? record.label}</span>
    <ArrowUpRight className="size-3 shrink-0" aria-hidden="true" />
  </Link>;
}

function EventForm({ identity, existing, plan, onSaved }: {
  identity: string; existing?: { id: string; label: string }; plan?: ReadinessPlan; onSaved?: () => void;
}) {
  const router = useRouter();
  const client = useQueryClient();
  const newId = useRef<string | null>(null);
  const write = useMutation({
    mutationFn: (body: PlanChange) => send<{ eventId: string }>(endpoint, body),
    onSuccess: async (result, change) => {
      if (change.operation === 'create') router.replace(planHref(result.eventId));
      await client.invalidateQueries({ queryKey: ['readiness', identity] });
      onSaved?.();
    },
  });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    newId.current ??= crypto.randomUUID();
    const common = {
      eventId: existing?.id ?? newId.current, label: String(form.get('label')),
      kind: String(form.get('kind')) as ReadinessKind, details: String(form.get('details') ?? ''),
    };
    write.mutate(plan ? { ...common, operation: 'details', revision: plan.revision } :
      { ...common, operation: 'create', targetDate: String(form.get('targetDate')) });
  }
  return <form className="grid gap-4" onSubmit={submit}>
    <label className="grid gap-1.5 text-sm">
      Event name
      <Input name="label" defaultValue={existing?.label ?? ''} required maxLength={160} readOnly={Boolean(existing && !plan)} />
    </label>
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="grid gap-1.5 text-sm">
        Event type
        <select name="kind" className={select} defaultValue={plan?.kind ?? 'TRAVEL'}>
          {readinessKinds.map(kind => <option key={kind} value={kind}>{kindLabels[kind]}</option>)}
        </select>
      </label>
      {!plan && <label className="grid gap-1.5 text-sm">Target date<Input type="date" name="targetDate" required /></label>}
    </div>
    <label className="grid gap-1.5 text-sm">
      Planning notes
      <Textarea name="details" defaultValue={plan?.details ?? ''} maxLength={1200} placeholder="Optional" rows={3} />
    </label>
    {write.error && <p role="alert" className="text-sm text-destructive">{write.error.message}</p>}
    <div><Button disabled={write.isPending} type="submit">{write.isPending ? 'Saving…' : plan ? 'Save details' : 'Create plan'}</Button></div>
  </form>;
}

function EventIndex({ identity }: { identity: string }) {
  const query = useQuery({
    queryKey: ['readiness', identity, 'list'],
    queryFn: ({ signal }) => request<EventList>(endpoint, { signal }),
  });
  const data = query.data;
  return <section className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:py-8">
    <header className="space-y-2">
      <h1 className="font-serif text-4xl">Life Readiness</h1>
      <p className="text-sm text-muted-foreground">Plan an event and check how a different date affects your preparation.</p>
    </header>
    {query.isPending && <p role="status" className="text-sm">Loading events…</p>}
    {query.error && <p role="alert" className="text-sm">{query.error.message} <Button variant="outline" onClick={() => void query.refetch()}>Retry</Button></p>}
    {data && <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <section className={box + ' space-y-4'}>
        <h2 className="font-serif text-2xl">Your events</h2>
        {data.limited && <p className="text-sm text-muted-foreground">Showing the first 60 event names.</p>}
        {data.events.length ? <ul className="divide-y divide-border">{data.events.map(event => <li key={event.id} className="py-3">
          <Link href={planHref(event.id)} className="break-words font-medium underline-offset-4 hover:underline">{event.label}</Link>
          <p className="mt-1 text-xs text-muted-foreground">
            {event.kind && event.targetDate ? `${kindLabels[event.kind]} · ${formatDate(event.targetDate)}` : 'Plan setup available'}
          </p>
        </li>)}</ul> : <p className="text-sm text-muted-foreground">Your saved events will appear here.</p>}
      </section>
      {data.canWrite && <section className={box + ' space-y-4'}>
        <h2 className="font-serif text-2xl">New event plan</h2>
        <EventForm identity={identity} />
      </section>}
    </div>}
  </section>;
}

function LinkRecords({ identity, source, existing, canWrite }: {
  identity: string; source: string; existing: { record: GraphItem; edgeId: string }[]; canWrite: boolean;
}) {
  const client = useQueryClient();
  const [kind, setKind] = useState<LinkKind>('DOCUMENT');
  const [search, setSearch] = useState('');
  const [picked, setPicked] = useState('');
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const options = useQuery({
    queryKey: ['readiness-picker', identity, kind, search],
    queryFn: ({ signal }) => request<{ items: GraphItem[] }>('/api/v1/relationships?' + new URLSearchParams({ kind, search }), { signal }),
    enabled: open && canWrite,
  });
  const write = useMutation({
    mutationFn: (change: GraphChange) => send('/api/v1/relationships', change),
    onSuccess: async (_, change) => {
      setNotice(change.action === 'remove' ? 'Record unlinked.' : 'Record linked.');
      setPicked('');
      await invalidateRecordProjections(client);
    },
  });
  const available = (options.data?.items ?? []).filter(item =>
    !existing.some(({ record }) => item.kind === record.kind && item.id === record.id));
  const event = { kind: 'EVENT' as const, id: source };
  return <section className={box + ' space-y-3'} aria-labelledby="linked-records">
    <h2 id="linked-records" className="font-serif text-xl">Linked records</h2>
    {existing.length ? <ul className="divide-y divide-border text-sm">
      {existing.map(({ record, edgeId }) => <li key={edgeId} className="flex flex-wrap items-center justify-between gap-2 py-2">
        <div className="min-w-0"><RecordLink record={record} /><p className="text-xs text-muted-foreground">{graphLabels[record.kind]}</p></div>
        {canWrite && <Button size="sm" variant="ghost" disabled={write.isPending} type="button"
          aria-label={'Unlink ' + record.label} onClick={() => write.mutate({ action: 'remove', source: event, edgeId })}>Unlink</Button>}
      </li>)}
    </ul> : <p className="text-sm text-muted-foreground">Link a record to use it in this plan.</p>}
    {canWrite && <Button size="sm" variant="outline" type="button" aria-expanded={open} onClick={() => setOpen(value => !value)}>
      {open ? 'Close picker' : <><Plus className="size-4" aria-hidden="true" /> Link record</>}
    </Button>}
    {canWrite && open && <form className="grid gap-3" onSubmit={form => {
      form.preventDefault();
      if (available.some(item => item.id === picked)) write.mutate({ action: 'connect', source: event, target: { kind, id: picked }, type: 'EVENT_RECORD' });
    }}>
      <label className="grid gap-1 text-sm">Record type
        <select value={kind} className={select} onChange={event => { setKind(event.target.value as LinkKind); setPicked(''); }}>
          {linkKinds.map(value => <option key={value} value={value}>{graphLabels[value]}</option>)}
        </select>
      </label>
      <label className="grid gap-1 text-sm">Find a record<Input type="search" maxLength={100} value={search}
        onChange={event => { setSearch(event.target.value); setPicked(''); }} /></label>
      <label className="grid gap-1 text-sm">Record to link
        <select className={select + ' truncate'} value={picked} onChange={event => setPicked(event.target.value)}>
          <option value="">{options.isFetching ? 'Searching…' : 'Choose a record'}</option>
          {available.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
        </select>
      </label>
      <div><Button type="submit" size="sm" disabled={!picked || write.isPending}>Add to event</Button></div>
    </form>}
    <p role="status" className="text-sm text-muted-foreground empty:hidden">{notice}</p>
    {(write.error || options.error) && <p role="alert" className="text-sm text-destructive">{(write.error ?? options.error)?.message}</p>}
  </section>;
}

const states = { done: 'Complete', open: 'To do', blocked: 'Blocked', review: 'Needs review' } as const;

function TaskRow({ task, canWrite, busy, onCheck }: {
  task: PreparationTask; canWrite: boolean; busy: boolean; onCheck: (key: NonNullable<PreparationTask['toggle']>, checked: boolean) => void;
}) {
  const key = task.toggle;
  return <li className="border-b border-border last:border-0">
    <details>
      <summary className="grid cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto] gap-3 px-4 py-3.5 hover:bg-muted/35 focus-visible:outline-2 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          <span className="block font-medium [overflow-wrap:anywhere]">{task.title}</span>
          <span className="mt-1 block text-xs text-muted-foreground">{task.basis}{task.date ? ` · ${task.dateLabel} ${formatDate(task.date)}` : ''}</span>
        </span>
        <Badge variant="outline" className={task.state === 'blocked' ? 'self-start border-primary/40 text-primary' : 'self-start'}>
          {task.state === 'blocked' && task.basis === 'Recorded information' ? 'Date conflict' : states[task.state]}
        </Badge>
      </summary>
      <div className="space-y-2 px-4 pb-4 text-sm">
        <p>{task.detail}</p>
        {task.dependsOn && <p className="text-muted-foreground">After {task.dependsOn.toLowerCase()}.</p>}
        {task.evidence && <div className="rounded-md border border-border bg-muted/25 p-3">
          <RecordLink record={task.evidence.record} />
          <p className="mt-1 text-xs text-muted-foreground [overflow-wrap:anywhere]">{task.evidence.excerpt}</p>
        </div>}
        {key && canWrite && task.state !== 'blocked' && <Button size="sm" variant="outline" type="button" disabled={busy}
          onClick={() => onCheck(key, task.state !== 'done')}>{task.state === 'done' ? 'Undo completion' : 'Mark complete'}</Button>}
      </div>
    </details>
  </li>;
}

function DateControl({ saved, simulated, canWrite, busy, onPreview, onSave }: {
  saved: string; simulated: string | null; canWrite: boolean; busy: boolean;
  onPreview: (date: string | null) => void; onSave: (date: string) => void;
}) {
  const [draft, setDraft] = useState(simulated ?? saved);
  const ready = planDate.safeParse(draft).success;
  return <section className={box + ' space-y-3'}>
    <p className="text-xs text-muted-foreground">Saved target {formatDate(saved)}</p>
    <form className="flex flex-wrap items-end gap-2" onSubmit={event => { event.preventDefault(); if (ready) onPreview(draft === saved ? null : draft); }}>
      <label className="grid gap-1 text-sm">Try a target date<Input type="date" required value={draft} onChange={event => setDraft(event.target.value)} /></label>
      <Button variant="outline" type="submit" disabled={!ready || busy || (simulated ?? saved) === draft}>Preview date</Button>
    </form>
    {simulated && <div className="flex flex-wrap items-center gap-2 text-sm">
      <span>Previewing {formatDate(simulated)}</span>
      <Button variant="ghost" size="sm" type="button" onClick={() => { setDraft(saved); onPreview(null); }}>Reset preview</Button>
      {canWrite && <Button size="sm" type="button" disabled={busy} onClick={() => onSave(simulated)}>Save target date</Button>}
    </div>}
  </section>;
}

function EventDetail({ identity, eventId }: { identity: string; eventId: string }) {
  const client = useQueryClient();
  const [preview, setPreview] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const query = useQuery({
    queryKey: ['readiness', identity, eventId, preview],
    staleTime: 0,
    queryFn: ({ signal }) => request<Detail>(endpoint + '?' + new URLSearchParams({ eventId, ...(preview ? { targetDate: preview } : {}) }), { signal }),
    placeholderData: previous => previous,
  });
  const write = useMutation({
    mutationFn: (body: PlanChange) => send(endpoint, body),
    onSuccess: async (_, change) => {
      if (change.operation === 'date') setPreview(null);
      setNotice(change.operation === 'date' ? 'Target date saved.' : 'Preparation updated.');
      await client.invalidateQueries({ queryKey: ['readiness', identity] });
    },
    onError: () => { void client.invalidateQueries({ queryKey: ['readiness', identity, eventId] }); },
  });
  const data = query.data;
  const plan = data?.plan;
  const report = data?.report;
  const busy = write.isPending || query.isFetching;
  const blockers = report?.tasks.filter(task => report.priority.includes(task.id)) ?? [];
  return <section className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:py-8">
    <header className="space-y-2">
      <Link href="/records/readiness" className="inline-flex items-center gap-2 text-sm text-muted-foreground"><ArrowLeft aria-hidden="true" className="size-4" /> Life Readiness</Link>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="min-w-0 font-serif text-4xl [overflow-wrap:anywhere]">{data?.event.label ?? 'Event plan'}</h1>
        {data && <Button variant="outline" size="sm" type="button" disabled={query.isFetching} onClick={() => void query.refetch()}>
          <RefreshCw className="size-4" aria-hidden="true" /> Refresh records
        </Button>}
      </div>
      {plan && <p className="text-sm text-muted-foreground">{kindLabels[plan.kind]}</p>}
    </header>
    {query.isPending && <p role="status" className="text-sm">Loading event…</p>}
    {query.error && <p role="alert" className="text-sm text-destructive">{query.error.message} <Button variant="outline" onClick={() => void query.refetch()}>Retry</Button></p>}
    {write.error && <p role="alert" className="text-sm text-destructive">{write.error.message}</p>}
    <p role="status" className="text-sm text-muted-foreground empty:hidden">{notice}</p>
    {data && !plan && <section className={box + ' max-w-xl space-y-3'}>
      <h2 className="font-serif text-2xl">Set up this event</h2>
      {data.canWrite ? <EventForm identity={identity} existing={data.event} /> : <p className="text-sm text-muted-foreground">A workspace editor can set up this event.</p>}
    </section>}
    {data && plan && report && <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0 space-y-4">
        <DateControl key={plan.targetDate} saved={plan.targetDate} simulated={preview} canWrite={data.canWrite} busy={busy}
          onPreview={value => { setNotice(''); setPreview(value); }}
          onSave={date => write.mutate({ operation: 'date', eventId, revision: plan.revision, targetDate: date })} />
        <section className={box + ' space-y-3'} aria-labelledby="progress-heading">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="progress-heading" className="font-serif text-2xl">Preparation progress</h2>
            <p className="text-sm font-medium tabular-nums">{report.completed} of {report.tasks.length} complete</p>
          </div>
          <Progress aria-label="Completed preparation checks" value={Math.round(report.completed / report.tasks.length * 100)}
            aria-valuetext={`${report.completed} of ${report.tasks.length} complete`} />
          <p className="text-xs text-muted-foreground">Tracks completed preparation checks. Confirm eligibility and requirements with the relevant provider or authority.</p>
          {query.isFetching && preview && <p role="status" className="text-sm">Recalculating for {formatDate(preview)}…</p>}
          {blockers.length > 0 && <div className="rounded-md border border-primary/25 bg-accent/50 p-3 text-sm">
            <h3 className="font-medium">{blockers.length} recorded {blockers.length === 1 ? 'date conflict' : 'date conflicts'}</h3>
            <ul className="mt-1 list-disc pl-5">{blockers.map(task => <li key={task.id}>
              {task.evidence ? <RecordLink record={task.evidence.record} /> : task.title}
            </li>)}</ul>
          </div>}
          {report.limited && <p className="text-xs text-muted-foreground">Some linked sources exceed the analysis limit. Open those records to check the remaining details.</p>}
          {report.reviewChanged && <p className="text-sm text-muted-foreground">Linked documents changed. Review them again to update your progress.</p>}
        </section>
        <section className="space-y-2" aria-labelledby="timeline-heading">
          <h2 id="timeline-heading" className="flex items-center gap-2 font-serif text-2xl"><CalendarDays className="size-5" aria-hidden="true" /> Preparation timeline</h2>
          <ul className="overflow-hidden rounded-lg border border-border bg-card">
            {report.tasks.map(task => <TaskRow key={task.id} task={task} canWrite={data.canWrite && !preview} busy={busy}
              onCheck={(key, checked) => write.mutate({ operation: 'check', eventId, revision: plan.revision, task: key, checked, fingerprint: report.fingerprint ?? undefined })} />)}
          </ul>
        </section>
      </div>
      <aside className="min-w-0 space-y-4">
        <LinkRecords identity={identity} source={eventId} existing={report.links} canWrite={data.canWrite} />
        <section className={box + ' space-y-2'}>
          <h2 className="font-serif text-xl">Recorded costs</h2>
          <p className="text-xs text-muted-foreground">Paid amounts and open linked expenses due by the displayed target.</p>
          {report.cost.length ? <dl className="divide-y divide-border text-sm">{report.cost.map(total => <div className="py-2" key={total.currency}>
            <dt className="font-medium">{total.currency}</dt>
            <dd>Paid {total.paid.toLocaleString(undefined, { maximumFractionDigits: 4 })}</dd>
            <dd>Outstanding {total.outstanding.toLocaleString(undefined, { maximumFractionDigits: 4 })}</dd>
          </div>)}</dl> : <p className="text-sm text-muted-foreground">No linked costs for this date.</p>}
        </section>
        {(plan.details || data.canWrite) && <section className={box + ' space-y-3'}>
          <h2 className="font-serif text-xl">Event details</h2>
          {plan.details && <p className="whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">{plan.details}</p>}
          {data.canWrite && <details>
            <summary className="cursor-pointer pb-3 text-sm underline underline-offset-4">Edit event details</summary>
            <EventForm key={plan.revision} identity={identity} existing={data.event} plan={plan} onSaved={() => setNotice('Event details saved.')} />
          </details>}
        </section>}
        <Link href={graphHref({ kind: 'EVENT', id: eventId })} className="text-sm underline underline-offset-4">Manage connections</Link>
      </aside>
    </div>}
  </section>;
}

export function ReadinessWorkspace({ eventId }: { eventId?: string }) {
  const { isLoaded, userId, orgId } = useAuth();
  if (!isLoaded) return <p className="p-6 text-sm">Checking access…</p>;
  if (!userId) return <p className="p-6 text-sm">Sign in to view event plans.</p>;
  const identity = `${userId}:${orgId ?? ''}`;
  return eventId ? <EventDetail key={identity + ':' + eventId} eventId={eventId} identity={identity} /> :
    <EventIndex key={identity} identity={identity} />;
}
