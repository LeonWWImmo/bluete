import { isSuitable, type Avoided } from './avoid';
import { categoryOf, findFood, normalizeText, splitName, toMealItem } from './foods';
import { shareOf, sumItems, type FoodId, type Meal, type MealItem } from './meals';
import { LIMIT_KEYS, type NutrientTotals, type ValueKey } from './nutrients';

/** Was jemand isst. Vegan schliesst alles Vegetarische ein, das ohne Milch und Ei auskommt. */
export type Diet = 'alles' | 'vegetarisch' | 'vegan';
export type FoodOrigin = 'vegan' | 'vegetarisch' | 'fleisch' | 'fisch';

export const fitsDiet = (origin: FoodOrigin, diet: Diet = 'alles') =>
  diet === 'alles' || origin === 'vegan' || (diet === 'vegetarisch' && origin === 'vegetarisch');

export interface FoodGroup {
  id: string;
  label: string;
  origin: FoodOrigin;
  /** Übliche Portion, wird beim Antippen eingetragen. */
  foodId: number;
  grams: number;
  /** Woran die App erkennt, dass es schon gegessen wurde. Verglichen wird ohne Umlaute. */
  match: RegExp;
}

/** Lebensmittel, die viel bringen und in der Schweiz überall zu haben sind. */
export const FOOD_GROUPS: readonly FoodGroup[] = [
  {
    id: 'fettfisch',
    label: 'Lachs, Forelle, Sardinen',
    origin: 'fisch',
    foodId: 13354,
    grams: 140,
    match: /\blachs|forelle|sardine|hering|makrele|saibling|felchen/,
  },
  {
    id: 'weissfisch',
    label: 'Dorsch, Egli, Flunder',
    origin: 'fisch',
    foodId: 13350,
    grams: 140,
    match: /dorsch|kabeljau|seelachs|flunder|scholle|egli|zander|\bfisch\b|fischstabchen/,
  },
  {
    id: 'rind',
    label: 'Rindfleisch',
    origin: 'fleisch',
    foodId: 13297,
    grams: 120,
    match: /\brind|kalb|lamm|wild(?!fang)|hackplatzli|tatar/,
  },
  {
    id: 'poulet',
    label: 'Poulet',
    origin: 'fleisch',
    foodId: 13276,
    grams: 120,
    match: /poulet|truthahn|truten/,
  },
  {
    id: 'eier',
    label: 'Eier',
    origin: 'vegetarisch',
    foodId: 1070,
    grams: 110,
    match: /huhnerei|ruhrei|omelett|spiegelei|frittata/,
  },
  {
    id: 'joghurt',
    label: 'Joghurt oder Quark',
    origin: 'vegetarisch',
    foodId: 52,
    grams: 180,
    match: /joghurt(?!alternative|butter)|quark(?!blatter)|skyr|kefir|huttenkase|birchermuesli/,
  },
  {
    id: 'hartkaese',
    label: 'Hartkäse',
    origin: 'vegetarisch',
    foodId: 530,
    grams: 30,
    match: /greyerzer|emmentaler|parmesan|sbrinz|appenzeller|tilsiter|hartkase|\bkase\b/,
  },
  {
    id: 'huelsen',
    label: 'Linsen, Bohnen, Kichererbsen',
    origin: 'vegan',
    foodId: 1060,
    grams: 180,
    match: /linse|kichererb|hulsenfr|bohne(?!.*grun)|hummus|falafel|edamame|sojabohne/,
  },
  {
    id: 'tofu',
    label: 'Tofu oder Tempeh',
    origin: 'vegan',
    foodId: 14120,
    grams: 120,
    match: /tofu|tempeh/,
  },
  {
    id: 'kuerbiskerne',
    label: 'Kürbiskerne',
    origin: 'vegan',
    foodId: 276,
    grams: 25,
    match: /kurbiskern/,
  },
  {
    id: 'sonnenblumen',
    label: 'Sonnenblumenkerne',
    origin: 'vegan',
    foodId: 281,
    grams: 25,
    match: /sonnenblumenkern/,
  },
  {
    id: 'leinsamen',
    label: 'Leinsamen, geschrotet',
    origin: 'vegan',
    foodId: 277,
    grams: 15,
    match: /leinsam|leinol|\bchia/,
  },
  {
    id: 'baumnuesse',
    label: 'Baumnüsse',
    origin: 'vegan',
    foodId: 271,
    grams: 30,
    match: /baumnuss/,
  },
  {
    id: 'mandeln',
    label: 'Mandeln',
    origin: 'vegan',
    foodId: 273,
    grams: 30,
    match: /mandel(?!getrank|gipfel)|haselnuss(?!.*(creme|aufstrich))|cashew|pistazi|nusse/,
  },
  {
    id: 'paranuss',
    label: 'Paranuss, zwei Stück',
    origin: 'vegan',
    foodId: 279,
    grams: 8,
    match: /paranuss/,
  },
  {
    id: 'hafer',
    label: 'Haferflocken',
    origin: 'vegan',
    foodId: 198,
    grams: 60,
    match: /hafer(?!getrank)|birchermuesli|muesli/,
  },
  {
    id: 'vollkorn',
    label: 'Vollkornbrot',
    origin: 'vegan',
    foodId: 821,
    grams: 100,
    match: /vollkorn|ruchbrot|quinoa|hirse|unpoliert/,
  },
  {
    id: 'spinat',
    label: 'Spinat oder Mangold',
    origin: 'vegan',
    foodId: 1025,
    grams: 150,
    match: /spinat|mangold|krautstiel|federkohl/,
  },
  {
    id: 'nuessli',
    label: 'Nüsslisalat',
    origin: 'vegan',
    foodId: 372,
    grams: 80,
    match: /nusslisalat|rucola|kresse/,
  },
  {
    id: 'kohl',
    label: 'Broccoli oder Rosenkohl',
    origin: 'vegan',
    foodId: 1005,
    grams: 180,
    match: /broccoli|rosenkohl|blumenkohl|wirz|rotkohl|weisskohl|kohlgemuse|sauerkraut/,
  },
  {
    id: 'peperoni',
    label: 'Rote Peperoni',
    origin: 'vegan',
    foodId: 360,
    grams: 120,
    match: /peperoni/,
  },
  {
    id: 'karotten',
    label: 'Karotten',
    origin: 'vegan',
    foodId: 1002,
    grams: 150,
    match: /karotte|susskartoffel|kurbis(?!kern)/,
  },
  {
    id: 'kartoffeln',
    label: 'Gschwellti',
    origin: 'vegan',
    foodId: 14259,
    grams: 250,
    match: /^kartoffel(?!starke)|gschwellti|rosti/,
  },
  {
    id: 'pilze',
    label: 'Champignons',
    origin: 'vegan',
    foodId: 1037,
    grams: 150,
    match: /champignon|pilz/,
  },
  { id: 'avocado', label: 'Avocado', origin: 'vegan', foodId: 380, grams: 80, match: /avocado/ },
  { id: 'banane', label: 'Banane', origin: 'vegan', foodId: 381, grams: 120, match: /banane/ },
  {
    id: 'kiwi',
    label: 'Kiwi oder Orange',
    origin: 'vegan',
    foodId: 395,
    grams: 150,
    match: /kiwi|orange|mandarine|grapefruit/,
  },
  { id: 'beeren', label: 'Beeren', origin: 'vegan', foodId: 1119, grams: 150, match: /beere/ },
];

