import { useEffect, useState } from 'react';
import type { Recognition } from '../services/deviceRecognition';
import { whenModelReady } from '../services/offlineModel';
import { recognizeMeal } from '../services/recognizeMeal';

export type RecognitionState =
  | { state: 'working' }
  | { state: 'not-installed' }
  | { state: 'failed' }
  | ({ state: 'done' } & Recognition);

/** Erkennt das Foto einer Mahlzeit auf dem Gerät, sobald die Erkennung geladen ist. */
export function useRecognition(mealId: string): RecognitionState {
  const [result, setResult] = useState<RecognitionState>({ state: 'working' });
  useEffect(() => {
    let active = true;
    const show = (next: RecognitionState) => {
      if (active) setResult(next);
    };
    const run = async () => {
      let recognition = await recognizeMeal(mealId);
      if (!recognition) {
        show({ state: 'not-installed' });
        await whenModelReady();
        if (!active) return;
        show({ state: 'working' });
        recognition = await recognizeMeal(mealId);
      }
      show(recognition ? { state: 'done', ...recognition } : { state: 'failed' });
    };
    run().catch((error: unknown) => {
      console.error('Fotoerkennung fehlgeschlagen', error);
      show({ state: 'failed' });
    });
    return () => {
      active = false;
    };
  }, [mealId]);
  return result;
}
