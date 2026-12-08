import { LifekeeperShell } from '@/components/layout/lifekeeper-shell';
import { ActionCenter } from '@/components/records/action-center';

export const metadata = { title: 'Action Center | Lifekeeper' };

export default function ActionsPage() {
  return <LifekeeperShell breadcrumbs={['Lifekeeper', 'Action Center']}>
    <ActionCenter />
  </LifekeeperShell>;
}
