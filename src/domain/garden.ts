import { addTotals, shareOf, sumMeals, type Meal } from './meals';
import { supplementTotals, type Supplement } from './supplements';
import { mapValues, NUTRIENTS, type NutrientTotals, type ValueKey } from './nutrients';

/** Unter diesem Anteil am Tagesbedarf gilt ein Nährstoff als zu kurz gekommen. */
export const SHORT_SHARE = 0.7;

/** Unter der Hälfte der Kalorien wurde wahrscheinlich nicht alles eingetragen. */
export const COMPLETE_DAY_SHARE = 0.5;

export type DayShares = Record<ValueKey, number>;

/** Tage mit Inhalt. Wartende Fotos ohne Zutaten zählen noch nicht. */
export function groupByDay(meals: readonly Meal[]): Map<string, Meal[]> {
  const days = new Map<string, Meal[]>();
  for (const meal of meals) {
    if (meal.items.length === 0) continue;
    days.set(meal.day, [...(days.get(meal.day) ?? []), meal]);
  }
  return days;
}

export const isComplete = (shares: DayShares) => shares.kcal >= COMPLETE_DAY_SHARE;

export function sharesByDay(
  meals: readonly Meal[],
  targets: NutrientTotals,
  supplements: readonly Supplement[] = [],
): Map<string, DayShares> {
  return new Map(
    [...groupByDay(meals)].map(([day, dayMeals]) => {
      const totals = addTotals(sumMeals(dayMeals), supplementTotals(supplements, day));
      return [day, mapValues((key) => shareOf(totals, targets, key))];
    }),
  );
}

export interface Shortage {
  key: ValueKey;
  label: string;
  days: number;
}

/** Nährstoffe, die an den meisten Tagen zu kurz kamen, häufigste zuerst. */
export const shortages = (
  days: readonly DayShares[],
  neutral: readonly ValueKey[] = [],
  limit = 4,
): Shortage[] =>
  NUTRIENTS.filter(({ key }) => !neutral.includes(key))
    .map(({ key, label }) => ({
      key,
      label,
      days: days.filter((shares) => shares[key] < SHORT_SHARE).length,
    }))
    .filter((entry) => entry.days > 0)
    .sort((a, b) => b.days - a.days)
    .slice(0, limit);
