import { Suspense } from 'react';
import { LifekeeperShell } from '@/components/layout/lifekeeper-shell';
import { ActionCenter } from '@/components/records/action-center';

export const metadata = { title: 'Needs attention | Lifekeeper' };

export default function ActionsPage() {
  return <LifekeeperShell breadcrumbs={['Lifekeeper', 'Needs attention']}>
    <Suspense fallback={<p role="status" className="p-6 text-sm">Loading actions…</p>}>
      <ActionCenter />
    </Suspense>
  </LifekeeperShell>;
}
