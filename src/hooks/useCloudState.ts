import { useEffect, useState } from 'react';
import { cloudState, type CloudState } from '../services/cloudRecognition';

/** Ob Fotos gerade ausgewertet werden können. `null`, solange die Antwort aussteht. */
export function useCloudState(): CloudState | null {
  const [state, setState] = useState<CloudState | null>(null);
  useEffect(() => {
    let active = true;
    const check = () =>
      void cloudState().then((next) => {
        if (active) setState(next);
      });
    check();
    window.addEventListener('online', check);
    window.addEventListener('offline', check);
    return () => {
      active = false;
      window.removeEventListener('online', check);
      window.removeEventListener('offline', check);
    };
  }, []);
  return state;
}
