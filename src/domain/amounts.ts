import { categoryOf, normalizeText } from './foods';
import type { MealItem } from './meals';

export type Unit = 'g' | 'ml';

const DRINKS =
  /^Alkoholfreie Getränke|^Alkoholhaltige Getränke|^Milch und Milchprodukte\/Milch|Pflanzliche Getränke|^Früchte\/Frucht(?!.*getrocknet)/;
/** Der Name entscheidet, wo die Kategorie mehr umfasst als Trinkbares. */
const DRINK_NAME =
  /saft|milch|\btee\b|eistee|kaffee|smoothie|shake|drink|getrank|molke|limonade|nektar|schorle|wasser(?!melone)/;
const NOT_DRUNK = /pulver|dessert|mousse|milchreis|konserve|getrocknet|schokolade \(/;
const ALWAYS_DRINKS = /^Alkohol|Pflanzliche Getränke/;

/** Trinkbares misst man in Milliliter. Gerechnet wird weiter mit 1 ml = 1 g. */
export function isLiquid({
  foodId,
  name,
  drink,
}: Pick<MealItem, 'foodId' | 'name' | 'drink'>): boolean {
  if (drink !== undefined) return drink;
  const text = normalizeText(name);
  if (NOT_DRUNK.test(text)) return false;
  const category = categoryOf(foodId);
  // Berechnete Gerichte kennen ihre Kategorie erst, wenn die Suche geladen ist.
  if (!category) return String(foodId).startsWith('rez:') && /smoothie|shake/.test(text);
  return DRINKS.test(category) && (ALWAYS_DRINKS.test(category) || DRINK_NAME.test(text));
}

export const unitOf = (item: Pick<MealItem, 'foodId' | 'name' | 'drink'>): Unit =>
  isLiquid(item) ? 'ml' : 'g';

export const LITRE = 1000;

export const formatMl = (ml: number) =>
  ml >= LITRE
    ? `${(ml / LITRE).toLocaleString('de-CH', { maximumFractionDigits: 2 })} l`
    : `${Math.round(ml)} ml`;

/** "330 ml", "1.5 l" oder "120 g". */
export const formatAmount = (item: Pick<MealItem, 'foodId' | 'name' | 'drink' | 'grams'>) =>
  isLiquid(item) ? formatMl(item.grams) : `${item.grams} g`;
