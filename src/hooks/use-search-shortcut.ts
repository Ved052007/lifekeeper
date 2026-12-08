import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};
const getClientSnapshot = () =>
  typeof window !== 'undefined' && /(Mac|iPhone|iPod|iPad)/i.test(navigator.userAgent || navigator.platform || '')
    ? '⌘K'
    : 'Ctrl+K';
const getServerSnapshot = () => 'Ctrl+K';

export function useSearchShortcut(customShortcut?: string): string {
  const osShortcut = useSyncExternalStore(subscribe, getClientSnapshot, getServerSnapshot);
  return customShortcut || osShortcut;
}
