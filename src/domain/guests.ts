import type { DrinkDay } from './drinks';
import { drinksInMeals } from './drinks';
import { daysWith, FOOD_GROUPS } from './foodGroups';
import { categoryOf, normalizeText } from './foods';
import { groupByDay } from './garden';
import type { Meal, MealItem } from './meals';
import type { NutrientTotals, ValueKey } from './nutrients';
import { plantsOf } from './plants';

/** Was im Garten zählt. Alles davon kann nur wachsen, darum zieht nie ein Tier wieder aus. */
export interface GardenStats {
  days: number;
  /** Verschiedene Früchte und Gemüse. */
  kinds: number;
  drinkDays: number;
  grainDays: number;
  nutDays: number;
  vegetableDays: number;
  /** Tage mit voller Blüte. */
  bloomDays: number;
  /** Verschiedene Blumen. */
  species: number;
}

export type GuestId =
  | 'schnecke'
  | 'marienkaefer'
  | 'biene'
  | 'frosch'
  | 'schmetterling'
  | 'spatz'
  | 'eichhoernchen'
  | 'igel'
  | 'hase'
  | 'libelle'
  | 'eule'
  | 'reh';

export interface Guest {
  id: GuestId;
  name: string;
  stat: keyof GardenStats;
  goal: number;
  /** Wie man es anlockt. */
  how: string;
  fact: string;
}

/** Vom ersten Tag bis zu drei Monaten, damit immer etwas in Reichweite ist. */
export const GUESTS: readonly Guest[] = [
  {
    id: 'schnecke',
    name: 'Schnecke',
    stat: 'days',
    goal: 1,
    how: 'kommt mit dem ersten eingetragenen Tag',
    fact: 'Sie hat nur einen einzigen Fuss.',
  },
  {
    id: 'marienkaefer',
    name: 'Marienkäfer',
    stat: 'days',
    goal: 3,
    how: 'kommt nach drei eingetragenen Tagen',
    fact: 'An einem Tag frisst er Dutzende Blattläuse.',
  },
  {
    id: 'biene',
    name: 'Biene',
    stat: 'kinds',
    goal: 5,
    how: 'mag fünf verschiedene Früchte und Gemüse',
    fact: 'Mit einem Tanz zeigt sie den anderen, wo es gute Blüten gibt.',
  },
  {
    id: 'frosch',
    name: 'Frosch',
    stat: 'drinkDays',
    goal: 3,
    how: 'mag drei Tage mit erreichtem Trinkziel',
    fact: 'Er trinkt nicht mit dem Mund, sondern durch die Haut.',
  },
  {
    id: 'spatz',
    name: 'Spatz',
    stat: 'grainDays',
    goal: 5,
    how: 'mag fünf Tage mit Vollkorn, Hafer oder Hülsenfrüchten',
    fact: 'Er badet am liebsten im Staub.',
  },
  {
    id: 'schmetterling',
    name: 'Schmetterling',
    stat: 'kinds',
    goal: 12,
    how: 'mag zwölf verschiedene Früchte und Gemüse',
    fact: 'Er schmeckt mit den Füssen.',
  },
  {
    id: 'eichhoernchen',
    name: 'Eichhörnchen',
    stat: 'nutDays',
    goal: 5,
    how: 'mag fünf Tage mit Nüssen, Kernen oder Samen',
    fact: 'Aus vergessenen Nussverstecken wachsen neue Bäume.',
  },
  {
    id: 'igel',
    name: 'Igel',
    stat: 'bloomDays',
    goal: 5,
    how: 'mag fünf Tage in voller Blüte',
    fact: 'Er trägt mehrere tausend Stacheln.',
  },
  {
    id: 'hase',
    name: 'Hase',
    stat: 'vegetableDays',
    goal: 7,
    how: 'mag sieben Tage mit viel Gemüse',
    fact: 'Auf der Flucht schlägt er Haken.',
  },
  {
    id: 'libelle',
    name: 'Libelle',
    stat: 'species',
    goal: 6,
    how: 'mag sechs verschiedene Blumen',
    fact: 'Sie kann in der Luft stehen und sogar rückwärts fliegen.',
  },
  {
    id: 'eule',
    name: 'Eule',
    stat: 'days',
    goal: 30,
    how: 'kommt nach dreissig eingetragenen Tagen',
    fact: 'Sie kann den Kopf fast ganz nach hinten drehen.',
  },
  {
    id: 'reh',
    name: 'Reh',
    stat: 'days',
    goal: 100,
    how: 'kommt nach hundert eingetragenen Tagen',
    fact: 'Als Kitz hat es helle Tupfen und ist im Gras kaum zu sehen.',
  },
];

