import { useCallback, useEffect, useState } from 'react';
import { recognizeMeal } from '../services/recognizeMeal';
import type { Recognition } from '../services/deviceRecognition';

export type RecognitionState =
  | { state: 'working' }
  | { state: 'not-installed' }
  | { state: 'failed' }
  | ({ state: 'done' } & Recognition);

/** Erkennt das Foto einer Mahlzeit auf dem Gerät. `retry` nach dem Laden des Modells aufrufen. */
export function useRecognition(mealId: string): RecognitionState & { retry: () => void } {
  const [result, setResult] = useState<RecognitionState>({ state: 'working' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    recognizeMeal(mealId)
      .then((recognition): RecognitionState =>
        recognition ? { state: 'done', ...recognition } : { state: 'not-installed' },
      )
      .catch((error: unknown): RecognitionState => {
        console.error('Fotoerkennung fehlgeschlagen', error);
        return { state: 'failed' };
      })
      .then((next) => {
        if (active) setResult(next);
      });
    return () => {
      active = false;
    };
  }, [mealId, attempt]);
  const retry = useCallback(() => {
    setResult({ state: 'working' });
    setAttempt((count) => count + 1);
  }, []);
  return { ...result, retry };
}
