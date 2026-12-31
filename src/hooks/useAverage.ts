import { allSupplements, mealsBetween } from '../data/repository';
import { dayKey, shiftDay } from '../domain/days';
import { averageOf, type Average } from '../domain/health';
import type { NutrientTotals } from '../domain/nutrients';
import { useRemembered } from './useRemembered';

const LOOKBACK_DAYS = 30;

/** Durchschnitt der letzten vollständigen Tage. `undefined`, solange geladen wird. */
export function useAverage(
  targets: NutrientTotals,
  { onlyFood = false } = {},
): Average | null | undefined {
  const today = dayKey(new Date());
  const data = useRemembered(`schnitt ${today}`, () =>
    Promise.all([mealsBetween(shiftDay(today, -LOOKBACK_DAYS), today), allSupplements()]),
  );
  if (!data) return undefined;
  const [meals, supplements] = data;
  return averageOf(meals, onlyFood ? [] : supplements, targets, today);
}
