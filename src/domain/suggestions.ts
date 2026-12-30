import { isSuitable, type Avoided } from './avoid';
import { fitsDiet, originOf, type Diet } from './foodGroups';
import { itemsFromIds } from './foods';
import { IDEAS, type Slot } from './ideas';
import { shareOf, sumItems, type Meal, type MealItem } from './meals';
import { NUTRIENTS, type NutrientTotals, type ValueKey } from './nutrients';

export interface Occasion {
  slot: Slot;
  label: string;
  /** Gilt erst für morgen: zum Aussuchen und Einkaufen, noch nicht zum Eintragen. */
  tomorrow?: boolean;
}

const OCCASIONS: readonly (readonly [untilHour: number, Occasion])[] = [
  [10, { slot: 'fruehstueck', label: 'Zum Frühstück' }],
  [11.5, { slot: 'snack', label: 'Zum Znüni' }],
  [14, { slot: 'zmittag', label: 'Zum Zmittag' }],
  [17, { slot: 'snack', label: 'Zum Zvieri' }],
  [21, { slot: 'znacht', label: 'Zum Znacht' }],
];
const LATE: Occasion = { slot: 'snack', label: 'Als Abendsnack' };
const TOMORROW: readonly Occasion[] = [
  { slot: 'fruehstueck', label: 'Morgen zum Frühstück', tomorrow: true },
  { slot: 'zmittag', label: 'Morgen zum Zmittag', tomorrow: true },
];
const NIGHT_ENDS = 4;

/** So viel gehört erfahrungsgemäss zu einer richtigen Mahlzeit. */
const MEAL_KCAL = 250;
const RECENT_HOURS = 2.5;
/** Weniger offen heisst: Für heute reicht es. */
const ENOUGH_LEFT_KCAL = 120;

/**
 * Was als Nächstes ansteht, das Nächste zuerst: tagsüber zwei Gelegenheiten, am Abend auch schon
 * morgen früh. Wer gerade gegessen hat, bekommt gleich die nächste.
 */
export function nextOccasions(
  now: Date,
  mealsToday: readonly Meal[],
  openKcal: number,
): readonly Occasion[] {
  const hour = now.getHours() + now.getMinutes() / 60;
  if (openKcal < ENOUGH_LEFT_KCAL) return TOMORROW;
  const [breakfast] = TOMORROW;
  const evening = [LATE, breakfast];
  const index = OCCASIONS.findIndex(([until]) => hour < until);
  // Nach Mitternacht ist das nächste Frühstück schon heute.
  if (hour < NIGHT_ENDS) return [LATE, OCCASIONS[0][1]];
  if (index === -1) return evening;
  const recentKcal = sumItems(
    mealsToday
      .filter(({ eatenAt }) => Math.abs(now.getTime() - eatenAt) < RECENT_HOURS * 3_600_000)
      .flatMap(({ items }) => items),
  ).kcal;
  const hasJustEaten = OCCASIONS[index][1].slot !== 'snack' && recentKcal >= MEAL_KCAL;
  const rest = OCCASIONS.slice(index + (hasJustEaten ? 1 : 0)).map(([, occasion]) => occasion);
  return rest.length > 1 ? rest.slice(0, 2) : [...rest, ...evening];
}

/** Anteil der noch offenen Kalorien, den eine Mahlzeit füllen soll. */
const SHARE_OF_OPEN: Record<Slot, number> = {
  fruehstueck: 0.25,
  zmittag: 0.42,
  znacht: 0.75,
  snack: 0.15,
};
const KCAL_RANGE: Record<Slot, readonly [min: number, max: number]> = {
  fruehstueck: [250, 700],
  zmittag: [400, 950],
  znacht: [300, 950],
  snack: [60, 350],
};

export interface Suggestion {
  id: string;
  title: string;
  items: MealItem[];
  kcal: number;
  /** Was sie bringt, das Wichtigste zuerst. */
  delivers: { key: ValueKey; share: number; missedYesterday: boolean }[];
  isOwn: boolean;
}

export interface SuggestionInput {
  occasion: Occasion;
  targets: NutrientTotals;
  eatenToday: NutrientTotals;
  /** Fehlt, wenn gestern nicht vollständig eingetragen wurde. */
  eatenYesterday?: NutrientTotals;
  /** Nährstoffe, die gerade mehr zählen: aus dem Zyklus oder dem Thema im Fokus. */
  focus?: readonly ValueKey[];
  /** Zählen durchgehend etwas mehr, aus den Besonderheiten im Profil. */
  emphasis?: readonly ValueKey[];
  /** Werden nie gezielt empfohlen. */
  neutral?: readonly ValueKey[];
  avoided?: Avoided;
  diet?: Diet;
  hidden?: readonly string[];
  /** Mahlzeiten der letzten Wochen, die neueste zuerst. */
  history?: readonly Meal[];
  today: string;
}

const YESTERDAY_WEIGHT = 0.9;
/** Der erste Nährstoff im Fokus ist der wichtigste. */
const FIRST_FOCUS_WEIGHT = 1.6;
const FOCUS_WEIGHT = 0.4;
const SHORT_SHARE = 0.7;
/** Ein einzelner Nährstoff soll nicht alles bestimmen. */
const MAX_COUNTED_SHARE = 0.5;
const KCAL_WEIGHT = 0.9;
const LIMIT_WEIGHT = 0.25;
const OWN_BONUS = 0.1;
const REPEAT_PENALTY = 0.7;
const REPEAT_DAYS = 2;
const MIN_DELIVERED = 0.1;
/** Vitamin D kommt vor allem von der Sonne, sonst gäbe es jeden Tag Fisch. */
const RATED_KEYS: readonly ValueKey[] = [
  ...NUTRIENTS.map(({ key }) => key).filter((key) => key !== 'D'),
  'protein',
  'fiber',
];
const SLOT_HOURS: Record<Slot, readonly [from: number, to: number]> = {
  fruehstueck: [4, 10.5],
  zmittag: [11, 14.5],
  znacht: [17, 23],
  snack: [0, 0],
};

