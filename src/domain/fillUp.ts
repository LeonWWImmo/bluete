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
  /** Was sonst noch hilft, das Wirksamste zuerst. `after`: Versorgung mit nur diesem dazu. */
  others: (FoodOffer & { after: number })[];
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
const MAX_OTHERS = 10;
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

  type Candidate = (typeof candidates)[number];
  /** Was ein Lebensmittel zu dem beiträgt, was schon gegessen oder gewählt ist. */
  const evaluate = (candidate: Candidate, current: NutrientTotals, supply: number) => {
    const next = addTotals(current, candidate.totals);
    const gain = supplyWith(next) - supply;
    const cost = OVERSHOOT_COST * (overshoot(next) - overshoot(current));
    return { ...candidate, next, gain, score: gain - cost };
  };
  const toOffer = (
    { group, item, totals: own }: Candidate,
    current: NutrientTotals,
    next: NutrientTotals,
  ): FoodOffer => ({
    group,
    item,
    delivers: keys
      .map((key) => ({
        key,
        share: shareOf(own, targets, key),
        // Nur was noch offen war, ist ein Grund für diesen Vorschlag.
        filled:
          Math.min(1, shareOf(next, targets, key)) - Math.min(1, shareOf(current, targets, key)),
      }))
      .filter(({ filled }) => filled >= MIN_FILLED)
      .sort((a, b) => b.filled - a.filled)
      .map(({ key, share }) => ({ key, share })),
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
      .map((candidate) => evaluate(candidate, totals, supply))
      .sort((a, b) => b.score - a.score);
    if (!best || best.gain < MIN_GAIN) break;
    offers.push(toOffer(best, totals, best.next));
    totals = best.next;
    supply = supplyWith(totals);
  }
  const others = candidates
    .filter(({ group }) => offers.every((offer) => offer.group !== group))
    .map((candidate) => evaluate(candidate, start.totals, before))
    .filter(({ gain }) => gain >= MIN_GAIN)
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_OTHERS)
    .map((candidate) => ({
      ...toOffer(candidate, start.totals, candidate.next),
      after: before + candidate.gain,
    }))
    .filter(({ delivers }) => delivers.length > 0);
  return {
    offers,
    others,
    before,
    after: supply,
    open: keys.filter((key) => shareOf(totals, targets, key) < OPEN_BELOW),
  };
}
