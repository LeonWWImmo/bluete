import { dayKey } from '../domain/days';
import type { Meal, MealItem } from '../domain/meals';
import type { Profile } from '../domain/needs';
import { db, type Photo } from './db';

export type MealDraft = Pick<Meal, 'title' | 'items' | 'status'> &
  Partial<Pick<Meal, 'eatenAt' | 'pendingCode'>>;

export async function loadProfile(): Promise<Profile | null> {
  return (await db.profile.get('me')) ?? null;
}

export async function saveProfile(profile: Profile): Promise<void> {
  await db.profile.put({ ...profile, id: 'me' });
}

export async function createMeal(draft: MealDraft, photo?: Omit<Photo, 'id'>): Promise<Meal> {
  const eatenAt = draft.eatenAt ?? Date.now();
  const photoId = photo ? crypto.randomUUID() : undefined;
  const meal: Meal = {
    ...draft,
    id: crypto.randomUUID(),
    day: dayKey(new Date(eatenAt)),
    eatenAt,
    ...(photoId && { photoId }),
  };
  await db.transaction('rw', db.meals, db.photos, async () => {
    if (photo && photoId) await db.photos.add({ ...photo, id: photoId });
    await db.meals.add(meal);
  });
  return meal;
}

export async function updateMeal(
  id: string,
  changes: Partial<Omit<Meal, 'id' | 'day' | 'photoId'>>,
): Promise<void> {
  const { eatenAt } = changes;
  await db.meals.update(id, {
    ...changes,
    ...(eatenAt !== undefined && { day: dayKey(new Date(eatenAt)) }),
  });
}

/** Trägt ein Ergebnis nur ein, solange niemand die Mahlzeit von Hand ausgefüllt hat. */
export async function resolveWaiting(
  id: string,
  changes: Partial<Omit<Meal, 'id' | 'day' | 'photoId'>>,
): Promise<void> {
  await db.transaction('rw', db.meals, async () => {
    if ((await db.meals.get(id))?.status === 'waiting') await db.meals.update(id, changes);
  });
}

export async function deleteMeal(id: string): Promise<void> {
  await db.transaction('rw', db.meals, db.photos, async () => {
    const meal = await db.meals.get(id);
    if (meal?.photoId) await db.photos.delete(meal.photoId);
    await db.meals.delete(id);
  });
}

export const mealsOfDay = (day: string) => db.meals.where('day').equals(day).sortBy('eatenAt');

export const mealsBetween = (from: string, to: string) =>
  db.meals.where('day').between(from, to, true, true).sortBy('eatenAt');

export const waitingMeals = () => db.meals.where('status').equals('waiting').sortBy('eatenAt');

/** Letzte verschiedene Mahlzeiten, die neueste zuerst. */
export async function recentMeals(limit = 8): Promise<Meal[]> {
  const byTitle = new Map<string, Meal>();
  await db.meals
    .orderBy('eatenAt')
    .reverse()
    .until(() => byTitle.size >= limit)
    .each((meal) => {
      if (meal.items.length > 0 && !byTitle.has(meal.title)) byTitle.set(meal.title, meal);
    });
  return [...byTitle.values()].slice(0, limit);
}

export const titleFromItems = (items: readonly MealItem[]) => {
  const [first, second] = [...items]
    .sort((a, b) => b.grams - a.grams)
    .map((item) => item.name.split(',')[0]);
  if (!first) return 'Mahlzeit';
  return second && second !== first ? `${first} mit ${second}` : first;
};
