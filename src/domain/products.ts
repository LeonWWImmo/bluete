import { isLiquid } from './amounts';
import { findFood } from './foods';
import type { FoodId, MealItem } from './meals';
import { kindOf, typicalValues } from './productKinds';
import { fillHidden, similarFood } from './similarFoods';
import { mapValues, VALUE_KEYS, type NutrientValues, type ValueKey } from './nutrients';

/** Gescanntes oder selbst erfasstes Produkt, damit es beim nächsten Mal ohne Netz bekannt ist. */
export interface Product {
  code: string;
  foodId: FoodId;
  name: string;
  /** Eine Portion in Gramm oder Milliliter. */
  grams: number;
  per100: NutrientValues;
  /** Zählt beim Trinken mit und wird in ml gemessen. */
  drink?: boolean;
  /** Selbst erfasst. Eine Abfrage im Netz überschreibt es nicht. */
  own?: boolean;
  /** Die Datenbank kennt nur das Produkt. Die Werte stammen von einem gleichartigen. */
  estimated?: boolean;
  /** Vitamine und Mineralstoffe, die nicht auf der Packung stehen, stammen von diesem Lebensmittel. */
  similar?: number;
}

export const DEFAULT_GRAMS = 100;
export const DEFAULT_DRINK_ML = 330;
/** Mehr ist keine Portion, sondern die ganze Packung. */
const MAX_SERVING = 600;
/** Reines Fett hat 900 kcal. Alles darüber ist fast immer in kJ eingetragen. */
const MAX_KCAL = 900;
const KJ_PER_KCAL = 4.184;

/** Open Food Facts liefert Vitamine und Mineralstoffe in Gramm pro 100 g. */
const FIELDS: Record<ValueKey, [names: string[], factor: number]> = {
  kcal: [['energy-kcal'], 1],
  protein: [['proteins'], 1],
  carbs: [['carbohydrates'], 1],
  fat: [['fat'], 1],
  fiber: [['fiber'], 1],
  C: [['vitamin-c'], 1e3],
  D: [['vitamin-d'], 1e6],
  B12: [['vitamin-b12'], 1e6],
  B9: [['vitamin-b9', 'folates'], 1e6],
  A: [['vitamin-a'], 1e6],
  B6: [['vitamin-b6'], 1e3],
  Ca: [['calcium'], 1e3],
  Mg: [['magnesium'], 1e3],
  Fe: [['iron'], 1e3],
  Zn: [['zinc'], 1e3],
  K: [['potassium'], 1e3],
  I: [['iodine'], 1e6],
  E: [['vitamin-e'], 1e3],
  B1: [['vitamin-b1'], 1e3],
  B2: [['vitamin-b2'], 1e3],
  B3: [['vitamin-pp'], 1e3],
  B5: [['pantothenic-acid'], 1e3],
  Se: [['selenium'], 1e6],
  ala: [['alpha-linolenic-acid'], 1],
  // EPA und DHA stehen dort nur einzeln und fast nie vollständig.
  omega3: [[], 1],
  satFat: [['saturated-fat'], 1],
  sugar: [['sugars'], 1],
  salt: [['salt'], 1],
  // Angabe in Volumenprozent, ein Milliliter Alkohol wiegt 0,789 g.
  alcohol: [['alcohol'], 0.789],
};

export interface ApiProduct {
  product_name_de?: string;
  product_name?: string;
  product_name_fr?: string;
  product_name_it?: string;
  product_name_en?: string;
  generic_name_de?: string;
  generic_name?: string;
  /** Die Suche liefert eine Liste wie ["xx:rivella"]. */
  brands?: string | string[];
  serving_quantity?: number | string;
  categories_tags?: string[];
  nutriments?: Record<string, number | string | undefined>;
}

/** Name und Art sind bekannt, die Kalorien fehlen. */
export interface ProductDraft {
  code: string;
  name: string;
  drink: boolean;
  per100?: NutrientValues;
}

export type ParsedProduct =
  { state: 'found'; product: Product } | { state: 'incomplete'; draft: ProductDraft };

const NAMES = [
  'product_name_de',
  'product_name',
  'product_name_fr',
  'product_name_it',
  'product_name_en',
  'generic_name_de',
  'generic_name',
] as const;

const tidy = (text: string) =>
  text
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/\\'/g, "'")
    .replace(/\s+/g, ' ')
    .trim();

