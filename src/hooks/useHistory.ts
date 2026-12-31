import { useRemembered } from './useRemembered';
import { allCycleDays, allSupplements, mealsBetween } from '../data/repository';
import type { CycleDay } from '../domain/cycle';
import { dayKey, shiftDay } from '../domain/days';
import type { Meal } from '../domain/meals';
import type { Supplement } from '../domain/supplements';

const LOOKBACK_DAYS = 30;

export interface History {
  today: string;
  /** Mahlzeiten der letzten 30 Tage mit Inhalt, die neueste zuerst. */
  meals: Meal[];
  supplements: Supplement[];
  cycleDays: CycleDay[];
}

/** Alles, was die Vorschläge und der Bereich Körper brauchen. `undefined`, solange geladen wird. */
export function useHistory(): History | undefined {
  const today = dayKey(new Date());
  return useRemembered(`verlauf ${today}`, async () => {
    const [meals, supplements, cycleDays] = await Promise.all([
      mealsBetween(shiftDay(today, -LOOKBACK_DAYS), today),
      allSupplements(),
      allCycleDays(),
    ]);
    return {
      today,
      meals: meals.filter(({ items }) => items.length > 0).reverse(),
      supplements,
      cycleDays,
    };
  });
}
