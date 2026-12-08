import { LifekeeperShell } from '@/components/layout/lifekeeper-shell';
import { InsightsWorkspace } from '@/components/records/insights-workspace';

export const metadata = { title: 'Record insights | Lifekeeper' };

export default function InsightsPage() {
  return <LifekeeperShell breadcrumbs={['Lifekeeper', 'Personal Records', 'Insights']}>
    <InsightsWorkspace />
  </LifekeeperShell>;
}
