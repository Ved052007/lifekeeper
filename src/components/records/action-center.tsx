'use client';

import { useRef, useState, type FormEvent } from 'react';
import type { Route } from 'next';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useAuth } from '@clerk/nextjs';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowUpRight, CalendarDays, ChevronDown, RefreshCw } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { invalidateRecordProjections } from '@/lib/queries/record-projections';
import { active, urgency, views, type ActionItem, type ActionMutation, type ActionView } from '@/lib/actions/contracts';
import type { listActions } from '@/lib/actions/service';

type Payload = Awaited<ReturnType<typeof listActions>> & { canWrite: boolean };
type MutationResult = { version?: string; reminderId?: string };
const endpoint = '/api/v1/records/actions';
const utcDate = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' });
const formatDate = (date: string) => utcDate.format(new Date(date));
const labels: Record<ActionView, string> = {
  today: 'Today', upcoming: 'Upcoming', opportunities: 'Opportunities', review: 'Needs review', resolved: 'Resolved', snoozed: 'Snoozed',
};
const feedback = {
  resolve: 'Action completed.', dismiss: 'Action dismissed.', snooze: 'Action snoozed for seven days.',
  reopen: 'Action reopened.', remind: 'Reminder saved.',
} as const;

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error || 'The Action Center is temporarily unavailable.');
  return data;
}

function WeeklyBriefing({ briefing, today, onChoose }: {
  briefing: Payload['briefing']; today: string; onChoose: (view: ActionView) => void;
}) {
  return <aside className="self-start rounded-lg border border-border bg-accent/35 p-5" aria-labelledby="weekly-briefing">
    <div className="flex items-center gap-2 text-muted-foreground">
      <CalendarDays className="size-4" aria-hidden="true" />
      <p className="text-xs">Through {formatDate(briefing.through)}</p>
    </div>
    <h2 id="weekly-briefing" className="mt-2 font-serif text-2xl">Weekly briefing</h2>
    <dl className="divide-y divide-border pt-3 text-sm">
      {([
        ['Overdue', briefing.overdue, 'today'],
        ['Due in the next 7 days', briefing.due, 'upcoming'],
        ['Waiting for review', briefing.review, 'review'],
      ] as const).map(([label, count, view]) => <div key={view} className="flex items-baseline justify-between gap-2 py-2">
        <dt><button type="button" className="text-left underline-offset-4 hover:underline" onClick={() => onChoose(view)}>{label}</button></dt>
        <dd className="font-medium tabular-nums">{count}</dd>
      </div>)}
    </dl>
    {briefing.upcoming.length > 0 && <>
      <h3 className="mb-2 mt-4 text-xs font-medium text-muted-foreground">Next deadlines</h3>
      <ul className="space-y-2">
        {briefing.upcoming.map(item => <li key={item.id} className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-2 text-sm">
          <Link href={item.href as Route} className="min-w-0 break-words underline-offset-4 hover:underline">{item.title}</Link>
          {item.date && <span className="text-xs text-muted-foreground">{item.date === today ? 'Today' : formatDate(item.date)}</span>}
        </li>)}
      </ul>
    </>}
  </aside>;
}

