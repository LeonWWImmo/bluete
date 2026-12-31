import { useCallback } from 'react';

const positions = new Map<string, number>();

/** Merkt sich, wie weit gescrollt wurde. Wer zurückkommt, ist wieder an derselben Stelle. */
export function useScrollMemory(name: string) {
  return useCallback(
    (element: HTMLElement | null) => {
      if (!element) return;
      element.scrollTop = positions.get(name) ?? 0;
      const remember = () => positions.set(name, element.scrollTop);
      element.addEventListener('scroll', remember, { passive: true });
      return () => element.removeEventListener('scroll', remember);
    },
    [name],
  );
}
