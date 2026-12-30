import { shiftDay } from './days';
import { isComplete, sharesByDay, shortages, type DayShares, type Shortage } from './garden';
import type { Meal } from './meals';
import { NUTRIENTS, type NutrientKey, type NutrientTotals, type ValueKey } from './nutrients';
import type { Supplement } from './supplements';
import { WEEK_DAYS } from './week';

export interface Change {
  key: NutrientKey;
  label: string;
  from: number;
  to: number;
}

export interface WeekReview {
  /** Vollständig eingetragene Tage der letzten sieben. */
  days: number;
  /** Anteil am Kalorienbedarf im Schnitt. */
  energy: number;
  shortages: Shortage[];
  better: Change[];
  worse: Change[];
}

/** Kleinere Unterschiede sind Zufall. */
const MIN_CHANGE = 0.15;
/** Aus einem einzigen Tag lässt sich keine Woche vergleichen. */
const MIN_DAYS_TO_COMPARE = 3;
const MAX_CHANGES = 2;

const mean = (days: readonly DayShares[], key: ValueKey) =>
  days.reduce((sum, shares) => sum + Math.min(1, shares[key]), 0) / days.length;

/** Die letzten sieben abgeschlossenen Tage, verglichen mit den sieben davor. */
export function reviewWeek(
  meals: readonly Meal[],
  supplements: readonly Supplement[],
  targets: NutrientTotals,
  today: string,
  neutral: readonly ValueKey[] = [],
): WeekReview | null {
  const start = shiftDay(today, -WEEK_DAYS);
  const before = shiftDay(start, -WEEK_DAYS);
  const complete = [...sharesByDay(meals, targets, supplements)].filter(([, shares]) =>
    isComplete(shares),
  );
  const pick = (from: string, to: string) =>
    complete.filter(([day]) => day >= from && day < to).map(([, shares]) => shares);
  const week = pick(start, today);
  if (week.length === 0) return null;
  const previous = pick(before, start);

  const changes =
    Math.min(week.length, previous.length) < MIN_DAYS_TO_COMPARE
      ? []
      : NUTRIENTS.filter(({ key }) => !neutral.includes(key)).map(({ key, label }): Change => ({
          key,
          label,
          from: mean(previous, key),
          to: mean(week, key),
        }));
  return {
    days: week.length,
    energy: week.reduce((sum, { kcal }) => sum + kcal, 0) / week.length,
    shortages: shortages(week, neutral, 3),
    better: changes
      .filter(({ from, to }) => to - from >= MIN_CHANGE)
      .sort((a, b) => b.to - b.from - (a.to - a.from))
      .slice(0, MAX_CHANGES),
    worse: changes
      .filter(({ from, to }) => from - to >= MIN_CHANGE)
      .sort((a, b) => a.to - a.from - (b.to - b.from))
      .slice(0, MAX_CHANGES),
  };
}
