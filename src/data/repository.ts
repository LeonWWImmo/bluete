import type { BloodValue, MarkerId } from '../domain/bloodMarkers';

import type { CycleDay } from '../domain/cycle';
import { dayKey, shiftDay } from '../domain/days';
import type { FoodId, Meal, MealItem } from '../domain/meals';

import { belongsInPantry, usualUntil, type PantryItem } from '../domain/pantry';
import type { Recipe } from '../domain/recipes';
import type { ShoppingItem } from '../domain/shopping';
import type { Supplement } from '../domain/supplements';
import { db, type Photo } from './db';

export type MealDraft = Pick<Meal, 'title' | 'items' | 'status'> &
  Partial<Pick<Meal, 'eatenAt' | 'pendingCode'>>;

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

/** Ändert eine Mahlzeit ausgehend vom gespeicherten Stand, sicher auch bei schnellem Tippen. */
export async function changeMeal(
  id: string,
  change: (meal: Meal) => Partial<Pick<Meal, 'title' | 'items' | 'status'>>,
): Promise<void> {
  await db.transaction('rw', db.meals, async () => {
    const meal = await db.meals.get(id);
    if (meal) await db.meals.update(id, change(meal));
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

/** Zuletzt gegessene Zutaten mit der zuletzt verwendeten Menge, jede nur einmal. */
export async function recentItems(limit = 8): Promise<MealItem[]> {
  const meals = await db.meals.orderBy('eatenAt').reverse().limit(40).toArray();
  const items = new Map<FoodId, MealItem>();
  for (const item of meals.flatMap((meal) => meal.items)) {
    if (!items.has(item.foodId)) items.set(item.foodId, item);
  }
  return [...items.values()].slice(0, limit);
}

export const allCycleDays = () => db.cycleDays.orderBy('day').toArray();

/**
 * Ändert einen Zyklustag ausgehend vom gespeicherten Stand, sonst ginge beim schnellen Tippen die
 * vorherige Eingabe verloren. Ein leerer Tag wird gelöscht.
 */
export async function changeCycleDay(
  day: string,
  change: (entry: CycleDay) => Partial<Omit<CycleDay, 'day'>>,
): Promise<void> {
  await db.transaction('rw', db.cycleDays, async () => {
    const entry = (await db.cycleDays.get(day)) ?? { day, symptoms: [] };
    const next = { ...entry, ...change(entry) };
    if (next.flow || next.symptoms.length > 0) await db.cycleDays.put(next);
    else await db.cycleDays.delete(day);
  });
}

export const allSupplements = () => db.supplements.toArray();

export async function addSupplement(supplement: Omit<Supplement, 'id'>): Promise<void> {
  await db.supplements.add({ ...supplement, id: crypto.randomUUID() });
}

/** Zählt ab heute nicht mehr. Vergangene Tage behalten es, denn da wurde es genommen. */
export async function stopSupplement({ id, from }: Supplement, today: string): Promise<void> {
  if (from >= today) await db.supplements.delete(id);
  else await db.supplements.update(id, { to: shiftDay(today, -1) });
}

/** Alle Blutwerte, der neueste zuerst. */
export const allBloodValues = () => db.bloodValues.orderBy('day').reverse().toArray();

export const bloodValuesOf = (marker: MarkerId) =>
  db.bloodValues.where('marker').equals(marker).sortBy('day');

/**
 * Pro Tag gibt es einen Wert, ein zweiter Eintrag korrigiert den ersten.
 * `replacesId` ist der Eintrag, der gerade bearbeitet wird.
 */
export async function saveBloodValue(
  entry: Omit<BloodValue, 'id'>,
  replacesId?: string,
): Promise<void> {
  await db.transaction('rw', db.bloodValues, async () => {
    await db.bloodValues
      .where('marker')
      .equals(entry.marker)
      .filter(({ id, day }) => id === replacesId || day === entry.day)
      .delete();
    await db.bloodValues.add({ ...entry, id: crypto.randomUUID() });
  });
}

export const deleteBloodValue = (id: string) => db.bloodValues.delete(id);

export const allRecipes = () => db.recipes.orderBy('createdAt').reverse().toArray();

export const findRecipe = (id: string) => db.recipes.get(id);

export type RecipeDraft = Omit<Recipe, 'id' | 'createdAt' | 'photoId'>;

/** Speichert ein neues Rezept oder ersetzt ein bestehendes. */
export async function saveRecipe(
  draft: RecipeDraft,
  { id, photo }: { id?: string; photo?: Omit<Photo, 'id'> } = {},
): Promise<string> {
  const recipeId = id ?? crypto.randomUUID();
  await db.transaction('rw', db.recipes, db.photos, async () => {
    const existing = id ? await db.recipes.get(id) : undefined;
    const photoId = photo ? crypto.randomUUID() : existing?.photoId;
    if (photo && photoId) await db.photos.add({ ...photo, id: photoId });
    await db.recipes.put({
      ...draft,
      id: recipeId,
      createdAt: existing?.createdAt ?? Date.now(),
      ...(photoId && { photoId }),
    });
  });
  return recipeId;
}

export async function deleteRecipe(id: string): Promise<void> {
  await db.transaction('rw', db.recipes, db.photos, async () => {
    const recipe = await db.recipes.get(id);
    if (recipe?.photoId) await db.photos.delete(recipe.photoId);
    await db.recipes.delete(id);
  });
}

export const allShopping = () => db.shopping.toArray();

/** Ergänzt die Liste. Was schon offen draufsteht, kommt nicht doppelt. */
export async function addToShopping(
  entries: readonly Pick<ShoppingItem, 'label' | 'note'>[],
): Promise<number> {
  return db.transaction('rw', db.shopping, async () => {
    const listed = new Set(
      (await db.shopping.toArray())
        .filter(({ done }) => !done)
        .map(({ label }) => label.toLowerCase()),
    );
    const now = Date.now();
    const added: ShoppingItem[] = [];
    for (const entry of entries) {
      const key = entry.label.toLowerCase();
      if (listed.has(key)) continue;
      listed.add(key);
      added.push({
        ...entry,
        id: crypto.randomUUID(),
        done: false,
        addedAt: now + added.length,
      });
    }
    await db.shopping.bulkAdd(added);
    return added.length;
  });
}

export const tickShopping = (id: string, done: boolean) => db.shopping.update(id, { done });

export const removeShopping = (ids: readonly string[]) => db.shopping.bulkDelete([...ids]);

/** Legt entfernte Einträge zurück auf die Liste. */
export const restoreShopping = (items: readonly ShoppingItem[]) => db.shopping.bulkPut([...items]);

export const allMeals = () => db.meals.toArray();

export const allDrinks = () => db.drinks.toArray();

export const allGuests = () => db.guests.toArray();

export const addGuests = (ids: readonly string[]) =>
  db.transaction('rw', db.guests, async () => {
    const known = new Set((await allGuests()).map(({ id }) => id));
    await db.guests.bulkAdd(
      ids.filter((id) => !known.has(id)).map((id) => ({ id, at: Date.now(), seen: false })),
    );
  });

export const greetGuests = (ids: readonly string[]) =>
  db.guests.bulkUpdate(ids.map((id) => ({ key: id, changes: { seen: true } })));

export const allPantry = () => db.pantry.orderBy('until').toArray();

/** Legt Dinge in den Vorrat. Was schon da ist, bekommt das neue Datum statt doppelt dazustehen. */
export async function addToPantry(labels: readonly string[], today: string): Promise<void> {
  await db.transaction('rw', db.pantry, async () => {
    const now = Date.now();
    for (const [index, label] of labels.entries()) {
      const key = label.toLowerCase();
      const same = await db.pantry.filter((item) => item.label.toLowerCase() === key).first();
      await db.pantry.put({
        id: same?.id ?? crypto.randomUUID(),
        label,
        until: usualUntil(label, today),
        addedAt: now + index,
      });
    }
  });
}

export const changePantry = (id: string, until: string) => db.pantry.update(id, { until });

export const removePantry = (id: string) => db.pantry.delete(id);

export const restorePantry = (item: PantryItem) => db.pantry.put(item);

/**
 * Räumt den Korb in den Vorrat: in einem Schritt, damit unterwegs nichts verloren geht. Gibt
 * zurück, womit es sich rückgängig machen lässt.
 */
export async function storeShopping(
  items: readonly ShoppingItem[],
  today: string,
): Promise<() => Promise<void>> {
  const before = await allPantry();
  await db.transaction('rw', db.pantry, db.shopping, async () => {
    await addToPantry(items.map(({ label }) => label).filter(belongsInPantry), today);
    await removeShopping(items.map(({ id }) => id));
  });
  return () =>
    db.transaction('rw', db.pantry, db.shopping, async () => {
      await db.pantry.clear();
      await db.pantry.bulkPut(before);
      await restoreShopping(items);
    });
}

/** Gemerkte Backideen, die neueste zuerst. */
export const allSavedBakes = async () =>
  (await db.savedBakes.orderBy('at').reverse().toArray()).map(({ id }) => id);

export async function toggleSavedBake(id: string): Promise<void> {
  await db.transaction('rw', db.savedBakes, async () => {
    if (await db.savedBakes.get(id)) await db.savedBakes.delete(id);
    else await db.savedBakes.add({ id, at: Date.now() });
  });
}

export const allWeights = () => db.weights.orderBy('day').toArray();

const syncProfileWeight = async () => {
  const latest = await db.weights.orderBy('day').last();
  if (latest) await db.profile.update('me', { weightKg: latest.kg });
};

/** Das neueste Gewicht gilt auch für den Bedarf. */
export async function saveWeight(day: string, kg: number): Promise<void> {
  await db.transaction('rw', db.weights, db.profile, async () => {
    await db.weights.put({ day, kg });
    await syncProfileWeight();
  });
}

export async function deleteWeight(day: string): Promise<void> {
  await db.transaction('rw', db.weights, db.profile, async () => {
    await db.weights.delete(day);
    await syncProfileWeight();
  });
}

export const drinkOfDay = async (day: string) => (await db.drinks.get(day))?.ml ?? 0;

export const drinksBetween = (from: string, to: string) =>
  db.drinks.where('day').between(from, to, true, true).toArray();

/** Mit negativer Menge lässt sich ein Tippfehler zurücknehmen. */
export async function addDrink(day: string, ml: number): Promise<void> {
  await db.transaction('rw', db.drinks, async () => {
    const next = Math.max(0, ((await db.drinks.get(day))?.ml ?? 0) + ml);
    if (next > 0) await db.drinks.put({ day, ml: next });
    else await db.drinks.delete(day);
  });
}

/** Trägt alle Werte eines Befunds ein. Pro Tag und Blutwert gibt es nur einen Eintrag. */
export async function saveBloodValues(entries: readonly Omit<BloodValue, 'id'>[]): Promise<void> {
  await db.transaction('rw', db.bloodValues, async () => {
    for (const entry of entries) await saveBloodValue(entry);
  });
}
