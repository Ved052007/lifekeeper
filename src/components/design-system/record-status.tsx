import { AlertCircle, Archive, CircleCheck, Clock3 } from 'lucide-react'
import styles from './archive.module.css'

const statuses = {
  current: { label: 'Current', icon: CircleCheck },
  review: { label: 'Review due', icon: Clock3 },
  overdue: { label: 'Overdue', icon: AlertCircle },
  archived: { label: 'Archived', icon: Archive },
}

export type RecordStatusValue = keyof typeof statuses

export function RecordStatus({ status }: { status: RecordStatusValue }) {
  const { label, icon: Icon } = statuses[status]
  return <span className={styles.status} data-state={status}><Icon size={14} aria-hidden="true" />{label}</span>
}
