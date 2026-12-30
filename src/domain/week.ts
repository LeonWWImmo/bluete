import { daysWith, FOOD_GROUPS, fitsDiet, originOf, type Diet } from './foodGroups';
import { shiftDay } from './days';
import type { Meal } from './meals';

export const WEEK_DAYS = 7;

/** Die letzten sieben Tage, heute zuletzt. */
export const lastWeek = (today: string) =>
  Array.from({ length: WEEK_DAYS }, (_, index) => shiftDay(today, index - WEEK_DAYS + 1));

export interface WeekHabit {
  id: string;
  label: string;
  /** Ziel pro Woche in Tagen. */
  goal: number;
  isLimit: boolean;
  goalText: string;
  days: Set<string>;
}

const NUTS = ['baumnuesse', 'mandeln', 'paranuss', 'kuerbiskerne', 'sonnenblumen', 'leinsamen'];

/**
 * Was laut Schweizer Ernährungsempfehlungen 2024 (BLV und SGE) über die Woche zählt und sich
 * nicht an einem einzelnen Tag ablesen lässt.
 */
export function weekHabits(meals: readonly Meal[], today: string, diet?: Diet): WeekHabit[] {
  const [from] = lastWeek(today);
  const week = meals.filter(({ day }) => day >= from && day <= today);
  const daysOf = (ids: readonly string[]) =>
    new Set(
      FOOD_GROUPS.filter(({ id }) => ids.includes(id)).flatMap((group) => [
        ...daysWith(group, week),
      ]),
    );
  const meatDays = new Set(
    week
      .filter(({ items }) => items.some((item) => originOf([item]) === 'fleisch'))
      .map(({ day }) => day),
  );
  return [
    {
      id: 'huelsen',
      label: 'Hülsenfrüchte',
      goal: 1,
      isLimit: false,
      goalText: 'mindestens einmal',
      days: daysOf(['huelsen']),
    },
    {
      id: 'nuesse',
      label: 'Nüsse und Samen',
      goal: 7,
      isLimit: false,
      goalText: 'jeden Tag eine kleine Handvoll',
      days: daysOf(NUTS),
    },
    ...(fitsDiet('fleisch', diet)
      ? [
          {
            id: 'fleisch',
            label: 'Fleisch und Wurst',
            goal: 3,
            isLimit: true,
            goalText: 'höchstens zwei- bis dreimal',
            days: meatDays,
          },
        ]
      : []),
  ];
}
