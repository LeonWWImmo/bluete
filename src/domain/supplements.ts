import { emptyTotals } from './meals';
import type { NutrientTotals, ValueKey } from './nutrients';

/** Ein Präparat, das täglich genommen wird. Es zählt ab `from` jeden Tag mit. */
export interface Supplement {
  id: string;
  key: ValueKey;
  /** Menge pro Tag, in der Einheit des Nährstoffs. */
  amount: number;
  from: string;
  /** Letzter Tag, wenn es abgesetzt wurde. */
  to?: string;
}

export const SUPPLEMENT_KEYS = [
  'D',
  'B12',
  'Mg',
  'Fe',
  'Zn',
  'Se',
  'I',
  'omega3',
  'B9',
  'C',
  'Ca',
  'B6',
  'E',
] as const satisfies readonly ValueKey[];

export type SupplementKey = (typeof SUPPLEMENT_KEYS)[number];

/**
 * Obergrenzen für Erwachsene pro Tag nach EFSA (Übersicht Version 11, August 2025).
 * Bei Magnesium und Folsäure gelten sie nur für Präparate, sonst für die ganze Zufuhr.
 * Eisen: sichere Zufuhr statt Obergrenze.
 */
export const UPPER_LIMITS: Partial<Record<ValueKey, number>> = {
  D: 100,
  Mg: 250,
  Fe: 40,
  Zn: 25,
  Se: 255,
  I: 600,
  B9: 1000,
  Ca: 2500,
  B6: 12,
  E: 300,
};

const COUNTS_ALONE: readonly ValueKey[] = ['Mg', 'B9'];

export const isActiveOn = ({ from, to }: Supplement, day: string) =>
  from <= day && (to === undefined || day <= to);

export function supplementTotals(supplements: readonly Supplement[], day: string): NutrientTotals {
  const totals = emptyTotals();
  for (const supplement of supplements) {
    if (isActiveOn(supplement, day)) totals[supplement.key] += supplement.amount;
  }
  return totals;
}

/** Liegt die Menge zusammen mit dem Essen über der Obergrenze? */
export function exceedsLimit(key: ValueKey, amount: number, fromFood = 0): boolean {
  const limit = UPPER_LIMITS[key];
  if (limit === undefined) return false;
  return amount + (COUNTS_ALONE.includes(key) ? 0 : fromFood) > limit;
}
