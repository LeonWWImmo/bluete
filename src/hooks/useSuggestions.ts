import { useEffect, useState } from 'react';
import { db, photoBlob } from '../data/db';
import { recognizeOnDevice, type Suggestion } from '../services/deviceRecognition';

export type SuggestionState =
  | { state: 'working' }
  | { state: 'not-installed' }
  | { state: 'failed' }
  | { state: 'done'; suggestions: Suggestion[] };

/** Vorschläge der Offline-Erkennung für ein Foto. Merkt sich dabei dessen Bildvektor. */
export function useSuggestions(photoId: string | undefined): SuggestionState {
  const [result, setResult] = useState<SuggestionState>({ state: 'working' });
  useEffect(() => {
    if (!photoId) return;
    let active = true;
    const run = async (): Promise<SuggestionState> => {
      const photo = await db.photos.get(photoId);
      const recognized = photo && (await recognizeOnDevice(photoBlob(photo)));
      if (!recognized) return { state: 'not-installed' };
      await db.photos.update(photoId, { embedding: recognized.embedding });
      return { state: 'done', suggestions: recognized.suggestions };
    };
    run()
      .catch((error: unknown): SuggestionState => {
        console.error('Offline-Erkennung fehlgeschlagen', error);
        return { state: 'failed' };
      })
      .then((next) => {
        if (active) setResult(next);
      });
    return () => {
      active = false;
    };
  }, [photoId]);
  return result;
}
