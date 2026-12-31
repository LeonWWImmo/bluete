import { BAKES } from '../data/bakes';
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
export const kitchenAmount = ({ foodId, grams }: Pick<MealItem, 'foodId' | 'grams'>) =>
  foodId === EGG ? `${Math.round(grams / EGG_GRAMS)} Stück` : `${grams} g`;

const SALT = 762;
/** Bei Mehl, Quark und Linsen zählt die Sorte, sonst reicht das erste Wort. */
const shopName = (name: string) =>
  /mehl|quark|linse/i.test(name) ? splitName(name).name : name.split(',')[0];
/** Zimt, Pfeffer und Wasser sind im Haus, Backpulver und Zitronen oft nicht. */
const EXTRA_TO_BUY = /Backpulver|Zitrone|Vanillezucker/;

export function shoppingOf(bake: Bake): Pick<ShoppingItem, 'label' | 'note'>[] {
  const weighed = ingredientsOf(bake).filter(({ foodId }) => foodId !== SALT);
  const extras = bake.extras.flatMap((text) => EXTRA_TO_BUY.exec(text)?.[0] ?? []);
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
