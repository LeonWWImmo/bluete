import { BAKES } from '../data/bakes';
import { formatAmount } from './amounts';
import { isSuitable, type Avoided } from './avoid';
import { itemsFromIds, splitName } from './foods';
import { fitsDiet, type Diet, type FoodOrigin } from './foodGroups';
import { shareOf, sumItems, type MealItem } from './meals';
import { NUTRIENTS, type NutrientTotals, type ValueKey } from './nutrients';
import type { ShoppingItem } from './shopping';

export type BakeKind = 'suess' | 'salzig';

export interface Bake {
  id: string;
  title: string;
  kind: BakeKind;
  origin: FoodOrigin;
  pieces: number;
  /** Wie ein Stück heisst, Einzahl. */
  piece: 'Stück' | 'Scheibe' | 'Riegel' | 'Portion';
  /** Mit Aufgehen und Backen. */
  minutes: number;
  items: readonly (readonly [foodId: number, grams: number])[];
  /** Ohne nennenswerte Nährwerte. */
  extras: readonly string[];
  steps: readonly string[];
  /** Suchwörter für Pinterest. */
  search: string;
}

/**
 * Was Hitze übrig lässt. Grobe, vorsichtige Annahmen, weil es je nach Teig und Zeit schwankt.
 * Mineralstoffe bleiben.
 */
const LEFT_AFTER_BAKING: Partial<Record<ValueKey, number>> = {
  C: 0.4,
  B9: 0.7,
  B1: 0.8,
  B6: 0.9,
  B5: 0.9,
};

export const bakedItems = (bake: Bake, pieces: number): MealItem[] =>
  itemsFromIds(bake.items.map(([foodId, grams]) => ({ foodId, grams }))).map((item) => ({
    ...item,
    grams: Math.max(1, Math.round((item.grams * pieces) / bake.pieces)),
    per100: Object.fromEntries(
      Object.entries(item.per100).map(([key, value]) => [
        key,
        value === null ? null : value * (LEFT_AFTER_BAKING[key as ValueKey] ?? 1),
      ]),
    ) as MealItem['per100'],
  }));

/** Zutaten fürs ganze Blech, so wie sie auf der Liste stehen. */
export const ingredientsOf = (bake: Bake) =>
  itemsFromIds(bake.items.map(([foodId, grams]) => ({ foodId, grams })));

const EGG = 290;
const EGG_GRAMS = 55;

/** Menge, wie sie in der Küche steht: Eier zählt man, der Rest kommt auf die Waage. */
export const kitchenAmount = (item: Pick<MealItem, 'foodId' | 'name' | 'grams'>) =>
  item.foodId === EGG ? `${Math.round(item.grams / EGG_GRAMS)} Stück` : formatAmount(item);

const SALT = 762;
/** Bei Mehl, Quark und Linsen zählt die Sorte, sonst reicht das erste Wort. */
export const shopName = (name: string) =>
  /mehl|quark|linse/i.test(name) ? splitName(name).name : name.split(',')[0];
/** Zimt, Pfeffer und Wasser sind im Haus, Backpulver und Zitronen oft nicht. */
const EXTRA_TO_BUY = /Backpulver|Zitrone|Vanillezucker|Natron|Rosmarin|Lebkuchengewürz/;

/** Was auf die Einkaufsliste kommt. Mit `missing` nur diese Zutaten: Nummern oder Zusatztexte. */
export function shoppingOf(
  bake: Bake,
  missing?: ReadonlySet<string>,
): Pick<ShoppingItem, 'label' | 'note'>[] {
  const isMissing = (key: string) => !missing || missing.has(key);
  const weighed = ingredientsOf(bake).filter(
    ({ foodId }) => foodId !== SALT && isMissing(String(foodId)),
  );
  const extras = bake.extras
    .filter(isMissing)
    .flatMap((text) => EXTRA_TO_BUY.exec(text)?.[0] ?? []);
  return [
    ...weighed.map((item) => ({
      label: shopName(item.name),
      note: `${kitchenAmount(item)}, ${bake.title}`,
    })),
    ...extras.map((label) => ({ label, note: bake.title })),
  ];
}

export const pinterestUrl = ({ search }: Pick<Bake, 'search'>) =>
  `https://www.pinterest.com/search/pins/?q=${encodeURIComponent(search)}`;

