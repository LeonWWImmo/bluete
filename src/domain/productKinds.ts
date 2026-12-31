import { findFood } from './foods';
import type { NutrientValues } from './nutrients';

export interface ProductKind {
  id: string;
  /** So heisst die Auswahl beim Erfassen von Hand. */
  label: string;
  /** Lebensmittel der Schweizer Datenbank mit typischen Werten. */
  foodId: number;
  drink?: boolean;
  tags: RegExp;
}

/**
 * Sorten, deren Nährwerte sich von Marke zu Marke kaum unterscheiden. Damit bekommt auch ein
 * Produkt Werte, bei dem niemand die Tabelle abgeschrieben hat. Die erste passende Sorte gilt,
 * darum steht Genaues vor Allgemeinem.
 */
export const PRODUCT_KINDS: readonly ProductKind[] = [
  // Getränke
  { id: 'wasser', label: 'Wasser', foodId: 47, drink: true, tags: /^en:(?:.*-)?waters$/ },
  {
    id: 'energy-zero',
    label: 'Energy Drink ohne Zucker',
    foodId: 13436,
    drink: true,
    tags: /^en:(?:sugar-free-energy-drinks|energy-drinks-without-sugar.*)$/,
  },
  {
    id: 'energy',
    label: 'Energy Drink',
    foodId: 13465,
    drink: true,
    tags: /^en:energy-drinks.*$/,
  },
  {
    id: 'zero',
    label: 'Cola oder Süssgetränk ohne Zucker',
    foodId: 499,
    drink: true,
    tags: /^en:(?:diet-.*|artificially-sweetened-beverages)$/,
  },
  { id: 'cola', label: 'Cola', foodId: 498, drink: true, tags: /^en:.*colas?(?:-.*)?$/ },
  {
    id: 'eistee',
    label: 'Eistee',
    foodId: 804,
    drink: true,
    tags: /^en:(?:iced-teas|sweetened-teas|tea-based-beverages|.*-iced-teas?|mate-.*)$/,
  },
  {
    id: 'schorle',
    label: 'Schorle',
    foodId: 1131,
    drink: true,
    tags: /^(?:en:(?:apple-)?spritzers?|de:.*schorlen?)$/,
  },
  {
    id: 'saft',
    label: 'Fruchtsaft',
    foodId: 568,
    drink: true,
    tags: /^en:(?:.*fruit-juices|.*-juices|squeezed-juices|smoothies|multifruit-.*)$/,
  },
  { id: 'nektar', label: 'Nektar', foodId: 572, drink: true, tags: /^en:.*nectars$/ },
  {
    id: 'haferdrink',
    label: 'Haferdrink',
    foodId: 14114,
    drink: true,
    tags: /^en:oat-(?:milks|based-drinks)$/,
  },
  {
    id: 'mandeldrink',
    label: 'Mandeldrink',
    foodId: 14113,
    drink: true,
    tags: /^en:almond-(?:milks|based-drinks)$/,
  },
  {
    id: 'sojadrink',
    label: 'Sojadrink',
    foodId: 72,
    drink: true,
    tags: /^en:soy-(?:milks|based-drinks)$/,
  },
  {
    id: 'reisdrink',
    label: 'Reisdrink',
    foodId: 13450,
    drink: true,
    tags: /^en:rice-(?:milks|based-drinks)$/,
  },
  {
    id: 'bier-ohne',
    label: 'Bier alkoholfrei',
    foodId: 13420,
    drink: true,
    tags: /^en:(?:non-alcoholic|alcohol-free)-beers$/,
  },
  { id: 'bier', label: 'Bier', foodId: 816, drink: true, tags: /^en:.*(?:beers|lagers)$/ },
  { id: 'schaumwein', label: 'Schaumwein', foodId: 551, drink: true, tags: /^en:sparkling-wines$/ },
  { id: 'weisswein', label: 'Weisswein', foodId: 511, drink: true, tags: /^en:white-wines$/ },
  { id: 'rotwein', label: 'Rotwein', foodId: 509, drink: true, tags: /^en:(?:red-wines|wines.*)$/ },
  {
    id: 'spirituose',
    label: 'Spirituose',
    foodId: 646,
    drink: true,
    tags: /^en:(?:hard-liquors|vodkas?|gins?|rums?|whisk(?:y|e?ys)|eaux-de-vie)$/,
  },
  {
    id: 'milchkaffee',
    label: 'Kaffee mit Milch',
    foodId: 1121,
    drink: true,
    tags: /^en:(?:coffee-drinks|coffee-milks|cappuccino.*|latte.*|iced-coffees)$/,
  },
  {
    id: 'kakao',
    label: 'Schokodrink',
    foodId: 14220,
    drink: true,
    tags: /^en:(?:chocolate-milks|cocoa-drinks|flavou?red-milks)$/,
  },
  {
    id: 'limonade',
    label: 'Limonade',
    foodId: 595,
    drink: true,
    tags: /^en:(?:sodas|lemonades?|soft-drinks|carbonated-(?:soft-)?drinks|fruit-sodas|sweetened-beverages|sugared-beverages)$/,
  },
  // Essen
  {
    id: 'dunkle-schokolade',
    label: 'Dunkle Schokolade',
    foodId: 196,
    tags: /^en:dark-chocolates.*$/,
  },
  {
    id: 'schokolade',
    label: 'Milchschokolade',
    foodId: 195,
    tags: /^en:(?:milk-chocolates.*|chocolates)$/,
  },
  { id: 'naturjoghurt', label: 'Joghurt nature', foodId: 52, tags: /^en:plain-yogurts$/ },
  {
    id: 'joghurt',
    label: 'Joghurt gezuckert',
    foodId: 1192,
    tags: /^en:(?:fruit-yogurts|yogurts)$/,
  },
  { id: 'mozzarella', label: 'Mozzarella', foodId: 82, tags: /^en:mozzarella$/ },
  { id: 'huettenkaese', label: 'Hüttenkäse', foodId: 505, tags: /^en:cottage-cheeses$/ },

  { id: 'honig', label: 'Honig', foodId: 472, tags: /^en:honeys$/ },
  {
    id: 'haferflocken',
    label: 'Haferflocken',
    foodId: 198,
    tags: /^en:(?:oat-flakes|rolled-oats)$/,
  },
  { id: 'erdnuesse', label: 'Erdnüsse', foodId: 14092, tags: /^en:peanuts$/ },
  { id: 'olivenoel', label: 'Olivenöl', foodId: 591, tags: /^en:olive-oils$/ },
  { id: 'eier', label: 'Eier', foodId: 290, tags: /^en:(?:chicken-)?eggs$/ },
];

