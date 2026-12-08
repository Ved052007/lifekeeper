'use client'

import { useRef, useState } from 'react'
import { FileText, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { RecordStatus, type RecordStatusValue } from './record-status'
import styles from './archive.module.css'

interface SampleRecord {
  id: string
  title: string
  category: string
  status: RecordStatusValue
  date: string
  source: string
}

const records: SampleRecord[] = [
  { id: 'home', title: 'Home insurance policy', category: 'Insurance', status: 'review', date: '15 Dec 2026', source: 'Policy schedule, page 1. Renewal is listed for 15 December 2026.' },
  { id: 'vehicle', title: 'Vehicle registration', category: 'Property', status: 'current', date: '03 Mar 2027', source: 'Registration certificate, page 1. Valid through 3 March 2027.' },
  { id: 'warranty', title: 'Appliance warranty', category: 'Purchases', status: 'overdue', date: '18 Nov 2026', source: 'Warranty statement, page 2. Coverage ended on 18 November 2026.' },
  { id: 'tax', title: '2025 tax return', category: 'Finance', status: 'archived', date: 'No renewal', source: 'Filed tax return, page 1. Tax year 2025.' },
]

function RecordDetails({ record }: { record: SampleRecord }) {
  return <>
    <dl className={styles.facts}>
      <div><dt>Category</dt><dd>{record.category}</dd></div>
      <div><dt>Renewal</dt><dd>{record.date}</dd></div>
      <div><dt>Status</dt><dd><RecordStatus status={record.status} /></dd></div>
    </dl>
    <details className={styles.source} key={record.id}>
      <summary>Source excerpt</summary>
      <p>{record.source}</p>
    </details>
  </>
}

export function ArchivePreview() {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const [selectedId, setSelectedId] = useState(records[0].id)
  const [sheetOpen, setSheetOpen] = useState(false)
  const opener = useRef<HTMLButtonElement>(null)
  const normalizedQuery = query.trim().toLowerCase()
  const visibleRecords = records.filter(record =>
    `${record.title} ${record.category}`.toLowerCase().includes(normalizedQuery) &&
    (filter === 'all' || record.status === filter)
  )
  const selected = visibleRecords.find(record => record.id === selectedId) ?? visibleRecords[0]

  return <section className={styles.theme} aria-labelledby="archive-preview-title">
    <div className={styles.heading}>
      <div>
        <h2 id="archive-preview-title">Document archive</h2>
        <p className={styles.meta}>Sample records</p>
      </div>
      <Button asChild variant="outline"><a href="#component-examples">Component examples</a></Button>
    </div>

    <div className={styles.workspace}>
      <div className="min-w-0">
        <div className={styles.toolbar}>
          <label className={styles.field}>Search records
            <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Title or category" />
          </label>
          <label className={styles.field}>Status
            <select value={filter} onChange={event => setFilter(event.target.value)}>
              <option value="all">All statuses</option>
              <option value="current">Current</option>
              <option value="review">Review due</option>
              <option value="overdue">Overdue</option>
              <option value="archived">Archived</option>
            </select>
          </label>
        </div>
        {visibleRecords.length > 0 && <table className={styles.table}>
          <caption className="sr-only">Sample document records</caption>
          <thead><tr><th scope="col">Record</th><th scope="col">Status</th></tr></thead>
          <tbody>{visibleRecords.map(record => <tr key={record.id} data-selected={selected.id === record.id}>
            <th scope="row">
              <button type="button" className={styles.rowAction} aria-pressed={selected.id === record.id} onClick={event => {
                setSelectedId(record.id)
                if (!window.matchMedia('(min-width: 75rem)').matches) {
                  opener.current = event.currentTarget
                  setSheetOpen(true)
                }
              }}>
                <FileText size={17} aria-hidden="true" />
                <span><span className={styles.recordTitle}>{record.title}</span><span className={`block ${styles.meta}`}>{record.category}</span></span>
              </button>
            </th>
            <td><RecordStatus status={record.status} /></td>
          </tr>)}</tbody>
        </table>}
        <p role="status" className={`${styles.result} ${styles.meta}`}>
          {visibleRecords.length === 0 ? 'No records match your filters.' : `${visibleRecords.length} ${visibleRecords.length === 1 ? 'record' : 'records'}`}
        </p>
      </div>

      <aside className={styles.panel} aria-label="Selected record">
        {selected && <>
          <div className={`flex items-center gap-2 ${styles.meta}`}><ShieldCheck size={16} aria-hidden="true" /> Record details</div>
          <h3>{selected.title}</h3>
          <RecordDetails record={selected} />
        </>}
      </aside>
    </div>

    <Sheet open={sheetOpen && !!selected} onOpenChange={setSheetOpen}>
      {selected && <SheetContent className={`${styles.theme} ${styles.sheet}`} onCloseAutoFocus={event => {
        event.preventDefault()
        opener.current?.focus()
      }}>
        <SheetTitle className={`${styles.sheetTitle} pr-8`}>{selected.title}</SheetTitle>
        <SheetDescription className="sr-only">Sample record details</SheetDescription>
        <RecordDetails record={selected} />
      </SheetContent>}
    </Sheet>
  </section>
}
