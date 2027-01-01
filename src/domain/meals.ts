import { mapValues, type NutrientTotals, type NutrientValues, type ValueKey } from './nutrients';

/**
 * Zahl für die Schweizer Datenbank, "bls:…" für den Bundeslebensmittelschlüssel, "rez:…" für
 * berechnete Gerichte und "ean:…" für Markenprodukte.
 */
export type FoodId = number | `ean:${string}` | `bls:${string}` | `rez:${string}`;

/**
 * Die Nährwerte werden mitgespeichert. So bleiben alte Tage gleich,
 * auch wenn die Datenbank später aktualisiert wird.
 */
export interface MealItem {
  foodId: FoodId;
  name: string;
  grams: number;
  per100: NutrientValues;
  /** Gescanntes Getränk, zählt beim Trinken mit. */
  drink?: boolean;
  /** Lebensmittel, nach dem fehlende Vitamine und Mineralstoffe geschätzt sind. */
  similar?: number;
}

/** `waiting`: Strichcode gemerkt, das Produkt wird bei Empfang nachgeschlagen. */
export type MealStatus = 'waiting' | 'review' | 'ready';

export interface Meal {
  id: string;
  /** Lokaler Kalendertag, YYYY-MM-DD. */
  day: string;
  eatenAt: number;
  title: string;
  items: MealItem[];
  status: MealStatus;
  photoId?: string;
  pendingCode?: string;
}

export const emptyTotals = (): NutrientTotals => mapValues(() => 0);

export function sumItems(items: readonly MealItem[]): NutrientTotals {
  return mapValues((key) =>
    items.reduce((sum, item) => sum + ((item.per100[key] ?? 0) * item.grams) / 100, 0),
  );
}

export const sumMeals = (meals: readonly Meal[]) => sumItems(meals.flatMap((meal) => meal.items));

/** Anteil am Tagesbedarf, 1 = gedeckt. */
export const shareOf = (totals: NutrientTotals, targets: NutrientTotals, key: ValueKey) =>
  targets[key] > 0 ? totals[key] / targets[key] : 0;

/** Lebensmittel, für die ein Wert in der Quelle fehlt. */
export const itemsWithoutValue = (items: readonly MealItem[], key: ValueKey) =>
  items.filter((item) => item.per100[key] === null);

/** Zählt Mengen verschiedener Herkunft zusammen, etwa Essen und Präparate. */
export const addTotals = (a: NutrientTotals, b: NutrientTotals) =>
  mapValues((key) => a[key] + b[key]);

export const scaleItems = (items: readonly MealItem[], factor: number): MealItem[] =>
  items.map((item) => ({ ...item, grams: Math.max(1, Math.round(item.grams * factor)) }));

export const titleFromItems = (items: readonly MealItem[]) => {
  const [first, second] = [...items]
    .sort((a, b) => b.grams - a.grams)
    .map((item) => item.name.split(',')[0]);
  if (!first) return 'Mahlzeit';
  return second && second !== first ? `${first} mit ${second}` : first;
};