const matchesName = (group: FoodGroup, name: string) => group.match.test(normalizeText(name));

export const groupItem = ({ foodId, grams }: FoodGroup): MealItem | undefined => {
  const food = findFood(foodId);
  return food && toMealItem(food, grams);
};

/** Tage, an denen etwas aus der Gruppe gegessen wurde. */
export function daysWith(group: FoodGroup, meals: readonly Meal[]): Set<string> {
  return new Set(
    meals
      .filter((meal) => meal.items.some((item) => matchesName(group, item.name)))
      .map(({ day }) => day),
  );
}

export interface FoodOffer {
  group: FoodGroup;
  item: MealItem;
  /** Nährstoffe, die eine Portion spürbar liefert, der wichtigste zuerst. */
  delivers: { key: ValueKey; share: number }[];
}

/** Darunter lohnt es sich nicht, einen Nährstoff zu erwähnen. */
const WORTH_MENTIONING = 0.1;
/** Mehr als das zählt nicht zusätzlich, sonst gewinnt immer die Paranuss. */
const ENOUGH = 0.6;
const LACK_BONUS = 5;
/** Abwechslung: höchstens zwei von fünf Vorschlägen sind Fleisch oder Fisch. */
const MAX_MEAT = 2;
const isMeatOrFish = (origin: FoodOrigin) => origin === 'fleisch' || origin === 'fisch';

