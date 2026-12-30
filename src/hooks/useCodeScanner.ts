import { useEffect, useEffectEvent, useState, type RefObject } from 'react';
import type { CodeResult } from '../services/barcode';

const PAUSE_MS = 90;
const HINT_AFTER_MS = 4000;

/**
 * Liest Codes aus dem Livebild, solange `isActive`. `isSlow` wird wahr, wenn länger nichts gefunden
 * wurde, dann hilft ein Hinweis.
 */
export function useCodeScanner(
  videoRef: RefObject<HTMLVideoElement | null>,
  isActive: boolean,
  handlers: { onResult: (result: CodeResult) => void; onError: () => void },
) {
  const [isSlow, setIsSlow] = useState(false);
  const onResult = useEffectEvent(handlers.onResult);
  const onError = useEffectEvent(handlers.onError);

  useEffect(() => {
    if (!isActive) return;
    let active = true;
    let timer: number | undefined;
    const hint = window.setTimeout(() => setIsSlow(true), HINT_AFTER_MS);

    const start = async () => {
      const { createLiveReader } = await import('../services/barcode');
      const read = createLiveReader();
      const tick = async () => {
        const result = videoRef.current ? await read(videoRef.current) : null;
        if (!active) return;
        if (result) {
          navigator.vibrate?.(60);
          onResult(result);
        } else timer = window.setTimeout(() => void tick().catch(fail), PAUSE_MS);
      };
      await tick();
    };
    const fail = () => {
      if (active) onError();
    };
    start().catch(fail);

    return () => {
      active = false;
      window.clearTimeout(timer);
      window.clearTimeout(hint);
      setIsSlow(false);
    };
  }, [isActive, videoRef]);

  return isSlow;
}
