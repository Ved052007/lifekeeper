'use client';

import { useState, type FormEvent } from 'react';
import { useAuth } from '@clerk/nextjs';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import type { Route } from 'next';
import { ArrowUpRight, FileText, Inbox, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DocumentClassificationEnum } from '@/lib/ai/intelligence/types';
import type { getInbox } from '@/lib/inbox/service';
import { policyComparisonHref } from '@/lib/documents/policy-terms';
import { invalidateRecordProjections } from '@/lib/queries/record-projections';
import { DASHBOARD_OVERVIEW_QUERY_KEY } from '@/lib/queries/dashboard-overview';
import { UPLOAD_CONCURRENCY, runWithConcurrency } from '@/lib/documents/batch-upload';

const FileViewerModal = dynamic(() => import('@/components/documents/file-viewer-modal').then(module => module.FileViewerModal), {
  ssr: false, loading: () => <p role="status" className="mt-3 text-sm text-muted-foreground">Loading file preview…</p>,
});

type InboxData = Awaited<ReturnType<typeof getInbox>> & { canWrite: boolean };
type Detail = NonNullable<InboxData['detail']>;
const pending = ['QUEUED', 'PROCESSING'];
const recordRoutes = {
  ASSET: '/records?tab=assets', BILL: '/records?tab=bills', WARRANTY: '/records?tab=warranties',
  IMPORTANT_DATE: '/reminders', SUBSCRIPTION: '/subscriptions',
} as const;
const stages: Record<string, string> = {
  DRAFT: 'Captured', REVIEW: 'Needs review', APPROVED: 'Accepted',
  REJECTED: 'Rejected', ARCHIVED: 'Archived',
};
const state = (item: { workflowStatus: string; processing: { currentStatus: string } }) =>
  item.workflowStatus === 'DRAFT'
    ? ({ QUEUED: 'Queued', PROCESSING: 'Extracting', FAILED: 'Needs retry', CANCELLED: 'Cancelled' })[item.processing.currentStatus] || 'Captured'
    : stages[item.workflowStatus];

async function read<T>(response: Response): Promise<T> {
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(body?.error || 'The inbox is temporarily unavailable');
  return body;
}

