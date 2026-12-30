import { createMeal } from '../data/repository';
import type { Meal } from '../domain/meals';
import { toCompactJpeg } from './image';

export const UNTITLED_MEAL = 'Neue Mahlzeit';

/** Speichert zuerst, erkannt wird auf dem Bildschirm der Mahlzeit. So geht kein Foto verloren. */
export async function capturePhoto(source: Blob, eatenAt?: number): Promise<Meal> {
  const jpeg = await (await toCompactJpeg(source)).arrayBuffer();
  return createMeal(
    { title: UNTITLED_MEAL, items: [], status: 'review', ...(eatenAt && { eatenAt }) },
    { jpeg },
  );
}

export const saveCodeForLater = (code: string) =>
  createMeal({ title: `Code ${code}`, items: [], status: 'waiting', pendingCode: code });