export const findGuest = (id: string) => GUESTS.find((guest) => guest.id === id);

const GRAIN_GROUPS = ['hafer', 'vollkorn', 'huelsen'];
const NUT_GROUPS = [
  'kuerbiskerne',
  'sonnenblumen',
  'leinsamen',
  'baumnuesse',
  'mandeln',
  'paranuss',
];
/** Fünf Portionen Früchte und Gemüse wären 600 g. Die Hälfte davon als Gemüse ist schon viel. */
const MUCH_VEGETABLE_GRAMS = 250;

/** Bei Gescanntem sagt das ähnlichste Lebensmittel, worum es geht. */
const categoryOfItem = ({ foodId, similar }: MealItem) => categoryOf(similar ?? foodId);
const isVegetable = (item: MealItem) => categoryOfItem(item).startsWith('Gemüse/');
const isProduce = (item: MealItem) =>
  isVegetable(item) || /^Früchte\/(?!Fruchts)/.test(categoryOfItem(item));
const isNut = (item: MealItem) => categoryOfItem(item).startsWith('Nüsse');

const daysWithAny = (ids: readonly string[], meals: readonly Meal[]) =>
  FOOD_GROUPS.filter(({ id }) => ids.includes(id)).flatMap((group) => [...daysWith(group, meals)]);

export function gardenStats(
  meals: readonly Meal[],
  drinks: readonly DrinkDay[],
  {
    targets,
    drinkMl,
    neutral,
  }: { targets: NutrientTotals; drinkMl: number; neutral?: readonly ValueKey[] },
): GardenStats {
  const byDay = groupByDay(meals);
  const plants = plantsOf(meals, targets, neutral);
  const items = meals.flatMap((meal) => meal.items);
  const drunk = new Map(drinks.map(({ day, ml }) => [day, ml]));
  for (const [day, dayMeals] of byDay) {
    drunk.set(day, (drunk.get(day) ?? 0) + drinksInMeals(dayMeals));
  }
  const countDays = (test: (dayMeals: readonly Meal[]) => boolean) =>
    [...byDay.values()].filter(test).length;
  const nutDays = [...byDay].filter(([, dayMeals]) =>
    dayMeals.some((meal) => meal.items.some(isNut)),
  );
  return {
    days: byDay.size,
    kinds: new Set(items.filter(isProduce).map(({ name }) => normalizeText(name).split(' ')[0]))
      .size,
    drinkDays: [...drunk.values()].filter((ml) => ml >= drinkMl).length,
    grainDays: new Set(daysWithAny(GRAIN_GROUPS, meals)).size,
    nutDays: new Set([...daysWithAny(NUT_GROUPS, meals), ...nutDays.map(([day]) => day)]).size,
    vegetableDays: countDays(
      (dayMeals) =>
        dayMeals
          .flatMap((meal) => meal.items)
          .filter(isVegetable)
          .reduce((sum, { grams }) => sum + grams, 0) >= MUCH_VEGETABLE_GRAMS,
    ),
    bloomDays: plants.filter(({ stage }) => stage === 3).length,
    species: new Set(plants.map(({ nutrient }) => nutrient)).size,
  };
}

export const earnedGuests = (stats: GardenStats) =>
  GUESTS.filter(({ stat, goal }) => stats[stat] >= goal).map(({ id }) => id);

/** Das Tier, das am nächsten dran ist. */
export function nextGuest(stats: GardenStats, here: ReadonlySet<string>): Guest | undefined {
  const share = ({ stat, goal }: Guest) => stats[stat] / goal;
  return GUESTS.filter(({ id }) => !here.has(id)).sort((a, b) => share(b) - share(a))[0];
}