export function SmartInbox({ initialSelected = '' }: { initialSelected?: string }) {
  const { isLoaded, userId, orgId } = useAuth();
  const cache = useQueryClient();
  const [selected, select] = useState(initialSelected);
  const [cursor, setCursor] = useState<string>();
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const query = useQuery<InboxData, Error>({
    queryKey: ['smart-inbox', userId, orgId, selected, cursor],
    enabled: isLoaded && Boolean(userId),
    gcTime: 0,
    placeholderData: (previous, previousQuery) => (
      previous && previousQuery?.queryKey[1] === userId && previousQuery.queryKey[2] === orgId &&
      previousQuery.queryKey[4] === cursor ? { ...previous, detail: null } : undefined
    ),
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams();
      if (selected) params.set('id', selected);
      if (cursor) params.set('before', cursor);
      return read<InboxData>(await fetch(`/api/v1/inbox?${params}`, { signal, cache: 'no-store' }));
    },
    refetchInterval: entry => entry.state.data?.items.some(item => pending.includes(item.processing.currentStatus)) ||
      pending.includes(entry.state.data?.detail?.processing.currentStatus ?? '') ? 3000 : false,
  });
  const detail = query.data?.detail;

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const input = form.elements.namedItem('file') as HTMLInputElement | null;
    const files = Array.from(input?.files ?? []);
    if (files.length === 0) return;

    setBusy(true); setError(''); setMessage('');
    try {
      let lastId = '';
      let uploaded = 0;
      let duplicates = 0;
      let firstError = '';

      await runWithConcurrency(files, UPLOAD_CONCURRENCY, async (file) => {
        try {
          const data = new FormData();
          data.append('file', file);
          data.set('inbox', 'true');
          const result = await read<{ id: string; duplicate: boolean }>(
            await fetch('/api/v1/documents/upload', { method: 'POST', body: data })
          );
          lastId = result.id;
          if (result.duplicate) duplicates += 1;
          else uploaded += 1;
        } catch (err) {
          if (!firstError) firstError = (err as Error).message;
        }
      });

      if (uploaded > 0 || duplicates > 0) {
        form.reset();
        setCursor(undefined);
        if (lastId) select(lastId);
        if (files.length === 1) {
          setMessage(duplicates > 0 ? 'This exact file is already in the inbox.' : 'File saved to the inbox.');
        } else {
          setMessage(
            `Processed ${uploaded + duplicates} of ${files.length} files (${uploaded} new, ${duplicates} duplicate${duplicates === 1 ? '' : 's'}).`
          );
        }
        if (uploaded > 0) {
          void cache.invalidateQueries({ queryKey: DASHBOARD_OVERVIEW_QUERY_KEY });
        }
        if (lastId === selected && !cursor) void query.refetch();
      }
      if (firstError) setError(firstError);
    } finally {
      setBusy(false);
    }
  }

  async function review(body: unknown) {
    setBusy(true); setError(''); setMessage('');
    try {
      await read(await fetch(`/api/v1/inbox?id=${encodeURIComponent(selected)}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      }));
      await Promise.all([query.refetch(), invalidateRecordProjections(cache)]);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function open(id: string) { select(id); setError(''); setMessage(''); }

  return (
    <div className="mx-auto max-w-screen-2xl space-y-5 p-4 sm:p-6 xl:p-8">
      <header className="archive-page-heading">
        <div className="space-y-2">
          <h1>Smart Inbox</h1>
          <p className="text-sm text-muted-foreground">Capture a file, check its evidence, and choose what to add to your records.</p>
        </div>
        {query.data?.canWrite && <form onSubmit={upload} className="flex max-w-full flex-wrap items-end gap-2">
          <label className="grid min-w-0 gap-1 text-xs font-medium">
            Documents, screenshots or notes
            <Input name="file" type="file" multiple required className="h-11 max-w-[17rem] bg-card" />
          </label>
          <Button disabled={busy} className="min-h-11"><Upload aria-hidden="true" />Capture files</Button>
        </form>}
      </header>

      <div aria-live="polite" className="text-sm text-muted-foreground">{message}</div>
      {(error || query.error) && <div role="alert" className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card p-3 text-sm">
        {error || query.error?.message}
        {query.error && <Button type="button" variant="outline" onClick={() => { setCursor(undefined); open(''); void query.refetch(); }}>Refresh inbox</Button>}
      </div>}

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(13rem,17rem)_minmax(0,1fr)]">
        <nav aria-label="Captured documents" className="overflow-hidden rounded-lg border border-border bg-card">
          <h2 className="border-b border-border px-4 py-3 text-sm font-semibold">Captured files</h2>
          {query.isPending && <p className="p-4 text-sm text-muted-foreground" role="status">Loading inbox…</p>}
          {query.data?.items.length === 0 && <p className="p-4 text-sm text-muted-foreground">No files on this page.</p>}
          <ul className="max-h-48 divide-y divide-border overflow-y-auto xl:max-h-[34rem]">
            {query.data?.items.map(item => <li key={item.id}>
              <button type="button" onClick={() => open(item.id)} aria-pressed={selected === item.id}
                className="grid min-h-14 w-full grid-cols-[auto_minmax(0,1fr)] gap-2 px-4 py-2.5 text-left hover:bg-muted aria-pressed:bg-accent">
                <FileText aria-hidden="true" className="mt-0.5 size-4 text-primary" />
                <span className="min-w-0 break-words text-sm">{item.name}<span className="mt-1 block text-xs text-muted-foreground">{state(item)}</span></span>
              </button>
            </li>)}
          </ul>
          {(cursor || query.data?.next) && <div className="flex flex-wrap gap-2 border-t border-border p-3">
            {cursor && <Button type="button" variant="outline" onClick={() => setCursor(undefined)}>Newest</Button>}
            {query.data?.next && <Button type="button" variant="outline" onClick={() => setCursor(query.data.next)}>Older</Button>}
          </div>}
        </nav>
        {detail ? <div className="grid min-w-0 gap-4 lg:grid-cols-2">
          <Original detail={detail} />
          <section aria-label="Review document" className="min-w-0 space-y-4 rounded-lg border border-border bg-card p-4">
            <header className="flex items-center justify-between gap-2 border-b border-border pb-3">
              <h2 className="font-serif text-xl">Review</h2>
              <span role="status" className="text-sm text-muted-foreground">{state(detail)}</span>
            </header>
            {pending.includes(detail.processing.currentStatus) && <div className="space-y-2 text-sm">
              <p>{detail.processing.currentStep}</p>
              <progress className="archive-progress h-2 w-full" aria-label="Extraction progress" value={detail.processing.progress} max={100} />
            </div>}
            {detail.processing.error && <p className="text-sm text-terracotta">{detail.processing.error}</p>}
            {detail.possibleDuplicates.length > 0 && <details className="rounded-md border border-border bg-muted p-3 text-sm">
              <summary className="cursor-pointer">Possible duplicates with the same invoice number</summary>
              <ul className="mt-2 space-y-1">
                {detail.possibleDuplicates.map(match => <li key={match.id}><Link className="break-words text-primary underline" href={`/documents/${match.id}` as Route}>{match.name}</Link></li>)}
              </ul>
            </details>}
            {detail.versions.length > 0 && <section aria-label="Possible policy versions" className="space-y-2 rounded-md border border-border p-3 text-sm">
              <p>Possible versions with the same recorded policy identity</p>
              {detail.versions.map(version => <Link key={version.id} href={policyComparisonHref(version.earlierId, version.currentId)} className="block break-words text-primary underline">
                Compare with {version.name} · {version.date}
              </Link>)}
            </section>}
            {query.data?.canWrite && detail.workflowStatus === 'REVIEW' && detail.intelligence &&
              <ReviewForm key={detail.id + detail.processing.runId} detail={detail} busy={busy} send={review} />}
            {detail.intelligence && <Evidence detail={detail} />}
            {query.data?.canWrite && detail.workflowStatus === 'DRAFT' &&
              ['FAILED', 'CANCELLED', 'QUEUED'].includes(detail.processing.currentStatus) &&
              <div className="flex flex-wrap gap-2">
                <Button disabled={busy} variant="outline" type="button" onClick={() => void review({ action: 'retry' })}>
                  {detail.processing.currentStatus === 'QUEUED' ? 'Resend to queue' : 'Retry extraction'}
                </Button>
                {detail.processing.currentStatus !== 'QUEUED' &&
                  <Button disabled={busy} variant="outline" type="button" onClick={() => void review({ action: 'reject' })}>Reject</Button>}
              </div>}
            {detail.workflowStatus === 'APPROVED' && <ul className="space-y-2 border-t border-border pt-3">
              {detail.policyVehicles.map(vehicle => <li key={vehicle.id}>
                <Link href={`/records?tab=assets&record=${encodeURIComponent(vehicle.id)}`} className="break-words text-sm text-primary underline">{vehicle.name}</Link>
              </li>)}
              {detail.intelligence?.linkedRecords?.map(record => <li key={record.id}>
                <Link href={`${recordRoutes[record.type]}${recordRoutes[record.type].includes('?') ? '&' : '?'}record=${encodeURIComponent(record.id)}` as Route} className="break-words text-sm text-primary underline">{record.title}</Link>
              </li>)}
            </ul>}
          </section>
        </div> : <div className="grid min-h-52 place-items-center rounded-lg border border-dashed border-border px-4 text-center text-sm text-muted-foreground">
          <div><Inbox aria-hidden="true" className="mx-auto mb-2 size-6 text-primary" />{selected ? 'Loading selected file…' : 'Select a captured file to review it here.'}</div>
        </div>}
      </div>
    </div>
  );
}

function Original({ detail }: { detail: Detail }) {
  const [preview, setPreview] = useState(false);
  const download = `/api/v1/documents/${detail.id}/download`;
  const image = /^image\/(jpeg|png|webp|gif)$/.test(detail.mimeType);
  const pdf = detail.mimeType === 'application/pdf';
  return (
    <section aria-label="Original source" className="min-w-0 rounded-lg border border-border bg-card p-4">
      <h2 className="break-words font-serif text-xl">{detail.name}</h2>
      <div className="my-3 flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => setPreview(true)} type="button">Preview original</Button>
        <a href={download} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 px-2 text-sm text-primary underline">
          Open file <ArrowUpRight aria-hidden="true" className="size-3" />
        </a>
      </div>
      {image && <img src={download} alt={detail.name} className="mx-auto max-h-80 max-w-full object-contain" />}
      {pdf && <iframe title={`PDF preview of ${detail.name}`} src={download} loading="lazy" className="hidden h-[28rem] w-full rounded-md border border-border md:block" />}
      {detail.extractedText && <details open={!image && !pdf} className="mt-3 border-t border-border pt-2">
        <summary className="cursor-pointer py-2 text-sm font-medium">Extracted source text</summary>
        <pre className="max-h-[30rem] overflow-auto whitespace-pre-wrap break-words rounded-md bg-muted p-3 text-xs">{detail.extractedText}</pre>
      </details>}
      {preview && <FileViewerModal open={preview} onOpenChange={setPreview} document={detail} />}
    </section>
  );
}

function Evidence({ detail }: { detail: Detail }) {
  const intel = detail.intelligence;
  if (!intel) return null;
  const visualReview = !detail.extractedText && intel.modelUsed === 'google-gemini-intelligence';
  const fields = [
    ['Classification', intel.classification], ['Merchant', intel.vendor], ['Issuer', intel.issuer],
    ['Amount', intel.amount], ['Currency', intel.currency], ['Document date', intel.documentDate], ['Due date', intel.dueDate],
    ['Renewal', intel.renewalDate], ['Expiration', intel.expirationDate], ['Warranty', intel.warrantyDuration],
    ['Invoice number', intel.invoiceNumber], ['Policy number', intel.policyNumber],
  ] as const;
  return (
    <div className="space-y-3">
      <p className="break-words text-sm">{intel.summary}</p>
      {visualReview && <p className="text-sm text-terracotta">Compare the visually extracted values with the original before entering them in records.</p>}
      {intel.extractionStatus === 'PARTIAL' && <p className="text-sm text-terracotta">Some fields could not be read. Confirm any missing values from the original.</p>}
      <dl className="divide-y divide-border">
        {fields.filter(([name, field]) => field.value != null && (name === 'Classification' || field.sourceText || visualReview)).map(([name, field]) => <div key={name} className="py-2">
          <dt className="text-xs font-semibold text-muted-foreground">{name}</dt>
          <dd className="break-words text-sm">{field.value}
            <span className="ml-2 text-xs text-muted-foreground">{field.sourceText ? `${Math.round(field.confidence * 100)}% extraction confidence` : 'Source unverified'}</span>
            {field.sourceText && <details className="mt-1">
              <summary className="cursor-pointer text-xs text-primary">Show evidence</summary>
              <blockquote className="mt-1 whitespace-pre-wrap break-words border-l-2 border-primary pl-2 text-xs text-muted-foreground">{field.sourceText}</blockquote>
            </details>}
          </dd>
        </div>)}
      </dl>
    </div>
  );
}

function ReviewForm({ detail, busy, send }: { detail: Detail; busy: boolean; send: (body: unknown) => Promise<void> }) {
  const suggestions = detail.suggestions;
  const [asset, setAsset] = useState(false);
  const [expense, setExpense] = useState(false);
  const [reminder, setReminder] = useState(false);
  const [warranty, setWarranty] = useState(Boolean(suggestions?.warrantyDate));
  const [classification, setClassification] = useState(detail.intelligence?.classification.value ?? 'OTHER');
  const [linkVehicle, setLinkVehicle] = useState(false);
  const policyChoice = classification === 'INSURANCE' ? detail.policyAsset : null;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const value = (name: string) => String(values.get(name) ?? '').trim();
    void send({
      action: 'accept', runId: detail.processing.runId, classification: value('classification'),
      asset: asset ? { name: value('assetName'), currency: value('assetCurrency'), purchaseDate: value('purchaseDate') || undefined } : undefined,
      policyAssetId: !asset && linkVehicle ? policyChoice?.id : undefined,
      expense: expense ? { provider: value('provider'), amount: Number(value('amount')), currency: value('expenseCurrency'), date: value('expenseDate'), paid: values.has('paid') } : undefined,
      reminder: reminder ? { title: value('reminderTitle'), date: value('reminderDate'), warranty } : undefined,
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4 border-t border-border pt-4">
      <label className="grid gap-1 text-sm font-medium">Confirm category
        <select name="classification" value={classification} onChange={event => {
          const parsed = DocumentClassificationEnum.safeParse(event.target.value);
          if (parsed.success) { setClassification(parsed.data); setLinkVehicle(false); }
        }}
          className="h-11 rounded-md border border-input bg-card px-3">
          {DocumentClassificationEnum.options.map(value => <option key={value}>{value}</option>)}
        </select>
      </label>
      <p className="text-sm text-muted-foreground">Select records to create and confirm their values. Selected records link to this document.</p>
      {policyChoice && !asset && <div className="space-y-1 rounded-md border border-border p-3">
        <label className="flex gap-2 text-sm"><input type="checkbox" checked={linkVehicle} onChange={event => setLinkVehicle(event.target.checked)} />Link existing vehicle · {policyChoice.name}</label>
        <p className="break-words text-xs text-muted-foreground">{policyChoice.excerpt}</p>
      </div>}
      <label className="flex gap-2 text-sm"><input type="checkbox" checked={asset} disabled={linkVehicle} onChange={e => setAsset(e.target.checked)} />Create asset</label>
      {asset && <fieldset className="space-y-2 rounded-md border border-border p-3">
        <Field label="Asset name" name="assetName" value={suggestions?.item} />
        {suggestions?.itemEvidence && <p className="break-words text-xs text-muted-foreground">{suggestions.itemEvidence}</p>}
        <Field label="Asset currency" name="assetCurrency" value={suggestions?.currency} />
        <Field label="Purchase date" name="purchaseDate" type="date" value={suggestions?.purchaseDate} optional />
      </fieldset>}
      <label className="flex gap-2 text-sm"><input type="checkbox" checked={expense} onChange={e => setExpense(e.target.checked)} />Log expense or bill</label>
      {expense && <fieldset className="space-y-2 rounded-md border border-border p-3">
        <Field label="Expense provider" name="provider" value={suggestions?.merchant} />
        <Field label="Expense amount" name="amount" type="number" value={suggestions?.amount} />
        <Field label="Expense currency" name="expenseCurrency" value={suggestions?.currency} />
        <Field label="Payment or due date" name="expenseDate" type="date" value={suggestions?.expenseDate} />
        <label className="flex gap-2 text-sm"><input name="paid" type="checkbox" />I confirm this was paid</label>
      </fieldset>}
      <label className="flex gap-2 text-sm"><input type="checkbox" checked={reminder} onChange={e => setReminder(e.target.checked)} />Set reminder</label>
      {reminder && <fieldset className="space-y-2 rounded-md border border-border p-3">
        <Field label="Reminder title" name="reminderTitle" value={suggestions?.warrantyDate && suggestions.item ? `${suggestions.item} warranty expires` : suggestions?.policyExpiry ? 'Insurance policy expires' : null} />
        <Field label="Reminder date" name="reminderDate" type="date" value={suggestions?.reminderDate} />
        {suggestions?.reminderEvidence && <p className="break-words text-xs text-muted-foreground">{suggestions.reminderEvidence}</p>}
        <label className="flex gap-2 text-sm"><input type="checkbox" checked={warranty} onChange={e => setWarranty(e.target.checked)} />Warranty expiry for the selected asset</label>
        {warranty && !asset && <p className="text-xs text-muted-foreground">Select an asset to attach this warranty.</p>}
      </fieldset>}
      <div className="flex flex-wrap gap-2">
        <Button disabled={busy || (reminder && warranty && !asset)} className="min-h-11">Accept review</Button>
        <Button type="button" variant="outline" disabled={busy} onClick={() => void send({ action: 'reject' })} className="min-h-11">Reject suggestions</Button>
      </div>
    </form>
  );
}

function Field({ label, name, type = 'text', value, optional }: {
  label: string; name: string; type?: string; value: string | number | null | undefined; optional?: boolean;
}) {
  return <label className="grid gap-1 text-xs font-medium">{label}
    <Input name={name} type={type} defaultValue={value ?? ''} required={!optional}
      min={type === 'number' ? 0 : undefined} step={type === 'number' ? '0.01' : undefined} />
  </label>;
}