function nameOf(data: ApiProduct): string {
  const title = tidy(NAMES.map((key) => data[key]).find((name) => name?.trim()) ?? '');
  const [first = ''] = [data.brands ?? []].flat().join(',').split(',');
  const maker = tidy(first.replace(/^\w\w:/, ''));
  if (!title || !maker) return title || maker;
  return title.toLowerCase().includes(maker.toLowerCase()) ? title : `${title}, ${maker}`;
}

const hasTag = (tags: readonly string[], pattern: RegExp) => tags.some((tag) => pattern.test(tag));

const DRINK = /^en:(?:beverages|waters|sodas|juices.*|.*-beverages|.*-drinks|.*-milks|milks)$/;
/** Pulver, Kapseln und Sirup trinkt man nicht so, wie sie in der Packung sind. */
const NOT_READY =
  /^en:(?!beverages-and-)(?:.*-(?:powders?|preparations|capsules|pods|concentrates?|beans|bags)|ground-coffees|instant-.*|syrups|dehydrated-.*|.*-syrups)$/;
/** Diese Getränke haben praktisch keine Kalorien, auch wenn es niemand eingetragen hat. */
const CALORIE_FREE =
  /^en:(?:waters|spring-waters|.*mineral-waters|carbonated-waters|unsweetened-beverages|diet-.*|teas|.*-teas|herbal-teas|coffees|black-coffees)$/;
const NEVER_CALORIE_FREE =
  /^en:(?:flavou?red-waters|.*sweetened-(?:teas|beverages)|iced-teas|sugared.*|.*milk.*|.*latte.*|cappuccin.*|coconut-waters|.*alcoholic.*)$/;

export const isDrink = (tags: readonly string[]) => hasTag(tags, DRINK) && !hasTag(tags, NOT_READY);

const isCalorieFree = (tags: readonly string[]) =>
  isDrink(tags) &&
  hasTag(tags, CALORIE_FREE) &&
  !tags.some((tag) => NEVER_CALORIE_FREE.test(tag) && !/^en:(?:un|artificially-)/.test(tag));

const round = (value: number) => Math.round(value * 1000) / 1000;

function readValues(
  nutriments: NonNullable<ApiProduct['nutriments']>,
  suffix: string,
): NutrientValues {
  const read = (name: string) => {
    const raw = nutriments[`${name}${suffix}`];
    const value = Number(raw);
    return raw == null || raw === '' || !Number.isFinite(value) || value < 0 ? null : value;
  };
  const values = mapValues((key) => {
    const [names, factor] = FIELDS[key];
    const value = names.map(read).find((found) => found !== null) ?? null;
    return value === null ? null : round(value * factor);
  }) as NutrientValues;
  // Manche Einträge nennen nur kJ, oder die kJ stehen im Feld für kcal.
  const kj = read('energy-kj') ?? read('energy');
  if (values.kcal === null && kj !== null) values.kcal = round(kj / KJ_PER_KCAL);
  if (values.kcal !== null && values.kcal > MAX_KCAL)
    values.kcal = round(values.kcal / KJ_PER_KCAL);
  if (values.kcal !== null && values.kcal > MAX_KCAL) values.kcal = null;
  return values;
}

/** Kalorien aus den Nährstoffen, so wie sie auch auf Packungen berechnet werden. */
function kcalFromParts(values: NutrientValues, drink: boolean): number | null {
  const { protein, fat, fiber, alcohol, sugar } = values;
  const carbs = values.carbs ?? (drink ? sugar : null);
  if (carbs === null) return null;
  // Bei Getränken ohne Angabe ist meist wirklich nichts drin, bei Essen fehlt sie.
  if (!drink && (protein === null || fat === null)) return null;
  return round(
    4 * carbs + 4 * (protein ?? 0) + 9 * (fat ?? 0) + 2 * (fiber ?? 0) + 7 * (alcohol ?? 0),
  );
}

/** Vitamine und Mineralstoffe hängen von der Marke ab, die bleiben offen. */
const ESTIMATED: readonly ValueKey[] = [
  'kcal',
  'protein',
  'carbs',
  'fat',
  'fiber',
  'sugar',
  'satFat',
  'salt',
  'alcohol',
];
const ZERO: readonly ValueKey[] = ['kcal', 'protein', 'carbs', 'fat', 'sugar', 'satFat', 'fiber'];

/** Füllt auf, was nicht auf der Packung steht. */
export const complete = (product: Product): Product => ({
  ...product,
  per100: fillHidden(product.per100, product.similar),
});

