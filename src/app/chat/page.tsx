'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { LifekeeperShell } from '@/components/layout/lifekeeper-shell';
import { LifekeeperAssistant } from '@/components/assistant/lifekeeper-assistant';

function ChatPageInner() {
  const searchParams = useSearchParams();
  const initialDocId = searchParams.get('docId');
  const initialPrompt = searchParams.get('prompt');

  return (
    <LifekeeperShell breadcrumbs={['Lifekeeper', 'AI Assistant']}>
      <div className="h-[calc(100dvh-3.5rem)] overflow-hidden">
        <LifekeeperAssistant
          initialDocumentId={initialDocId}
          initialPrompt={initialPrompt}
        />
      </div>
    </LifekeeperShell>
  );
}

export default function ChatPage() {
  return (
    <Suspense
      fallback={
        <LifekeeperShell breadcrumbs={['Lifekeeper', 'AI Life Assistant']}>
          <div className="p-8 text-center text-sm text-muted-foreground">
            Loading Lifekeeper AI Life Assistant...
          </div>
        </LifekeeperShell>
      }
    >
      <ChatPageInner />
    </Suspense>
  );
}
