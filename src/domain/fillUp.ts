import { isSuitable, type Avoided } from './avoid';
import {
  FOOD_GROUPS,
  fitsDiet,
  groupItem,
  type Diet,
  type FoodGroup,
  type FoodOffer,
} from './foodGroups';
import { checkValue, supplyOf, type Average } from './health';
import { addTotals, emptyTotals, shareOf, sumItems } from './meals';
import { LIMIT_KEYS, mapValues, type NutrientTotals, type ValueKey } from './nutrients';

export interface FillUp {
  offers: FoodOffer[];
  /** Versorgung vorher und mit allen Vorschlägen zusammen, 0 bis 1. */
  before: number;
  after: number;
  /** Was auch dann noch deutlich fehlt. */
  open: ValueKey[];
}

interface Options {
  diet?: Diet;
  avoided?: Avoided;
  neutral?: readonly ValueKey[];
  limit?: number;
}

const FULL = 0.98;
const OPEN_BELOW = 0.9;
/** Weniger bringt eine Portion spürbar nichts. */
const MIN_GAIN = 0.015;
const MIN_FILLED = 0.05;
/** Kalorien über dem Tagesziel zählen gegen einen Vorschlag. */
const OVERSHOOT_COST = 0.6;
const MAX_MEAT = 1;
const isMeatOrFish = ({ group }: { group: FoodGroup }) =>
  group.origin === 'fleisch' || group.origin === 'fisch';

const EMPTY_DAY: Average = {
  days: 0,
  totals: emptyTotals(),
  coverage: mapValues(() => 1),
};

/**
 * Welche Lebensmittel zusammen die Lücken füllen. Jedes nächste schliesst, was nach den vorherigen
 * noch offen ist. `themes` sind die Nährstoffe je Blatt der Blüte, jedes Blatt zählt gleich viel.
 */
export function fillUp(
  themes: readonly (readonly ValueKey[])[],
  eaten: Average | null,
  targets: NutrientTotals,
  { diet, avoided = {}, neutral = [], limit = 3 }: Options = {},
): FillUp {
  const start = eaten ?? EMPTY_DAY;
  const supplyWith = (totals: NutrientTotals) => {
    const supplies = themes.flatMap((keys) => {
      const day = { ...start, totals };
      return supplyOf(keys.map((key) => checkValue(key, day, targets, neutral))) ?? [];
    });
    return supplies.length > 0
      ? supplies.reduce((sum, value) => sum + value, 0) / supplies.length
      : 0;
  };
  const keys = [...new Set(themes.flat())].filter(
    (key) => !LIMIT_KEYS.includes(key) && !neutral.includes(key) && targets[key] > 0,
  );
  const overshoot = (totals: NutrientTotals) => Math.max(0, shareOf(totals, targets, 'kcal') - 1);

  const candidates = FOOD_GROUPS.filter(({ origin }) => fitsDiet(origin, diet)).flatMap((group) => {
    const item = groupItem(group);
    return item && isSuitable([group.label, item.name], avoided)
      ? [{ group, item, totals: sumItems([item]) }]
      : [];
  });

  const before = supplyWith(start.totals);
  const offers: FoodOffer[] = [];
  let totals = start.totals;
  let supply = before;
  while (offers.length < limit && supply < FULL) {
    const hasEnoughMeat = offers.filter(isMeatOrFish).length >= MAX_MEAT;
    const [best] = candidates
      .filter(({ group }) => offers.every((offer) => offer.group !== group))
      .filter((candidate) => !hasEnoughMeat || !isMeatOrFish(candidate))
      .map((candidate) => {
        const next = addTotals(totals, candidate.totals);
        const gain = supplyWith(next) - supply;
        const cost = OVERSHOOT_COST * (overshoot(next) - overshoot(totals));
        return { ...candidate, next, gain, score: gain - cost };
      })
      .sort((a, b) => b.score - a.score);
    if (!best || best.gain < MIN_GAIN) break;
    const current = totals;
    const delivers = keys
      .map((key) => ({
        key,
        share: shareOf(best.totals, targets, key),
        // Nur was noch offen war, ist ein Grund für diesen Vorschlag.
        filled:
          Math.min(1, shareOf(best.next, targets, key)) -
          Math.min(1, shareOf(current, targets, key)),
      }))
      .filter(({ filled }) => filled >= MIN_FILLED)
      .sort((a, b) => b.filled - a.filled)
      .map(({ key, share }) => ({ key, share }));
    offers.push({ group: best.group, item: best.item, delivers });
    totals = best.next;
    supply = supplyWith(totals);
  }
  return {
    offers,
    before,
    after: supply,
    open: keys.filter((key) => shareOf(totals, targets, key) < OPEN_BELOW),
  };
}
