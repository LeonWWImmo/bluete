import { db, photoBlob } from '../data/db';
import type { MealItem } from '../domain/meals';
import { addPart, plateTitle } from '../domain/plate';
import { recognizeOnDevice, type Recognition } from './deviceRecognition';

function firstPlate({ known, guesses }: Recognition): { title: string; items: MealItem[] } | null {
  if (known?.isLikely) return { title: known.title, items: known.items };
  const items = guesses
    .filter(({ isLikely }) => isLikely)
    .reduce<MealItem[]>((plate, guess) => addPart(plate, guess), []);
  return items.length > 0 ? { title: plateTitle(items, guesses), items } : null;
}

/**
 * Erkennt das Foto einer Mahlzeit und merkt sich dessen Bildvektor. Was sicher ist, wird beim
 * ersten Mal gleich eingetragen und braucht nur noch eine Bestätigung.
 */
export async function recognizeMeal(mealId: string): Promise<Recognition | null> {
  const meal = await db.meals.get(mealId);
  const photo = meal?.photoId ? await db.photos.get(meal.photoId) : undefined;
  if (!photo) throw new Error('Foto fehlt');
  const recognized = await recognizeOnDevice(photoBlob(photo), photo.id);
  if (!recognized) return null;
  const { embedding, ...recognition } = recognized;
  const plate = firstPlate(recognition);
  await db.transaction('rw', db.meals, db.photos, async () => {
    const current = await db.meals.get(mealId);
    const isUntouched = current?.status === 'review' && current.items.length === 0;
    if (plate && isUntouched && !photo.embedding) await db.meals.update(mealId, plate);
    await db.photos.update(photo.id, { embedding });
  });
  return recognition;
}
