import { COMPLETE_DAY_SHARE, groupByDay } from './garden';
import { addTotals, shareOf, sumMeals, type Meal } from './meals';
import { LIMIT_KEYS, mapValues, type NutrientTotals, type ValueKey } from './nutrients';
import { supplementTotals, type Supplement } from './supplements';

const MAX_DAYS = 7;
/** Bei weniger bekannten Werten wäre "zu wenig" geraten. */
const MIN_COVERAGE = 0.7;
const GOOD_SHARE = 0.9;
const LOW_SHARE = 0.7;
const HIGH_SHARE = 1.25;

/** Durchschnitt der letzten Tage, an denen genug eingetragen ist. */
export interface Average {
  days: number;
  totals: NutrientTotals;
  /** Anteil der Kalorien aus Lebensmitteln, bei denen der Wert bekannt ist. */
  coverage: NutrientTotals;
}

function coverageOf(meals: readonly Meal[]): NutrientTotals {
  const energy = mapValues(() => 0);
  let total = 0;
  for (const { per100, grams } of meals.flatMap((meal) => meal.items)) {
    const kcal = ((per100.kcal ?? 0) * grams) / 100;
    total += kcal;
    mapValues((key) => (energy[key] += per100[key] === null ? 0 : kcal));
  }
  return mapValues((key) => (total > 0 ? energy[key] / total : 0));
}

/** Ein einzelner Tag, so weit er eingetragen ist. `null` ohne Mahlzeit. */
export function totalsOfDay(
  meals: readonly Meal[],
  supplements: readonly Supplement[],
  day: string,
): Average | null {
  const eaten = meals.filter((meal) => meal.day === day && meal.items.length > 0);
  if (eaten.length === 0) return null;
  return {
    days: 1,
    totals: addTotals(sumMeals(eaten), supplementTotals(supplements, day)),
    coverage: coverageOf(eaten),
  };
}

/** Der laufende Tag ist noch offen und zählt deshalb nicht. */
export function averageOf(
  meals: readonly Meal[],
  supplements: readonly Supplement[],
  targets: NutrientTotals,
  today: string,
): Average | null {
  const days = [...groupByDay(meals)]
    .filter(([day]) => day < today)
    .map(([day, dayMeals]) => ({ day, dayMeals, eaten: sumMeals(dayMeals) }))
    .filter(({ eaten }) => shareOf(eaten, targets, 'kcal') >= COMPLETE_DAY_SHARE)
    .sort((a, b) => b.day.localeCompare(a.day))
    .slice(0, MAX_DAYS);
  if (days.length === 0) return null;
  const sum = days
    .map(({ day, eaten }) => addTotals(eaten, supplementTotals(supplements, day)))
    .reduce(addTotals);
  return {
    days: days.length,
    totals: mapValues((key) => sum[key] / days.length),
    coverage: coverageOf(days.flatMap(({ dayMeals }) => dayMeals)),
  };
}

export type CheckState = 'gut' | 'knapp' | 'schlecht' | 'unklar' | 'info';

export interface Check {
  key: ValueKey;
  isLimit: boolean;
  amount: number;
  target: number;
  share: number;
  state: CheckState;
}

/** `neutral`: Nährstoffe, bei denen mehr nicht besser ist, siehe conditions.ts. */
export function checkValue(
  key: ValueKey,
  average: Average,
  targets: NutrientTotals,
  neutral: readonly ValueKey[] = [],
): Check {
  const share = shareOf(average.totals, targets, key);
  const isLimit = LIMIT_KEYS.includes(key);
  const isCovered = average.coverage[key] >= MIN_COVERAGE;
  const state = (): CheckState => {
    if (targets[key] <= 0 || neutral.includes(key)) return 'info';
    if (isLimit) {
      if (share > HIGH_SHARE) return 'schlecht';
      if (share > 1) return 'knapp';
      return isCovered ? 'gut' : 'unklar';
    }
    if (share >= GOOD_SHARE) return 'gut';
    if (!isCovered) return 'unklar';
    return share >= LOW_SHARE ? 'knapp' : 'schlecht';
  };
  return {
    key,
    isLimit,
    amount: average.totals[key],
    target: targets[key],
    share,
    state: state(),
  };
}

/** Wie voll das Blatt ist: Bei Obergrenzen schrumpft es, sobald sie überschritten sind. */
export const fulfilment = ({ isLimit, share }: Check) =>
  isLimit ? (share <= 1 ? 1 : 1 / share ** 2) : Math.min(1, share);

/** Wie gut das Essen ein Thema versorgt, 0 bis 1. `null`, wenn zu viele Werte fehlen. */
export function supplyOf(checks: readonly Check[]): number | null {
  const known = checks.filter(({ state }) => state !== 'unklar' && state !== 'info');
  if (known.length === 0) return null;
  return known.reduce((sum, check) => sum + fulfilment(check), 0) / known.length;
}
