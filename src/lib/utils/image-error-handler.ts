'use client';

export function useImageErrorHandler(options?: { placeholder?: string; fallbackSrc?: string; hideOnError?: boolean }) {
  const handleImageError = (event: React.SyntheticEvent<HTMLImageElement>) => {
    const img = event.currentTarget;
    if (options?.hideOnError) {
      img.style.display = 'none';
      return;
    }
    if (img && img.dataset.fallbackApplied !== 'true') {
      img.dataset.fallbackApplied = 'true';
      img.src = options?.fallbackSrc || '/images/placeholder.svg';
    }
  };
  return {
    handleImageError,
    onError: handleImageError,
  };
}

export function setupGlobalImageErrorHandler(): () => void {
  if (typeof window === 'undefined') return () => {};
  const listener = (event: Event) => {
    const target = event.target as HTMLElement | null;
    if (
      target &&
      target.tagName === 'IMG' &&
      (target as HTMLImageElement).dataset.fallbackApplied !== 'true'
    ) {
      const img = target as HTMLImageElement;
      img.dataset.fallbackApplied = 'true';
      img.src = '/images/placeholder.svg';
    }
  };
  window.addEventListener('error', listener, true);
  return () => window.removeEventListener('error', listener, true);
}
