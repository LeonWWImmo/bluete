import { useEffect, useState } from 'react';

const REFRESH_MS = 5 * 60_000;

/** Zeichnet neu, wenn die Zeit weitergeht: Tag und Vorschläge stimmen auch, wenn die App offen blieb. */
export function useClock(): void {
  const [, setTick] = useState(0);
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') setTick((tick) => tick + 1);
    };
    const timer = setInterval(refresh, REFRESH_MS);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
}