function ActionRow({ item, today, canWrite, busy, onAction }: {
  item: ActionItem; today: string; canWrite: boolean; busy: boolean;
  onAction: (item: ActionItem, operation: ActionMutation['operation'], date?: string) => void;
}) {
  const [reminderOpen, setReminderOpen] = useState(false);
  const [date, setDate] = useState(item.date && item.date >= today ? item.date : today);
  const isActive = active(item);
  const priority = isActive ? urgency(item, today) : null;
  const state = item.status === 'RESOLVED' ? 'Completed' : item.status === 'DISMISSED' ? 'Dismissed' :
    item.status === 'SNOOZED' && item.snoozedUntil ? 'Snoozed until ' + formatDate(item.snoozedUntil) : null;

  function saveReminder(event: FormEvent) {
    event.preventDefault();
    onAction(item, 'remind', date);
  }

  return <li className="border-b border-border last:border-0">
    <details>
      <summary data-action-id={item.id} className="group grid cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto] items-start gap-3 px-4 py-4 hover:bg-muted/40 focus-visible:outline-2 [&::-webkit-details-marker]:hidden sm:px-5">
        <span className="min-w-0 space-y-1.5">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="break-words font-medium">{item.title}</span>
            {priority && <Badge variant="outline" className="border-primary/25 text-primary">{priority}</Badge>}
            {state && <Badge variant="outline">{state}</Badge>}
          </span>
          <span className="block break-words text-xs text-muted-foreground">
            {[item.source, item.date && formatDate(item.date), item.certainty].filter(Boolean).join(' · ')}
          </span>
        </span>
        <ChevronDown className="mt-1 size-4 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="space-y-4 px-4 pb-5 sm:px-5">
        <dl className="grid gap-3 rounded-md bg-muted/35 p-3 text-sm sm:grid-cols-3">
          {([['What happened', item.happened], ['Why it matters', item.matters], ['Next step', item.next]] as const).map(([label, value]) =>
            <div className="min-w-0" key={label}><dt className="font-medium">{label}</dt><dd className="mt-0.5 break-words text-muted-foreground">{value}</dd></div>)}
        </dl>
        <ul className="grid gap-2 sm:grid-cols-2" aria-label="Supporting evidence">
          {item.evidence.map((value, index) => <li key={index} className="min-w-0 rounded-md border border-border p-3 text-sm">
            <Link href={value.href as Route} className="break-words font-medium underline underline-offset-4">{value.label}</Link>
            <p className="mt-1 whitespace-pre-wrap break-words text-xs text-muted-foreground">{value.detail}</p>
          </li>)}
        </ul>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" size="sm" className="min-h-10"><Link href={item.href as Route}>Open source <ArrowUpRight aria-hidden="true" /></Link></Button>
          {item.reminderId && <Button asChild variant="outline" size="sm" className="min-h-10">
            <Link href={`/reminders?record=${encodeURIComponent(item.reminderId)}`}>Open follow-up reminder</Link>
          </Button>}
          {canWrite && isActive && <>
            {item.canResolve && <Button size="sm" className="min-h-10" disabled={busy} type="button" onClick={() => onAction(item, 'resolve')}>Complete</Button>}
            <Button size="sm" variant="outline" className="min-h-10" disabled={busy} type="button" onClick={() => onAction(item, 'snooze')}>Snooze 7 days</Button>
            <Button size="sm" variant="ghost" className="min-h-10" disabled={busy} type="button" onClick={() => onAction(item, 'dismiss')}>Dismiss</Button>
            {item.source !== 'Reminder' && !item.reminderId &&
              <Button size="sm" variant="outline" className="min-h-10" disabled={busy} type="button" aria-expanded={reminderOpen}
                onClick={() => setReminderOpen(value => !value)}>Create reminder</Button>}
          </>}
          {canWrite && !isActive && item.canReopen && <Button size="sm" variant="outline" className="min-h-10" disabled={busy} type="button" onClick={() => onAction(item, 'reopen')}>Reopen</Button>}
        </div>
        {reminderOpen && !item.reminderId && isActive && <form className="flex flex-wrap items-end gap-2" onSubmit={saveReminder}>
          <label className="grid gap-1 text-sm">Reminder date
            <Input type="date" required min={today} value={date} onChange={event => setDate(event.target.value)} />
          </label>
          <Button className="min-h-10" size="sm" disabled={busy} type="submit">Save reminder</Button>
        </form>}
      </div>
    </details>
  </li>;
}

