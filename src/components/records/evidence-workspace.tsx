'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@clerk/nextjs';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowUpRight, Download, FileText, Plus } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Textarea } from '@/components/ui/textarea';
import { claimKinds, claimLabels, purposeLabels, purposes, timelineSchema, type ClaimKind, type EvidenceChange, type Purpose, type Timeline } from '@/lib/evidence-packs/contracts';
import type { listEvidence, readEvidence } from '@/lib/evidence-packs/service';
import { graphHref, graphLabels, recordHref, type GraphItem } from '@/lib/life-graph/contracts';
import { invalidateRecordProjections } from '@/lib/queries/record-projections';

const endpoint = '/api/v1/records/evidence-packs';
const base = '/records/evidence-packs';
const packHref = (id: string, source?: string) => `${base}?${new URLSearchParams({ collectionId: id, ...(source ? { source } : {}) })}` as const;
const sectionStyle = 'min-w-0 space-y-4 rounded-lg border border-border bg-card p-4 sm:p-5';
const fieldStyle = 'grid min-w-0 gap-1.5 text-sm';
const selectStyle = 'h-10 min-w-0 w-full rounded-md border border-input bg-background px-2 text-sm';
const muted = 'text-sm text-muted-foreground';
type Detail = Awaited<ReturnType<typeof readEvidence>> & { canWrite: boolean };
type Index = { packs: Awaited<ReturnType<typeof listEvidence>>; canWrite: boolean };
type Choice = { id: string; name: string; purpose: Purpose; hasOriginal?: boolean; mode?: 'ORIGINAL' | 'TEXT_COPY' };
type Preview = { text: string; masked: number; token: string };

async function readResponse<T>(response: Response): Promise<T> {
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error || 'Evidence packs are temporarily unavailable.');
  return data;
}

async function request<T>(url: string, signal?: AbortSignal) {
  return readResponse<T>(await fetch(url, { cache: 'no-store', signal }));
}

function post(body: unknown, url = endpoint) {
  return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
}

function SourceLink({ item }: { item: GraphItem }) {
  return <Link href={recordHref(item) ?? graphHref(item)} className="inline-flex max-w-full items-baseline gap-1 underline underline-offset-4">
    <span className="min-w-0 [overflow-wrap:anywhere]">{item.label}</span><ArrowUpRight className="size-3 shrink-0" aria-hidden="true" />
  </Link>;
}

function ErrorNote({ error }: { error: Error | null }) {
  return error && <p role="alert" className="text-sm text-destructive">{error.message}</p>;
}

function PackIndex({ identity, sourceId }: { identity: string; sourceId?: string }) {
  const router = useRouter();
  const cache = useQueryClient();
  const id = useRef<string | null>(null);
  const list = useQuery({ queryKey: ['evidence-packs', identity, 'index'], queryFn: ({ signal }) => request<Index>(endpoint, signal), gcTime: 0 });
  const create = useMutation({
    mutationFn: async (body: EvidenceChange) => readResponse<{ collectionId: string }>(await post(body)),
    onSuccess: async ({ collectionId }) => {
      router.push(packHref(collectionId, sourceId));
      await cache.invalidateQueries({ queryKey: ['evidence-packs', identity] });
    },
  });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    id.current ??= crypto.randomUUID();
    create.mutate({ operation: 'create', collectionId: id.current, kind: String(form.get('kind')) as ClaimKind, title: String(form.get('title')) });
  }
  return <div className="space-y-6">
    <header className="archive-page-heading"><div><h1>Evidence Packs</h1><p>Collect, review and export the records that support a case.</p></div></header>
    {list.isPending && <p role="status" className={muted}>Loading evidence packs…</p>}
    <ErrorNote error={list.error} />
    {list.data && <div className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:items-start">
      <section className={sectionStyle}>
        <h2 className="font-serif text-2xl">Saved packs</h2>
        {sourceId && <p className={muted}>Choose a pack to review the document you opened.</p>}
        {list.data.packs.length === 0 ? <p className={muted}>Create a pack to start collecting evidence.</p> : <ul className="divide-y divide-border">
          {list.data.packs.map(pack => <li key={pack.collectionId} className="py-3">
            <Link href={packHref(pack.collectionId, sourceId)} className="font-medium underline underline-offset-4 [overflow-wrap:anywhere]">{pack.collection.label ?? 'Evidence pack'}</Link>
            <p className={muted}>{claimLabels[pack.kind]} · {pack.reviewed ? 'Narrative reviewed' : 'In preparation'}</p>
          </li>)}
        </ul>}
      </section>
      {list.data.canWrite && <section className={sectionStyle}>
        <h2 className="font-serif text-2xl">New evidence pack</h2>
        <form className="grid gap-4" onSubmit={submit}>
          <label className={fieldStyle}>Case name<Input name="title" required maxLength={160} /></label>
          <label className={fieldStyle}>Case type<select name="kind" className={selectStyle}>{claimKinds.map(kind => <option key={kind} value={kind}>{claimLabels[kind]}</option>)}</select></label>
          <ErrorNote error={create.error} />
          <div><Button type="submit" disabled={create.isPending}><Plus aria-hidden="true" /> Create pack</Button></div>
        </form>
      </section>}
    </div>}
  </div>;
}

