import { useEffect } from 'react';

/** Der Bildschirm bleibt beim Kochen an. Kann das Handy das nicht, passiert einfach nichts. */
export function useWakeLock(): void {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    let isActive = true;
    const request = async () => {
      if (!('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
      try {
        const next = await navigator.wakeLock.request('screen');
        if (isActive) lock = next;
        else await next.release();
      } catch {
        // Zum Beispiel im Stromsparmodus.
      }
    };
    void request();
    // Beim Wechsel in eine andere App hebt das Handy die Sperre auf.
    document.addEventListener('visibilitychange', request);
    return () => {
      isActive = false;
      document.removeEventListener('visibilitychange', request);
      void lock?.release();
    };
  }, []);
}
