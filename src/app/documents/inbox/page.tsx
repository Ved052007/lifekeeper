import { LifekeeperShell } from '@/components/layout/lifekeeper-shell';
import { SmartInbox } from '@/components/inbox/smart-inbox';

export default async function InboxPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id } = await searchParams;
  return (
    <LifekeeperShell breadcrumbs={['Lifekeeper', 'Smart Inbox']}>
      <SmartInbox initialSelected={typeof id === 'string' && /^inbox_[a-f0-9]{64}$/.test(id) ? id : undefined} />
    </LifekeeperShell>
  );
}