const pickerKinds = ['ASSET', 'DOCUMENT', 'EXPENSE', 'SUBSCRIPTION', 'EVENT'] as const;

function RecordPicker({ identity, documentsOnly, onChoose, excluded, busy }: {
  identity: string; documentsOnly?: boolean; onChoose: (item: GraphItem) => void; excluded: string[]; busy?: boolean;
}) {
  const [kind, setKind] = useState<typeof pickerKinds[number]>(documentsOnly ? 'DOCUMENT' : 'ASSET');
  const [search, setSearch] = useState('');
  const results = useQuery({ queryKey: ['evidence-pack-picker', identity, kind, search], gcTime: 0,
    queryFn: ({ signal }) => request<{ items: GraphItem[] }>(`/api/v1/relationships?${new URLSearchParams({ kind, search })}`, signal) });
  const rows = results.data?.items.filter(item => !excluded.includes(item.id)) ?? [];
  return <form className="grid gap-3" onSubmit={event => {
    event.preventDefault();
    const documentId = new FormData(event.currentTarget).get('record');
    const row = rows.find(item => item.id === documentId);
    if (row) onChoose(row);
  }}>
    {!documentsOnly && <label className={fieldStyle}>Context type<select className={selectStyle} value={kind} onChange={event => setKind(event.target.value as typeof kind)}>
      {pickerKinds.map(value => <option key={value} value={value}>{value === 'DOCUMENT' ? 'Document or policy' : graphLabels[value]}</option>)}
    </select></label>}
    <label className={fieldStyle}>{documentsOnly ? 'Find a vault document' : 'Find a context record'}<Input maxLength={100} value={search} onChange={event => setSearch(event.target.value)} /></label>
    <label className={fieldStyle}>{documentsOnly ? 'Vault document' : 'Context record'}<select className={selectStyle} name="record" required key={kind + search}>
      <option value="">{results.isPending ? 'Loading…' : rows.length ? 'Choose a record' : 'No matching records'}</option>
      {rows.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
    </select></label>
    <ErrorNote error={results.error} />
    <div><Button size="sm" variant="outline" type="submit" disabled={busy || rows.length === 0}>{documentsOnly ? 'Review document' : 'Link context'}</Button></div>
  </form>;
}

function SelectionEditor({ collectionId, revision, item, incidentDate, pending, onSave, onClose }: {
  collectionId: string; revision: number; item: Choice; incidentDate: string | null; pending: boolean;
  onSave: (change: EvidenceChange) => void; onClose: () => void;
}) {
  const [purpose, setPurpose] = useState(item.purpose);
  const [terms, setTerms] = useState('');
  const [preview, setPreview] = useState<Preview>();
  const [incidentConfirmed, setIncidentConfirmed] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  const phrases = terms.split(/\r?\n/).map(term => term.trim()).filter(Boolean);
  const previewCopy = useMutation({
    mutationFn: async (values: string[]) => readResponse<Preview>(await post({ operation: 'preview', collectionId, documentId: item.id, terms: values })),
    onSuccess: data => setPreview(data),
  });
  const selection = { collectionId, revision, documentId: item.id, purpose, incidentConfirmed };
  const needsIncidentConfirmation = purpose === 'POLICY' && Boolean(incidentDate);
  return <section aria-label="Evidence selection" className="space-y-4 rounded-lg border border-border bg-background p-4">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div className="min-w-0"><h3 ref={heading} tabIndex={-1} className="font-medium [overflow-wrap:anywhere]">{item.name}</h3>
        <SourceLink item={{ kind: 'DOCUMENT', id: item.id, label: 'Open vault source' }} /></div>
      <Button variant="ghost" size="sm" onClick={onClose}>Close review</Button>
    </div>
    <label className={fieldStyle}>Evidence category<select className={selectStyle} value={purpose} onChange={event => setPurpose(event.target.value as Purpose)}>
      {purposes.map(value => <option key={value} value={value}>{purposeLabels[value]}</option>)}
    </select></label>
    {needsIncidentConfirmation && <label className="flex items-start gap-2 text-sm">
      <input type="checkbox" className="mt-1" checked={incidentConfirmed} onChange={event => setIncidentConfirmed(event.target.checked)} />
      I reviewed this policy for the incident on {incidentDate}.
    </label>}
    <div className="space-y-2">
      <label className={fieldStyle}>Phrases to redact<Textarea rows={3} maxLength={4800} disabled={previewCopy.isPending} value={terms} onChange={event => {
        setTerms(event.target.value); setPreview(undefined); previewCopy.reset();
      }} placeholder="One phrase per line" /></label>
      <p className={muted}>Check the text copy before selecting it. Phrase matches are removed from the copy. Formatting, images and file metadata are omitted.</p>
      <Button variant="outline" size="sm" disabled={previewCopy.isPending || pending} onClick={() => previewCopy.mutate(phrases)}>Preview text copy</Button>
      <ErrorNote error={previewCopy.error} />
    </div>
    {preview && <div className="space-y-3">
      <p role="status" className={muted}>{preview.masked ? `${preview.masked} masked passage${preview.masked === 1 ? '' : 's'}` : 'No redaction applied'} · Text copy preview</p>
      <pre tabIndex={0} aria-label="Text copy preview" className="max-h-64 overflow-auto rounded border p-3 text-sm whitespace-pre-wrap [overflow-wrap:anywhere]">{preview.text}</pre>
      <Button size="sm" disabled={pending || (needsIncidentConfirmation && !incidentConfirmed)} onClick={() => onSave({ ...selection, operation: 'text-copy', terms: phrases, token: preview.token })}>
        {preview.masked ? 'Select redacted copy' : 'Select text copy'}
      </Button>
    </div>}
    {item.hasOriginal !== false && <Button variant="outline" size="sm" disabled={pending || (needsIncidentConfirmation && !incidentConfirmed)} onClick={() => onSave({ ...selection, operation: 'original' })}>Select original unchanged</Button>}
  </section>;
}

function ReadSavedCopy({ collectionId, documentId }: { collectionId: string; documentId: string }) {
  const read = useMutation({ mutationFn: () => request<Pick<Preview, 'text' | 'masked'>>(`${endpoint}?${new URLSearchParams({ collectionId, documentId })}`) });
  return <div className="space-y-2">
    <Button size="sm" variant="ghost" disabled={read.isPending} onClick={() => read.data ? read.reset() : read.mutate()}>{read.data ? 'Close saved copy' : 'Open saved copy'}</Button>
    <ErrorNote error={read.error} />
    {read.data && <pre tabIndex={0} aria-label="Saved text copy" className="max-h-52 overflow-auto rounded border p-3 text-sm whitespace-pre-wrap [overflow-wrap:anywhere]">{read.data.text}</pre>}
  </div>;
}

function Narrative({ pack, busy, onSave }: { pack: Detail; busy: boolean; onSave: (change: EvidenceChange) => void }) {
  const [overview, setOverview] = useState(pack.overview);
  const [items, setItems] = useState<Timeline>(pack.timeline);
  const [reviewed, setReviewed] = useState(pack.reviewed);
  const [message, setMessage] = useState('');
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const timeline = timelineSchema.safeParse(items);
    if (!timeline.success) { setMessage('Each timeline entry needs a valid date and description.'); return; }
    setMessage('');
    onSave({ operation: 'details', collectionId: pack.collectionId, revision: pack.revision, overview: String(fields.get('overview')),
      notes: String(fields.get('notes')), draft: String(fields.get('draft')), timeline: timeline.data, reviewed });
  }
  return <section className={sectionStyle} aria-labelledby="case-narrative-title">
    <h2 id="case-narrative-title" className="font-serif text-2xl">Case narrative</h2>
    <form onSubmit={submit} className="grid gap-4" onChange={() => { if (reviewed) setReviewed(false); }}>
      <div className="space-y-2">
        <label className={fieldStyle}>Case overview<Textarea name="overview" readOnly={!pack.canWrite} maxLength={4000} value={overview} onChange={event => setOverview(event.target.value)} rows={3} /></label>
        {pack.canWrite && !overview && <Button type="button" size="sm" variant="outline" onClick={() => { setOverview(pack.generatedOverview); setReviewed(false); }}>Use suggested overview</Button>}
      </div>
      <div className="space-y-2">
        <h3 className="font-medium">Timeline</h3>
        {pack.recorded.length > 0 && <ul className="space-y-1 rounded border p-2 text-sm">
          {pack.recorded.map(row => <li key={`${row.item.kind}:${row.item.id}`} className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <time dateTime={row.date}>{row.date}</time><span>{row.description}</span><SourceLink item={row.item} />
            {pack.canWrite && items.length < 20 && <Button type="button" variant="ghost" size="sm" onClick={() => {
              setItems(old => [...old, { date: row.date, description: `${row.description} · ${row.item.label}` }]); setReviewed(false);
            }}>Use this date</Button>}
          </li>)}
        </ul>}
        {items.map((item, index) => <div key={index} className="grid gap-2 sm:grid-cols-[minmax(9rem,auto)_minmax(0,1fr)_auto] sm:items-end">
          <label className={fieldStyle}>Date<Input type="date" required readOnly={!pack.canWrite} value={item.date} onChange={event => setItems(old => old.map((row, position) => position === index ? { ...row, date: event.target.value } : row))} /></label>
          <label className={fieldStyle}>Event<Input required readOnly={!pack.canWrite} maxLength={300} value={item.description} onChange={event => setItems(old => old.map((row, position) => position === index ? { ...row, description: event.target.value } : row))} /></label>
          {pack.canWrite && <Button variant="ghost" type="button" size="sm" onClick={() => { setItems(old => old.filter((_, position) => position !== index)); setReviewed(false); }}>Remove date</Button>}
        </div>)}
        {pack.canWrite && items.length < 20 && <Button variant="outline" size="sm" type="button" onClick={() => { setItems(old => [...old, { date: '', description: '' }]); setReviewed(false); }}>Add date</Button>}
      </div>
      <label className={fieldStyle}>Notes<Textarea name="notes" readOnly={!pack.canWrite} maxLength={6000} defaultValue={pack.notes} rows={3} /></label>
      <label className={fieldStyle}>Communication draft<Textarea name="draft" readOnly={!pack.canWrite} maxLength={6000} defaultValue={pack.draft} rows={6} /></label>
      {message && <p role="alert" className="text-sm text-destructive">{message}</p>}
      {pack.canWrite && <>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={reviewed} onChange={event => {
          event.stopPropagation(); setReviewed(event.target.checked);
        }} className="mt-0.5" /> I reviewed this narrative for export</label>
        <div><Button type="submit" disabled={busy}>Save narrative</Button></div>
      </>}
    </form>
  </section>;
}

