'use client';

import { useEffect } from 'react';
import { useAuth } from '@clerk/nextjs';

export function useLinkedRecord<T>(path: string, id: string | null | undefined, setSelected: (item: T | null) => void) {
  const { userId, orgId } = useAuth();
  useEffect(() => {
    if (!id || !userId) return;
    const controller = new AbortController();
    const recordUrl = `${path}/${encodeURIComponent(id)}`;
    async function load() {
      try {
        const response = await fetch(recordUrl, { signal: controller.signal, cache: 'no-store' });
        if (!response.ok) return;
        const { item } = await response.json() as { item: T };
        if (!controller.signal.aborted) setSelected(item);
      } catch (error) {
        if (!controller.signal.aborted) console.error('Linked record could not be loaded', error instanceof Error ? error.name : 'Error');
      }
    }
    void load();
    return () => controller.abort();
  }, [path, id, userId, orgId, setSelected]);

  return () => {
    setSelected(null);
    if (!id) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get('record') !== id) return;
    url.searchParams.delete('record');
    window.history.replaceState(null, '', url);
  };
}