/**
 * Wertet einen Eintrag von Open Food Facts aus. `null`, wenn nicht einmal ein Name dasteht. Was nicht
 * auf der Packung steht, bleibt offen, siehe `complete`.
 */
export function parseProduct(code: string, data: ApiProduct): ParsedProduct | null {
  const tags = data.categories_tags ?? [];
  const nutriments = data.nutriments ?? {};
  const name = nameOf(data);
  if (!name) return null;
  let drink = isDrink(tags);
  let per100 = readValues(nutriments, '_100g');
  if (per100.kcal === null) {
    // Bei Cola Zero oder Kakaopulver stehen die Werte oft nur unter "zubereitet".
    const prepared = readValues(nutriments, '_prepared_100g');
    if (prepared.kcal !== null) {
      per100 = prepared;
      drink ||= hasTag(tags, DRINK);
    }
  }
  per100.kcal ??= kcalFromParts(per100, drink);
  if (per100.kcal === null && isCalorieFree(tags)) for (const key of ZERO) per100[key] ??= 0;
  let estimated = false;
  if (per100.kcal === null) {
    const kind = kindOf(tags);
    const typical = kind && typicalValues(kind);
    if (typical) {
      estimated = true;
      drink = Boolean(kind.drink);
      for (const key of ESTIMATED) per100[key] ??= typical[key];
    }
  }
  if (per100.kcal === null) return { state: 'incomplete', draft: { code, name, drink, per100 } };

  const serving = Math.round(Number(data.serving_quantity));
  const similar = similarFood(name, tags, per100);
  // Ohne Kategorie verrät der Name, ob es ein Getränk ist.
  drink ||=
    tags.length === 0 &&
    similar !== undefined &&
    isLiquid({ foodId: similar, name: findFood(similar)?.name ?? '' });
  const usual = drink ? DEFAULT_DRINK_ML : DEFAULT_GRAMS;
  return {
    state: 'found',
    product: {
      code,
      foodId: `ean:${code}`,
      name,
      grams: serving > 0 && serving <= MAX_SERVING ? serving : usual,
      per100,
      ...(drink && { drink }),
      ...(estimated && { estimated }),
      ...(similar !== undefined && { similar }),
    },
  };
}

export const productToItem = ({
  foodId,
  name,
  grams,
  per100,
  drink,
  similar,
}: Product): MealItem => ({
  foodId,
  name,
  grams,
  per100,
  ...(drink && { drink }),
  ...(similar !== undefined && { similar }),
});

/**
 * Zeile im Produktpaket: Nummer, Name, Portion, Zeichen und Vergleichs-Lebensmittel, dann die
 * Werte in der Reihenfolge von VALUE_KEYS. Leere Felder am Ende fallen weg.
 */
const SEPARATOR = '\t';
const DRINK_FLAG = 'd';
const ESTIMATED_FLAG = 's';

export const packProduct = ({
  code,
  name,
  grams,
  drink,
  estimated,
  similar,
  per100,
}: Product): string =>
  [
    code,
    name.replace(/[\t\n]/g, ' '),
    grams,
    `${drink ? DRINK_FLAG : ''}${estimated ? ESTIMATED_FLAG : ''}${similar ?? ''}`,
    ...VALUE_KEYS.map((key) => (per100[key] === null ? '' : Number(per100[key]?.toPrecision(3)))),
  ]
    .join(SEPARATOR)
    .trimEnd();

export function unpackProduct(line: string): Product {
  const [code, name, grams, flags, ...values] = line.split(SEPARATOR);
  const [similar] = /\d+$/.exec(flags) ?? [];
  return complete({
    code,
    foodId: `ean:${code}`,
    name,
    grams: Number(grams),
    per100: Object.fromEntries(
      VALUE_KEYS.map((key, index) => [key, values[index] ? Number(values[index]) : null]),
    ) as NutrientValues,
    ...(flags.includes(DRINK_FLAG) && { drink: true }),
    ...(flags.includes(ESTIMATED_FLAG) && { estimated: true }),
    ...(similar && { similar: Number(similar) }),
  });
}

export const SHARDS = 128;

/** Teil des Pakets, in dem ein Produkt steht. Die letzte Ziffer ist nur die Prüfziffer. */
export const shardOf = (code: string) => Number(code.slice(-5, -1)) % SHARDS;

/** UPC-Codes stehen in der Datenbank mit einer Null davor. */
export const fullCode = (code: string) => (code.length === 12 ? `0${code}` : code);