function ExportPanel({ pack, busy }: { pack: Detail; busy: boolean }) {
  const [ids, setIds] = useState<string[]>([]);
  const [reviewed, setReviewed] = useState(false);
  const [includeNarrative, setIncludeNarrative] = useState(false);
  const [notice, setNotice] = useState('');
  const docs = pack.documents.filter(row => row.available && !row.review.reason);
  const hasOriginals = docs.some(row => ids.includes(row.id) && row.mode === 'ORIGINAL');
  const run = useMutation({
    mutationFn: async () => {
      const response = await post({ operation: 'export', collectionId: pack.collectionId, revision: pack.revision,
        documentIds: ids, originalsReviewed: reviewed, includeNarrative });
      if (!response.ok) await readResponse(response);
      return response.blob();
    },
    onSuccess: blob => {
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'lifekeeper-evidence-pack.zip';
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNotice('Evidence pack download started.');
    },
  });
  return <section className={sectionStyle} aria-labelledby="export-title">
    <h2 id="export-title" className="font-serif text-2xl">Review and export</h2>
    <p className={muted}>{docs.length ? 'Choose which saved selections to include in the ZIP.' : 'Select evidence to prepare a ZIP.'}</p>
    {docs.map(row => <label key={row.id} className="flex min-w-0 items-start gap-2 text-sm">
      <input type="checkbox" checked={ids.includes(row.id)} onChange={event => {
        const { checked } = event.target;
        setIds(old => checked ? [...old, row.id] : old.filter(id => id !== row.id)); setReviewed(false);
      }} className="mt-1" />
      <span className="min-w-0 [overflow-wrap:anywhere]">{row.name}<span className="block text-muted-foreground">{row.mode === 'ORIGINAL' ? 'Original file' : row.masked ? 'Redacted text copy' : 'Recorded text copy'}</span></span>
    </label>)}
    {hasOriginals && <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={reviewed} onChange={event => setReviewed(event.target.checked)} className="mt-0.5" /> I reviewed the original files. They may contain private text or metadata.</label>}
    {pack.reviewed && <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={includeNarrative} onChange={event => setIncludeNarrative(event.target.checked)} className="mt-0.5" /> Include my reviewed narrative, notes and draft</label>}
    <ErrorNote error={run.error} />
    <div><Button disabled={busy || run.isPending || !ids.length || (hasOriginals && !reviewed)} onClick={() => { setNotice(''); run.mutate(); }}><Download aria-hidden="true" /> {run.isPending ? 'Preparing ZIP…' : 'Download ZIP'}</Button></div>
    <p role="status" className={muted}>{notice}</p>
  </section>;
}

