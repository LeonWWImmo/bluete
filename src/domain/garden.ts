import { shareOf, sumMeals, type Meal } from './meals';
import { mapValues, NUTRIENTS, type NutrientTotals, type ValueKey } from './nutrients';

/** Unter diesem Anteil am Tagesbedarf gilt ein Nährstoff als zu kurz gekommen. */
export const SHORT_SHARE = 0.7;

export type DayShares = Record<ValueKey, number>;

export function sharesByDay(
  meals: readonly Meal[],
  targets: NutrientTotals,
): Map<string, DayShares> {
  const mealsByDay = new Map<string, Meal[]>();
  for (const meal of meals) {
    if (meal.items.length === 0) continue;
    mealsByDay.set(meal.day, [...(mealsByDay.get(meal.day) ?? []), meal]);
  }
  return new Map(
    [...mealsByDay].map(([day, dayMeals]) => {
      const totals = sumMeals(dayMeals);
      return [day, mapValues((key) => shareOf(totals, targets, key))];
    }),
  );
}

export interface Shortage {
  label: string;
  days: number;
}

/** Nährstoffe, die an den meisten Tagen zu kurz kamen, häufigste zuerst. */
export const shortages = (days: readonly DayShares[], limit = 4): Shortage[] =>
  NUTRIENTS.map(({ key, label }) => ({
    label,
    days: days.filter((shares) => shares[key] < SHORT_SHARE).length,
  }))
    .filter((entry) => entry.days > 0)
    .sort((a, b) => b.days - a.days)
    .slice(0, limit);