export interface BakeOffer {
  bake: Bake;
  kcal: number;
  delivers: { key: ValueKey; share: number }[];
  /** Was davon gerade fehlt, das Wichtigste zuerst. */
  fills: ValueKey[];
}

interface Options {
  diet?: Diet;
  avoided?: Avoided;
  neutral?: readonly ValueKey[];
}

const RATED: readonly ValueKey[] = [...NUTRIENTS.map(({ key }) => key), 'protein', 'fiber'];
const WORTH_MENTIONING = 0.05;
const MAX_COUNTED = 0.4;
const LACK_WEIGHT = 5;
const FAT_COST = 0.4;
/** Ein Zehntel des Tages ist ein üblicher Snack und die Grösse, auf die verglichen wird. */
const COMPARE_KCAL_SHARE = 0.1;

/** Backideen, die passendste zuerst: Was gerade fehlt, zählt am meisten. */
export function suggestBakes(
  lacking: readonly ValueKey[],
  targets: NutrientTotals,
  { diet, avoided = {}, neutral = [] }: Options = {},
): BakeOffer[] {
  const rated = RATED.filter((key) => !neutral.includes(key));
  return BAKES.filter(({ origin }) => fitsDiet(origin, diet))
    .map((bake) => ({ bake, items: bakedItems(bake, 1) }))
    .filter(({ bake, items }) =>
      isSuitable([...items.map(({ name }) => name), ...bake.extras], avoided),
    )
    .map(({ bake, items }) => {
      const totals = sumItems(items);
      // Auf gleich viele Kalorien gerechnet, sonst gewinnt immer das grösste Stück.
      const scale = COMPARE_KCAL_SHARE / Math.max(0.01, shareOf(totals, targets, 'kcal'));
      const shares = rated.map((key) => ({ key, share: shareOf(totals, targets, key) }));
      const score =
        shares.reduce(
          (sum, { key, share }) =>
            sum + Math.min(MAX_COUNTED, share * scale) * (lacking.includes(key) ? LACK_WEIGHT : 1),
          0,
        ) -
        FAT_COST * shareOf(totals, targets, 'satFat') * scale;
      const delivers = shares
        .filter(({ share }) => share >= WORTH_MENTIONING)
        .sort(
          (a, b) =>
            Number(lacking.includes(b.key)) - Number(lacking.includes(a.key)) || b.share - a.share,
        );
      return {
        bake,
        kcal: totals.kcal,
        delivers,
        fills: delivers.map(({ key }) => key).filter((key) => lacking.includes(key)),
        score,
      };
    })
    .sort((a, b) => b.score - a.score)
    .map(({ bake, kcal, delivers, fills }) => ({ bake, kcal, delivers, fills }));
}

export const findBake = (id: string | undefined) => BAKES.find((bake) => bake.id === id);

/** Kommt fast überall vor und sagt nichts darüber, wie ein Rezept schmeckt. */
const COMMON_IDS = new Set([EGG, SALT, 763, 600, 591, 60, 59, 470, 471, 472]);
const isFlour = (foodId: number) => /mehl/i.test(ingredientName(foodId));
const ingredientName = (foodId: number) => itemsFromIds([{ foodId, grams: 1 }])[0]?.name ?? '';

/** Was einem Rezept den Geschmack gibt. */
const flavours = ({ items }: Bake) =>
  items.map(([foodId]) => foodId).filter((id) => !COMMON_IDS.has(id) && !isFlour(id));

/** Ähnliche Ideen zum Weiterstöbern: gleiche Geschmacksrichtung, gemeinsame Zutaten. */
export function similarBakes(bake: Bake, offers: readonly BakeOffer[], limit: number): BakeOffer[] {
  const own = new Set(flavours(bake));
  return offers
    .filter((offer) => offer.bake.id !== bake.id)
    .map((offer, index) => {
      const shared = flavours(offer.bake).filter((id) => own.has(id)).length;
      const score =
        shared * 3 +
        (offer.bake.kind === bake.kind ? 2 : 0) +
        (offer.bake.piece === bake.piece ? 1 : 0) -
        index / offers.length;
      return { offer, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ offer }) => offer);
}