interface Candidate {
  id: string;
  title: string;
  items: MealItem[];
  isOwn: boolean;
}

/** Eigene Mahlzeiten, die zu dieser Tageszeit passen. Snacks sind im Verlauf nicht erkennbar. */
function ownMeals(history: readonly Meal[], slot: Slot, diet: Diet | undefined): Candidate[] {
  const [from, to] = SLOT_HOURS[slot];
  const byTitle = new Map<string, Candidate>();
  for (const { title, items, eatenAt } of history) {
    const date = new Date(eatenAt);
    const hour = date.getHours() + date.getMinutes() / 60;
    if (items.length === 0 || hour < from || hour >= to || byTitle.has(title)) continue;
    if (!fitsDiet(originOf(items), diet)) continue;
    byTitle.set(title, { id: `eigen:${title}`, title, items, isOwn: true });
  }
  return [...byTitle.values()];
}

/** Titel und Hauptzutat der letzten Tage, damit nicht dauernd dasselbe kommt. */
function recentlyEaten(history: readonly Meal[], today: string) {
  const days = [...new Set(history.map(({ day }) => day))]
    .filter((day) => day <= today)
    .sort()
    .slice(-REPEAT_DAYS);
  const meals = history.filter(({ day }) => days.includes(day));
  return {
    titles: new Set(meals.map(({ title }) => title)),
    foods: new Set(meals.flatMap(({ items }) => items.map(({ foodId }) => foodId))),
  };
}

/** Vorschläge für die nächste Gelegenheit, der passendste zuerst. */
export function suggest(input: SuggestionInput, limit = 12): Suggestion[] {
  const { occasion, targets, eatenToday, eatenYesterday, history = [] } = input;
  const { emphasis = [], neutral = [], avoided = {} } = input;
  const isRated = (key: ValueKey) => !neutral.includes(key);
  const focus = (input.focus ?? []).filter(isRated);
  const { slot, tomorrow } = occasion;
  const hidden = new Set(input.hidden);
  const recent = recentlyEaten(history, input.today);
  // Für morgen beginnt der Tag bei null, und heute ist dann gestern.
  const before = tomorrow ? eatenToday : eatenYesterday;
  const openShare = (key: ValueKey) =>
    tomorrow ? 1 : Math.max(0, 1 - shareOf(eatenToday, targets, key));
  const missed = (key: ValueKey) => (before ? Math.max(0, 1 - shareOf(before, targets, key)) : 0);
  const weights = new Map(
    [...new Set([...RATED_KEYS, ...focus, ...emphasis])]
      .filter(isRated)
      .map((key) => [
        key,
        openShare(key) +
          YESTERDAY_WEIGHT * missed(key) +
          (key === focus[0] ? FIRST_FOCUS_WEIGHT : focus.includes(key) ? FOCUS_WEIGHT : 0) +
          (emphasis.includes(key) ? FOCUS_WEIGHT : 0),
      ]),
  );

  const openKcal = tomorrow ? targets.kcal : Math.max(0, targets.kcal - eatenToday.kcal);
  const [min, max] = KCAL_RANGE[slot];
  const wantedKcal = Math.min(max, Math.max(min, openKcal * SHARE_OF_OPEN[slot]));

  const candidates: Candidate[] = [
    ...IDEAS.filter(
      ({ slots, origin }) => slots.includes(slot) && fitsDiet(origin, input.diet),
    ).map(({ id, title, items }) => ({
      id,
      title,
      isOwn: false,
      items: itemsFromIds(items.map(([foodId, grams]) => ({ foodId, grams }))),
    })),
    ...ownMeals(history, slot, input.diet),
  ];

  return candidates
    .filter(({ id }) => !hidden.has(id))
    .filter(({ title, items }) => isSuitable([title, ...items.map(({ name }) => name)], avoided))
    .map((candidate) => {
      const totals = sumItems(candidate.items);
      const gains = [...weights].map(([key, weight]) => {
        const share = shareOf(totals, targets, key);
        return { key, share, gain: weight * Math.min(share, MAX_COUNTED_SHARE) };
      });
      const kcalMiss = Math.abs(totals.kcal - wantedKcal) / wantedKcal;
      const limits = shareOf(totals, targets, 'salt') + shareOf(totals, targets, 'satFat');
      const [main] = candidate.items;
      const isRepeat = recent.titles.has(candidate.title) || recent.foods.has(main?.foodId);
      const score =
        gains.reduce((sum, { gain }) => sum + gain, 0) -
        KCAL_WEIGHT * kcalMiss -
        LIMIT_WEIGHT * limits +
        (candidate.isOwn ? OWN_BONUS : 0) -
        (isRepeat ? REPEAT_PENALTY : 0);
      const delivers = gains
        .filter(({ share }) => share >= MIN_DELIVERED)
        .sort((a, b) => b.gain - a.gain)
        .slice(0, 3)
        .map(({ key, share }) => ({ key, share, missedYesterday: missed(key) > 1 - SHORT_SHARE }));
      return { ...candidate, kcal: totals.kcal, delivers, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ id, title, items, kcal, delivers, isOwn }) => ({
      id,
      title,
      items,
      kcal,
      delivers,
      isOwn,
    }));
}
