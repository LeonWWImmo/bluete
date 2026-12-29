import { itemsFromIds } from '../domain/foods';
import type { MealItem } from '../domain/meals';

export interface RecognizedMeal {
  title: string;
  items: MealItem[];
}

/**
 * `unavailable`: Dienst nicht erreichbar, später erneut versuchen.
 * `failed`: Auswertung abgebrochen, wenige weitere Versuche lohnen sich.
 * `rejected`: Dieses Foto führt zu keinem Ergebnis.
 */
export class RecognitionError extends Error {
  constructor(readonly kind: 'unavailable' | 'failed' | 'rejected') {
    super(kind);
  }
}

const TIMEOUT_MS = 45_000;

export type CloudState = 'ready' | 'offline' | 'not-configured';

export async function cloudState(): Promise<CloudState> {
  if (!navigator.onLine) return 'offline';
  try {
    const response = await fetch('/api/status', { signal: AbortSignal.timeout(4000) });
    if (!response.ok) return 'offline';
    const { recognition } = (await response.json()) as { recognition: boolean };
    return recognition ? 'ready' : 'not-configured';
  } catch {
    return 'offline';
  }
}

export async function recognizeInCloud(photo: Blob): Promise<RecognizedMeal> {
  let response: Response;
  try {
    response = await fetch('/api/recognize', {
      method: 'POST',
      headers: { 'Content-Type': 'image/jpeg' },
      body: photo,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new RecognitionError('unavailable');
  }
  if (response.status === 400 || response.status === 413) throw new RecognitionError('rejected');
  if (response.status === 502) throw new RecognitionError('failed');
  if (!response.ok) throw new RecognitionError('unavailable');

  const result = (await response.json()) as {
    title: string;
    items: { foodId: number; grams: number }[];
  };
  const items = itemsFromIds(result.items);
  if (items.length === 0) throw new RecognitionError('rejected');
  return { title: result.title, items };
}