function PackDetail({ identity, collectionId, sourceId }: { identity: string; collectionId: string; sourceId?: string }) {
  const cache = useQueryClient();
  const [editing, setEditing] = useState<Choice | null>();
  const [filter, setFilter] = useState<Purpose | null>(null);
  const [notice, setNotice] = useState('');
  const returnFocus = useRef<HTMLElement>(null);
  const listHeading = useRef<HTMLHeadingElement>(null);
  const key = ['evidence-packs', identity];
  const query = useQuery({ queryKey: [...key, collectionId, sourceId], gcTime: 0, staleTime: 0,
    queryFn: ({ signal }) => request<Detail>(`${endpoint}?${new URLSearchParams({ collectionId, ...(sourceId ? { source: sourceId } : {}) })}`, signal) });
  function closeReview() {
    setEditing(null);
    requestAnimationFrame(() => (returnFocus.current?.isConnected ? returnFocus.current : listHeading.current)?.focus());
  }
  const save = useMutation({
    mutationFn: async (input: EvidenceChange) => readResponse(await post(input)),
    onSuccess: async (_, input) => {
      if (input.operation === 'text-copy' || input.operation === 'original') closeReview();
      setNotice(input.operation === 'remove' ? 'Selection removed.' : 'Evidence pack saved.');
      await cache.invalidateQueries({ queryKey: key });
    },
  });
  const connect = useMutation({
    mutationFn: async (target: GraphItem) => readResponse(await post({ action: 'connect', source: { id: collectionId, kind: 'EVIDENCE_COLLECTION' },
      target: { id: target.id, kind: target.kind }, type: 'SUPPORTING_EVIDENCE' }, '/api/v1/relationships')),
    onSuccess: async () => { setNotice('Context linked.'); await invalidateRecordProjections(cache); },
  });
  const pack = query.data;
  const selected = editing === undefined ? pack?.reviewSource : editing;
  const busy = save.isPending || connect.isPending;
  const progress = pack?.checklist.filter(item => item.ready).length ?? 0;
  return <div className="space-y-5">
    <Link href={sourceId ? `${base}?${new URLSearchParams({ source: sourceId })}` : base} className="inline-flex items-center gap-2 text-sm text-muted-foreground"><ArrowLeft aria-hidden="true" className="size-4" /> Evidence Packs</Link>
    {query.isPending && <p role="status" className={muted}>Loading evidence pack…</p>}
    <ErrorNote error={query.error} />
    {sourceId && pack && !pack.reviewSource && <p role="alert" className={muted}>The requested document is unavailable in this workspace.</p>}
    {pack && <>
      <header className="archive-page-heading"><div className="min-w-0"><p>{claimLabels[pack.kind]}</p><h1 className="[overflow-wrap:anywhere]">{pack.title}</h1></div>
        <Button asChild variant="outline"><Link href={graphHref({ kind: 'EVIDENCE_COLLECTION', id: collectionId })}>View connections</Link></Button>
      </header>
      <form key={pack.incidentDate ?? 'none'} aria-label="Incident date" className="flex flex-wrap items-end gap-2" onSubmit={event => {
        event.preventDefault();
        const date = String(new FormData(event.currentTarget).get('incidentDate') || '');
        save.mutate({ operation: 'incident-date', collectionId, revision: pack.revision, date: date || null });
      }}>
        <label className={fieldStyle}>Incident date<Input name="incidentDate" type="date" defaultValue={pack.incidentDate ?? ''} readOnly={!pack.canWrite} /></label>
        {pack.canWrite && <Button type="submit" size="sm" variant="outline" disabled={busy}>Save incident date</Button>}
      </form>
      <div role="status" className={muted}>{notice}</div><ErrorNote error={save.error ?? connect.error} />
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-5">
          <section className={sectionStyle} aria-labelledby="select-evidence-title">
            <div className="flex items-center gap-2"><FileText aria-hidden="true" className="size-5" /><h2 ref={listHeading} tabIndex={-1} id="select-evidence-title" className="font-serif text-2xl">Evidence selection</h2></div>
            {filter && <Button size="sm" variant="ghost" onClick={() => setFilter(null)}>Show all selections</Button>}
            {filter && !pack.documents.some(row => row.purpose === filter) && <p className={muted}>No selection for {purposeLabels[filter].toLowerCase()}.</p>}
            {pack.documents.length > 0 && <ul className="divide-y divide-border">{pack.documents.filter(row => !filter || row.purpose === filter).map(row => <li key={row.id} className="space-y-1 py-3">
              {row.available ? <SourceLink item={{ id: row.id, kind: 'DOCUMENT', label: row.name }} /> : <p>{row.name} · Unavailable</p>}
              <p className={muted}>{purposeLabels[row.purpose]} · {row.mode === 'ORIGINAL' ? 'Original' : row.masked ? 'Redacted text copy' : 'Text copy'}</p>
              {row.available && row.review.reason && <p className="text-sm text-primary"><strong>Needs review.</strong>{' '}
                {row.originalReviewRequired ? 'Review and reselect the original to include it in an export.' : row.review.message}</p>}
              {row.available && !row.review.reason && <p className={muted}>Ready to include</p>}
              {row.review.term && <p className={muted}>Recorded term {row.review.term.start} to {row.review.term.end}</p>}
              {row.available && row.mode === 'ORIGINAL' && <a className="text-sm underline underline-offset-4" href={`/api/v1/documents/${encodeURIComponent(row.id)}/download${row.review.term?.startSpan?.page ? `#page=${row.review.term.startSpan.page}` : ''}`} target="_blank" rel="noreferrer">Preview original</a>}
              {row.available && !row.review.reason && row.mode === 'TEXT_COPY' && <ReadSavedCopy key={pack.revision} collectionId={collectionId} documentId={row.id} />}
              {pack.canWrite && <div className="flex flex-wrap gap-2">
                {row.available && <Button size="sm" variant="outline" onClick={event => { returnFocus.current = event.currentTarget; setEditing(row); }}>Review selection</Button>}
                <Button size="sm" variant="ghost" disabled={busy} onClick={() => save.mutate({ operation: 'remove', collectionId, revision: pack.revision, documentId: row.id })}>Remove selection</Button>
              </div>}
            </li>)}</ul>}
            {pack.canWrite && selected && <SelectionEditor key={selected.id + ':' + pack.incidentDate} collectionId={collectionId} revision={pack.revision} incidentDate={pack.incidentDate} item={selected} pending={busy}
              onSave={input => save.mutate(input)} onClose={closeReview} />}
            {pack.suggestions.length > 0 && <div className="space-y-3"><h3 className="font-medium">Suggested evidence</h3><ul className="space-y-4">
              {pack.suggestions.map(row => <li key={row.id} className="space-y-1 border-l border-border pl-3">
                <SourceLink item={{ id: row.id, kind: 'DOCUMENT', label: row.name }} />
                <p className={muted}>{row.reason}</p>
                {row.excerpt && <blockquote className="text-sm [overflow-wrap:anywhere]">{row.excerpt}</blockquote>}
                {pack.canWrite && <Button size="sm" variant="outline" onClick={() => setEditing(row)}>Review {purposeLabels[row.purpose].toLowerCase()}</Button>}
              </li>)}
            </ul></div>}
            {pack.canWrite && <details className="space-y-3"><summary className="cursor-pointer text-sm font-medium">Find other evidence</summary>
              <RecordPicker documentsOnly identity={identity} excluded={pack.documents.map(row => row.id)} onChoose={item => setEditing({ id: item.id, name: item.label, purpose: item.policy ? 'POLICY' : 'OTHER' })} />
            </details>}
          </section>
          <Narrative key={JSON.stringify([pack.overview, pack.notes, pack.draft, pack.timeline, pack.reviewed])} pack={pack} busy={busy} onSave={input => save.mutate(input)} />
        </div>
        <aside className="min-w-0 space-y-5">
          <section className={sectionStyle}>
            <h2 className="font-serif text-2xl">Evidence checklist</h2>
            <Progress aria-label="Evidence checklist progress" value={100 * progress / pack.checklist.length} />
            <p className={muted}>{progress} of {pack.checklist.length} suggested categories selected</p>
            <ul className="space-y-2">{pack.checklist.map(item => <li key={item.purpose} className="flex flex-wrap justify-between gap-2 text-sm">
              <button type="button" aria-pressed={filter === item.purpose} className="min-h-9 text-left underline-offset-4 hover:underline"
                onClick={() => { setFilter(filter === item.purpose ? null : item.purpose); listHeading.current?.focus(); }}>{purposeLabels[item.purpose]}</button>
              <Badge variant="outline">{item.ready ? 'Ready' : pack.documents.some(row => row.purpose === item.purpose) ? 'Needs review' : 'Missing'}</Badge>
            </li>)}</ul>
          </section>
          <section className={sectionStyle}>
            <h2 className="font-serif text-2xl">Case context</h2>
            {pack.anchors.length > 0 && <ul className="space-y-2">{pack.anchors.map(item => <li key={`${item.kind}:${item.id}`}><SourceLink item={item} /></li>)}</ul>}
            {pack.canWrite && <details className="space-y-3"><summary className="cursor-pointer text-sm font-medium">Link an asset, policy or transaction</summary>
              <RecordPicker identity={identity} excluded={pack.anchors.map(row => row.id)} onChoose={item => connect.mutate(item)} busy={busy} />
            </details>}
          </section>
          {pack.canWrite && <ExportPanel key={pack.revision} pack={pack} busy={busy} />}
        </aside>
      </div>
    </>}
  </div>;
}

export function EvidenceWorkspace({ collectionId, sourceId }: { collectionId?: string; sourceId?: string }) {
  const { isLoaded, userId, orgId } = useAuth();
  if (!isLoaded || !userId) return null;
  const identity = `${userId}:${orgId ?? 'personal'}`;
  return <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
    {collectionId ? <PackDetail key={`${identity}:${collectionId}:${sourceId ?? ''}`} identity={identity} collectionId={collectionId} sourceId={sourceId} /> : <PackIndex key={identity} identity={identity} sourceId={sourceId} />}
  </main>;
}
