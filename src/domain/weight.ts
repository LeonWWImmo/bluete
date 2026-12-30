import { LOSS_ALERT } from './conditions';
import { daysBetween } from './days';
import { groupByDay, isComplete, sharesByDay } from './garden';
import { sumMeals, type Meal } from './meals';
import type { NutrientTotals } from './nutrients';

export interface Weight {
  day: string;
  kg: number;
}

const KCAL_PER_KG = 7700;
/** Kürzer schwankt das Wasser im Körper mehr als das Gewicht selbst. */
const MIN_SPAN_DAYS = 14;
const MAX_SPAN_DAYS = 42;
/** Fehlen zu viele Tage, ist der Durchschnitt geraten. */
const MIN_LOGGED_SHARE = 0.7;
const MAX_ADJUST = 400;
/** Kleinere Abweichungen sind Rauschen. */
const MIN_ADJUST = 80;
const roundTo = (value: number, step: number) => Math.round(value / step) * step;

export interface Calibration {
  days: number;
  eatenKcal: number;
  /** Verbrauch, der zu Essen und Gewicht passt. */
  usedKcal: number;
  /** Neuer Ausgleich für das Profil. */
  adjust: number;
}

/** Steigung der Ausgleichsgeraden in kg pro Tag, weniger anfällig als zwei einzelne Messungen. */
function slopeOf(weights: readonly Weight[]): number {
  const [first] = weights;
  const points = weights.map(({ day, kg }) => ({ x: daysBetween(first.day, day), y: kg }));
  const mean = (values: readonly number[]) =>
    values.reduce((sum, value) => sum + value, 0) / values.length;
  const x = mean(points.map((point) => point.x));
  const y = mean(points.map((point) => point.y));
  const spread = points.reduce((sum, point) => sum + (point.x - x) ** 2, 0);
  return points.reduce((sum, point) => sum + (point.x - x) * (point.y - y), 0) / spread;
}

/**
 * Vergleicht das eingetragene Essen mit dem Gewichtsverlauf. `maintenance` ist der bisher
 * berechnete Verbrauch ohne Ausgleich und ohne Ziel. `null`, solange die Angaben nicht reichen.
 */
export function calibrate(
  weights: readonly Weight[],
  meals: readonly Meal[],
  targets: NutrientTotals,
  maintenance: number,
  today: string,
): Calibration | null {
  const recent = [...weights]
    .sort((a, b) => a.day.localeCompare(b.day))
    .filter(({ day }) => day <= today && daysBetween(day, today) <= MAX_SPAN_DAYS);
  if (recent.length < 3) return null;
  const from = recent[0].day;
  const to = recent[recent.length - 1].day;
  const span = daysBetween(from, to);
  if (span < MIN_SPAN_DAYS) return null;
  const between = meals.filter(({ day }) => day >= from && day < to);
  const complete = [...sharesByDay(between, targets)]
    .filter(([, shares]) => isComplete(shares))
    .map(([day]) => day);
  if (complete.length < span * MIN_LOGGED_SHARE) return null;
  const byDay = groupByDay(between);
  const eatenKcal =
    complete.reduce((sum, day) => sum + sumMeals(byDay.get(day) ?? []).kcal, 0) / complete.length;
  const usedKcal = eatenKcal - slopeOf(recent) * KCAL_PER_KG;
  const adjust = roundTo(Math.max(-MAX_ADJUST, Math.min(MAX_ADJUST, usedKcal - maintenance)), 10);
  return {
    days: complete.length,
    eatenKcal: roundTo(eatenKcal, 10),
    usedKcal: roundTo(usedKcal, 10),
    adjust: Math.abs(adjust) < MIN_ADJUST ? 0 : adjust,
  };
}

/** Deutlicher Verlust in den letzten Monaten, als Anteil. `null`, wenn nichts auffällt. */
export function notableLoss(weights: readonly Weight[], today: string): number | null {
  const recent = [...weights]
    .sort((a, b) => a.day.localeCompare(b.day))
    .filter(({ day }) => day <= today && daysBetween(day, today) <= LOSS_ALERT.days);
  const latest = recent.at(-1);
  if (!latest) return null;
  const highest = Math.max(...recent.map(({ kg }) => kg));
  const loss = (highest - latest.kg) / highest;
  return loss >= LOSS_ALERT.share ? loss : null;
}