/** Diese Getränke stehen beim Erfassen von Hand zur Auswahl, das Häufigste zuerst. */
const OFFERED = [
  'limonade',
  'zero',
  'energy',
  'energy-zero',
  'eistee',
  'saft',
  'schorle',
  'wasser',
  'milchkaffee',
  'kakao',
  'bier',
  'bier-ohne',
];
export const DRINK_KINDS = OFFERED.flatMap(
  (id) => PRODUCT_KINDS.find((kind) => kind.id === id) ?? [],
);

/** Pulver und Kapseln haben andere Werte als das fertige Getränk. */
const isPowder = (tags: readonly string[]) =>
  tags.some((tag) =>
    /powder|instant|capsules|pods|syrup|concentrate|^en:(?!beverages-and-).*preparations|ground-|beans|-bags|chocolate-spreads|cakes|biscuits|ice-creams|desserts|yogurt-drinks|candies|bars|confectioneries/.test(
      tag,
    ),
  );

export const kindOf = (tags: readonly string[]): ProductKind | undefined =>
  isPowder(tags)
    ? undefined
    : PRODUCT_KINDS.find((kind) => tags.some((tag) => kind.tags.test(tag)));

export const typicalValues = ({ foodId }: ProductKind): NutrientValues | undefined =>
  findFood(foodId)?.per100;
