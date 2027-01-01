import rawFoods from '../data/foods.json';
import type { FoodId, MealItem } from './meals';
import { VALUE_KEYS, type NutrientValues } from './nutrients';

export interface Food {
  id: FoodId;
  name: string;
  synonyms: string;
  category: string;
  per100: NutrientValues;
  /** Gewicht einer Portion, falls bekannt. */
  portion?: number;
}

type RawFood = [id: number, name: string, synonyms: string, category: string, (number | null)[]];

const toFood = (
  id: FoodId,
  name: string,
  synonyms: string,
  category: string,
  values: readonly (number | null)[],
): Food => ({
  id,
  name,
  synonyms,
  category,
  per100: Object.fromEntries(
    VALUE_KEYS.map((key, index) => [key, values[index]]),
  ) as NutrientValues,
});

/** Schweizer Nährwertdatenbank, immer geladen. */
export const FOODS: readonly Food[] = (rawFoods as unknown as RawFood[]).map((food) =>
  toFood(...food),
);

const foodsById = new Map(FOODS.map((food) => [food.id, food]));

export const findFood = (id: FoodId) => foodsById.get(id);

type RawBls = {
  categories: string[];
  foods: [code: string, name: string, synonyms: string, category: number, (number | null)[]][];
};
type RawRecipe = [...RawFood, portion: number];
let allFoods: Promise<readonly Food[]> | undefined;

async function loadMore(): Promise<readonly Food[]> {
  const [bls, recipes] = await Promise.all([
    import('../data/foods-bls.json'),
    import('../data/recipes.json'),
  ]);
  const { categories, foods } = bls.default as unknown as RawBls;
  const more = [
    ...(recipes.default as unknown as RawRecipe[]).map(
      ([id, name, synonyms, category, values, portion]) => ({
        ...toFood(`rez:${id}`, name, synonyms, category, values),
        portion,
      }),
    ),
    ...foods.map(([code, name, synonyms, category, values]) =>
      toFood(`bls:${code}`, name, synonyms, categories[category], values),
    ),
  ];
  for (const food of more) foodsById.set(food.id, food);
  return [...FOODS, ...more];
}

/**
 * Schweizer Datenbank, Bundeslebensmittelschlüssel und berechnete Gerichte. Der zweite und dritte
 * Teil werden erst geladen, wenn jemand sucht. Danach findet sie auch `findFood`.
 */
export function loadAllFoods(): Promise<readonly Food[]> {
  allFoods ??= loadMore().catch((error: unknown) => {
    allFoods = undefined;
    throw error;
  });
  return allFoods;
}

/** Der erste Buchstabe im BLS nennt die Gruppe, auch wenn die Liste nicht geladen ist. */
const BLS_CATEGORIES: Record<string, string> = {
  M: 'Milch und Milchprodukte',
  N: 'Alkoholfreie Getränke',
  P: 'Alkoholhaltige Getränke',
  T: 'Fisch',
  U: 'Fleisch und Innereien',
  V: 'Fleisch und Innereien',
  W: 'Fleisch- und Wurstwaren',
};

export function categoryOf(id: FoodId): string {
  const [, letter = ''] = String(id).match(/^bls:(\w)/) ?? [];
  return findFood(id)?.category ?? BLS_CATEGORIES[letter] ?? '';
}

/** Kleinschreibung ohne Akzente und Umlaute, damit "Müesli" und "Muesli" gleich sind. */
export const normalizeText = (text: string) =>
  text
    .toLowerCase()
    .replace(/müesli|muesli/g, 'muesli')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** Übliche Portion je Kategorie, als Startwert zum Anpassen. */
const PORTIONS: [prefix: string, grams: number][] = [
  ['Alkoholfreie Getränke', 250],
  ['Alkoholhaltige Getränke', 200],
  ['Brote, Flocken und Frühstückscerealien/Brote', 60],
  ['Brote, Flocken und Frühstückscerealien', 50],
  ['Eier', 55],
  ['Fette und Öle/Salatsaucen', 25],
  ['Fette und Öle', 10],
  ['Fisch', 140],
  ['Fleisch- und Wurstwaren', 60],
  ['Fleisch', 140],
  ['Früchte', 130],
  ['Gemüse/Kräuter', 5],
  ['Gemüse', 120],
  ['Gerichte/Eintöpfe', 350],
  ['Gerichte/Salate', 200],
  ['Gerichte', 300],
  ['Getreideprodukte', 180],
  ['Milch und Milchprodukte/Milch', 200],
  ['Milch und Milchprodukte/Joghurt', 180],
  ['Milch und Milchprodukte', 40],
  ['Nüsse', 30],
  ['Pflanzliche Proteinlieferanten', 120],
  ['Salzige Snacks', 30],
  ['Süssigkeiten/Kuchen', 100],
  ['Süssigkeiten/Glace', 80],
  ['Süssigkeiten/Cremen', 150],
  ['Süssigkeiten', 30],
  ['Verschiedenes/Saucen', 60],
];

export const defaultGrams = (food: Food) =>
  food.portion ?? PORTIONS.find(([prefix]) => food.category.startsWith(prefix))?.[1] ?? 100;

/** Trennt Zusätze wie "(ohne Zusatz von Fett und Salz)" vom eigentlichen Namen. */
export const splitName = (name: string) => ({
  name: name.replace(/\s*\([^)]*\)/g, ''),
  details: [...name.matchAll(/\(([^)]*)\)/g)].map(([, text]) => text).join(', '),
});

export const toMealItem = (food: Food, grams = defaultGrams(food)): MealItem => ({
  foodId: food.id,
  name: splitName(food.name).name,
  grams,
  per100: food.per100,
});

/** Wandelt erkannte IDs in Zutaten um. Unbekannte IDs fallen weg. */
export function itemsFromIds(entries: readonly { foodId: FoodId; grams: number }[]): MealItem[] {
  return entries.flatMap(({ foodId, grams }) => {
    const food = findFood(foodId);
    return food ? [toMealItem(food, grams)] : [];
  });
}