/** Die besten Lebensmittel für bestimmte Nährstoffe. Was fehlt, zählt mehr. */
export function bestFoods(
  keys: readonly ValueKey[],
  targets: NutrientTotals,
  options: {
    diet?: Diet;
    avoided?: Avoided;
    lacking?: readonly ValueKey[];
    neutral?: readonly ValueKey[];
    limit?: number;
  } = {},
): FoodOffer[] {
  const { diet, avoided = {}, lacking = [], neutral = [], limit = 5 } = options;
  const wanted = keys.filter(
    (key) => !LIMIT_KEYS.includes(key) && !neutral.includes(key) && targets[key] > 0,
  );
  const capped = keys.filter((key) => LIMIT_KEYS.includes(key));
  const weights = new Map(wanted.map((key) => [key, lacking.includes(key) ? LACK_BONUS : 1]));
  const candidates = FOOD_GROUPS.filter(({ origin }) => fitsDiet(origin, diet)).flatMap((group) => {
    const item = groupItem(group);
    if (!item || !isSuitable([group.label, item.name], avoided)) return [];
    const totals = sumItems([item]);
    const shares = wanted.map((key) => ({ key, share: shareOf(totals, targets, key) }));
    const cost = capped.reduce((sum, key) => sum + shareOf(totals, targets, key), 0);
    const delivers = shares
      .filter(({ share }) => share >= WORTH_MENTIONING)
      .sort(
        (a, b) =>
          Number(lacking.includes(b.key)) - Number(lacking.includes(a.key)) || b.share - a.share,
      );
    return delivers.length > 0 ? [{ group, item, delivers, shares, cost }] : [];
  });
  // Eins nach dem anderen: Was schon gut geliefert ist, zählt für das nächste weniger.
  const chosen: FoodOffer[] = [];
  while (chosen.length < limit) {
    const meatCount = chosen.filter(({ group }) => isMeatOrFish(group.origin)).length;
    const [best] = candidates
      .filter(({ group }) => chosen.every((offer) => offer.group !== group))
      .filter(({ group }) => meatCount < MAX_MEAT || !isMeatOrFish(group.origin))
      .map((candidate) => ({
        candidate,
        score:
          candidate.shares.reduce(
            (sum, { key, share }) => sum + Math.min(share, ENOUGH) * (weights.get(key) ?? 1),
            0,
          ) - candidate.cost,
      }))
      .sort((a, b) => b.score - a.score);
    if (!best) break;
    const { group, item, delivers } = best.candidate;
    chosen.push({ group, item, delivers });
    for (const { key, share } of delivers) {
      weights.set(key, (weights.get(key) ?? 1) * (1 - Math.min(share, ENOUGH) / 2));
    }
  }
  return chosen;
}

const MEAT =
  /poulet|truthahn|truten|\brind|kalb|schwein|lamm|speck|schinken|salami|wurst|fleisch|hackplatzli|leber|cervelat|wienerli|bolognese|cordon|kebab|burger(?!.*vegan)|gehacktes|geschnetzelt/;
const FISH = /fisch|lachs|thon|dorsch|forelle|sardine|crevette|garnele|muschel|sushi|sardelle/;
const ANIMAL =
  /kase|joghurt|milch|quark|rahm|butter(?!nuss)|(?<!ohne )\bei\b|haferbrei|huhnerei|ruhrei|omelett|honig|mozzarella|parmesan|feta|mayonnaise|pizza|glace|muesli zubereitet/;

/** Ordnet eigene Mahlzeiten ein, damit Vorschläge zur Ernährung passen. */
export function originOf(items: readonly { foodId: FoodId; name: string }[]): FoodOrigin {
  const names = items.map(({ foodId, name }) => {
    return normalizeText(`${splitName(name).name} ${categoryOf(foodId)}`);
  });
  const vegan = (name: string) => /alternative|vegan|soja|hafergetrank|mandelgetrank/.test(name);
  const has = (pattern: RegExp) => names.some((name) => !vegan(name) && pattern.test(name));
  if (has(FISH)) return 'fisch';
  if (has(MEAT)) return 'fleisch';
  return has(ANIMAL) ? 'vegetarisch' : 'vegan';
}
