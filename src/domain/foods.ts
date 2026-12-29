import rawFoods from '../data/foods.json';
import type { FoodId, MealItem } from './meals';
import { VALUE_KEYS, type NutrientValues } from './nutrients';

export interface Food {
  id: FoodId;
  name: string;
  synonyms: string;
  category: string;
  per100: NutrientValues;
}

type RawFood = [id: number, name: string, synonyms: string, category: string, (number | null)[]];

export const FOODS: readonly Food[] = (rawFoods as unknown as RawFood[]).map(
  ([id, name, synonyms, category, values]) => ({
    id,
    name,
    synonyms,
    category,
    per100: Object.fromEntries(
      VALUE_KEYS.map((key, index) => [key, values[index]]),
    ) as NutrientValues,
  }),
);

const foodsById = new Map(FOODS.map((food) => [food.id, food]));

export const findFood = (id: FoodId) => foodsById.get(id);

/** Übliche Wörter, die in der Schweizer Datenbank anders heissen. */
const ALIASES: Record<string, string> = {
  brathahnchen: 'poulet',
  chicken: 'poulet',
  croissant: 'gipfeli',
  eis: 'glace',
  hahnchen: 'poulet',
  huhn: 'poulet',
  hahnchenbrust: 'poulet brust',
  kartoffelbrei: 'kartoffelstock',
  kartoffelpuree: 'kartoffelstock',
  marmelade: 'konfiture',
  mohre: 'karotte',
  mohren: 'karotte',
  musli: 'muesli',
  nudeln: 'teigwaren',
  paprika: 'peperoni',
  pasta: 'teigwaren',
  pute: 'truthahn',
  rindfleisch: 'rind',
  rubli: 'karotte',
  ruebli: 'karotte',
  sahne: 'rahm',
  schweinefleisch: 'schwein',
  spaghetti: 'teigwaren',
  walnuss: 'baumnuss',
  zucchini: 'zucchetti',
};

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

const index = FOODS.map((food) => ({
  food,
  name: normalizeText(food.name),
  all: normalizeText(`${food.name} ${food.synonyms}`),
}));

const NO_MATCH = -Infinity;

function scoreMatch(entry: (typeof index)[number], terms: string[]): number {
  let score = 0;
  for (const term of terms) {
    const words = entry.all.split(' ');
    if (!entry.all.includes(term)) return NO_MATCH;
    if (entry.name.startsWith(term)) score += 40;
    if (words.includes(term)) score += 30;
    else if (words.some((word) => word.startsWith(term))) score += 15;
  }
  return score - entry.name.length / 10;
}

export function searchFoods(query: string, limit = 30): Food[] {
  const terms = normalizeText(query)
    .split(' ')
    .filter(Boolean)
    .flatMap((term) => (ALIASES[term] ?? term).split(' '));
  if (terms.length === 0) return [];
  return index
    .map((entry) => ({ food: entry.food, score: scoreMatch(entry, terms) }))
    .filter(({ score }) => score !== NO_MATCH)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ food }) => food);
}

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
  ['Gerichte', 300],
  ['Getreideprodukte', 180],
  ['Milch und Milchprodukte/Milch', 200],
  ['Milch und Milchprodukte/Joghurt', 180],
  ['Milch und Milchprodukte', 40],
  ['Nüsse', 30],
  ['Salzige Snacks', 30],
  ['Süssigkeiten/Kuchen', 100],
  ['Süssigkeiten', 30],
  ['Verschiedenes/Saucen', 60],
];

export const defaultGrams = (food: Food) =>
  PORTIONS.find(([prefix]) => food.category.startsWith(prefix))?.[1] ?? 100;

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
export function itemsFromIds(entries: readonly { foodId: number; grams: number }[]): MealItem[] {
  return entries.flatMap(({ foodId, grams }) => {
    const food = findFood(foodId);
    return food ? [toMealItem(food, grams)] : [];
  });
}