function Workspace({ identity }: { identity: string }) {
  const params = useSearchParams();
  const view = views.find(value => value === params.get('view')) ?? 'today';
  const requestedPage = Number(params.get('page'));
  const page = Number.isInteger(requestedPage) && requestedPage >= 0 && requestedPage <= 1000 ? requestedPage : 0;
  const list = useRef<HTMLUListElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const [message, setMessage] = useState('');
  const [undo, setUndo] = useState<ActionMutation | null>(null);
  const client = useQueryClient();
  const key = ['action-center', identity];
  const query = useQuery({
    queryKey: [...key, view, page],
    staleTime: 0,
    queryFn: ({ signal }) => request<Payload>(endpoint + '?' + new URLSearchParams({ view, page: String(page) }), { signal }),
  });
  const write = useMutation({
    mutationFn: ({ input }: { input: ActionMutation; undoable: boolean }) => request<MutationResult>(endpoint, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input),
    }),
    onSuccess: async (result, { input, undoable }) => {
      const before = Array.from(list.current?.querySelectorAll<HTMLElement>('[data-action-id]') ?? []);
      const previousIndex = Math.max(0, before.findIndex(item => item.dataset.actionId === input.id));
      setMessage(feedback[input.operation]);
      setUndo(undoable && result.version ? { id: input.id, operation: 'reopen', version: result.version } : null);
      await invalidateRecordProjections(client);
      requestAnimationFrame(() => {
        const rows = Array.from(list.current?.querySelectorAll<HTMLElement>('[data-action-id]') ?? []);
        const target = rows.find(item => item.dataset.actionId === input.id) ?? rows[Math.min(previousIndex, rows.length - 1)];
        (target ?? title.current)?.focus();
      });
    },
    onError: () => { void client.invalidateQueries({ queryKey: key }); },
  });
  const data = query.data;
  function choose(next: ActionView, nextPage = 0) {
    if (next === view && nextPage === page) return;
    const url = new URL(window.location.href);
    if (next === 'today') url.searchParams.delete('view');
    else url.searchParams.set('view', next);
    if (nextPage === 0) url.searchParams.delete('page');
    else url.searchParams.set('page', String(nextPage));
    if (url.href !== window.location.href) window.history.pushState(null, '', url);
  }
  function submit(item: ActionItem, operation: ActionMutation['operation'], date?: string) {
    write.mutate({
      input: { id: item.id, operation, version: item.version, date },
      undoable: item.canReopen && ['resolve', 'dismiss', 'snooze'].includes(operation),
    });
  }
  return <section className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8" aria-labelledby="action-center-title">
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 id="action-center-title" ref={title} tabIndex={-1} className="font-serif text-4xl">Needs attention</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">Deadlines, reviews, and follow-ups from your records.</p>
        <nav aria-label="Related views" className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm">
          <Link className="underline underline-offset-4" href="/dashboard">Overview</Link>
          <Link className="underline underline-offset-4" href="/reminders">Reminders and calendar</Link>
          <Link className="underline underline-offset-4" href="/records/evidence-packs">Evidence packs</Link>
        </nav>
      </div>
      <Button size="sm" variant="outline" disabled={query.isFetching} onClick={() => void query.refetch()}>
        <RefreshCw className="size-4" aria-hidden="true" /> Refresh
      </Button>
    </header>
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="min-w-0 space-y-3">
        <Tabs value={view} activationMode="manual" onValueChange={value => choose(value as ActionView)}>
          <TabsList variant="underline" aria-label="Action views" className="h-auto w-full flex-wrap justify-start gap-x-2 gap-y-0 border-b border-border sm:gap-x-4">
            {views.map(value => <TabsTrigger key={value} value={value} variant="underline" className="min-h-11 shrink-0 text-sm">{labels[value]}</TabsTrigger>)}
          </TabsList>
        <TabsContent value={view} className="mt-3 space-y-3">
        <div aria-live="polite" className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground empty:hidden">
          {message && <span>{message}</span>}
          {undo && <Button variant="ghost" size="sm" disabled={write.isPending}
            onClick={() => write.mutate({ input: undo, undoable: false })}>Undo</Button>}
        </div>
        {write.error && <p role="alert" className="text-sm text-destructive">{write.error.message}</p>}
        {query.isError ? <p role="alert" className="text-sm text-destructive">{query.error.message}</p> : query.isPending ?
          <p role="status" className="py-4 text-sm text-muted-foreground">Loading actions…</p> : data && <>
            {data.limited && <p className="rounded-md border border-border bg-muted p-3 text-sm">Some sources exceed the scan limit. The list and briefing cover the records checked.</p>}
            {data.items.length ?
              <ul ref={list} aria-label={labels[view] + ' actions'} className="overflow-hidden rounded-lg border border-border bg-card">
                {data.items.map(item => <ActionRow key={item.id} item={item} today={data.today} canWrite={data.canWrite} busy={write.isPending} onAction={submit} />)}
              </ul> :
              <p className="rounded-lg border border-border bg-card p-6 text-sm text-muted-foreground">
                {page ? 'This page is empty.' : view === 'today' ? 'Nothing due today or marked high priority.' : 'No actions in this view.'}
              </p>}
            {(page > 0 || data.total > 20) && <div className="flex items-center justify-between gap-2 text-sm">
              <Button variant="outline" size="sm" disabled={!page} onClick={() => choose(view, page - 1)}>Previous</Button>
              <span>Page {page + 1}</span>
              <Button variant="outline" size="sm" disabled={(page + 1) * 20 >= data.total} onClick={() => choose(view, page + 1)}>Next</Button>
            </div>}
          </>}
        </TabsContent>
        </Tabs>
      </div>
      {data && <WeeklyBriefing briefing={data.briefing} today={data.today} onChoose={choose} />}
    </div>
  </section>;
}

export function ActionCenter() {
  const { isLoaded, userId, orgId } = useAuth();
  if (!isLoaded) return <p className="p-6 text-sm">Checking access…</p>;
  if (!userId) return <p className="p-6 text-sm">Sign in to view your actions.</p>;
  const identity = `${userId}:${orgId ?? ''}`;
  return <Workspace key={identity} identity={identity} />;
}
