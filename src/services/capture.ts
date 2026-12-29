import { createMeal } from '../data/repository';
import type { Meal } from '../domain/meals';
import { toCompactJpeg } from './image';
import { processQueue } from './queue';

/** Speichert zuerst und wertet danach aus. So geht auch bei Funkloch kein Foto verloren. */
export async function capturePhoto(source: Blob): Promise<Meal> {
  const jpeg = await (await toCompactJpeg(source)).arrayBuffer();
  const meal = await createMeal({ title: 'Neue Mahlzeit', items: [], status: 'waiting' }, { jpeg });
  void processQueue();
  return meal;
}

export const saveCodeForLater = (code: string) =>
  createMeal({ title: `Code ${code}`, items: [], status: 'waiting', pendingCode: code });
