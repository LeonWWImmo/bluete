import { describe, expect, it } from 'vitest';
import {
  bestFoods,
  daysWith,
  FOOD_GROUPS,
  groupItem,
  originOf,
  type FoodGroup,
} from './foodGroups';
import { findFood, FOODS, itemsFromIds, normalizeText } from './foods';
import { IDEAS } from './ideas';
import { emptyTotals, sumItems, type Meal } from './meals';
import { dailyNeeds } from './needs';
import { mapValues, type NutrientTotals } from './nutrients';
import { addPart, isOnPlate, plateTitle, removePart, togglePart } from './plate';
import { nextOccasions, suggest, type Occasion, type SuggestionInput } from './suggestions';
import { weekHabits } from './week';

const { targets } = dailyNeeds(
  { sex: 'w', birthYear: 1996, heightCm: 168, weightKg: 62, activity: 1.6, goal: 'halten' },
  new Date(2026, 11, 30),
);
const items = (...entries: [number, number][]) =>
  itemsFromIds(entries.map(([foodId, grams]) => ({ foodId, grams })));
const meal = (day: string, hour: number, title: string, ...entries: [number, number][]): Meal => {
  const [year, month, date] = day.split('-').map(Number);
  return {
    id: `${day}${hour}`,
    day,
    eatenAt: new Date(year, month - 1, date, hour).getTime(),
    title,
    items: items(...entries),
    status: 'ready',
  };
};
const share = (factor: number, changes: Partial<NutrientTotals> = {}): NutrientTotals => ({
  ...mapValues((key) => targets[key] * factor),
  ...changes,
});
const at = (hour: number, minute = 0) => new Date(2026, 11, 30, hour, minute);
const groupOf = (id: string) => FOOD_GROUPS.find((group) => group.id === id) as FoodGroup;

describe('Ideen und Lebensmittelgruppen', () => {
  it('nennt nur Lebensmittel, die es gibt, und ordnet sie richtig ein', () => {
    for (const idea of IDEAS) {
      for (const [id] of idea.items) expect(findFood(id), `${idea.id} ${id}`).toBeDefined();
      expect(originOf(items(...(idea.items as [number, number][]))), idea.id).toBe(idea.origin);
    }
    expect(new Set(IDEAS.map(({ id }) => id)).size).toBe(IDEAS.length);
  });

  it('erkennt die eigene Portion wieder, aber keine ähnlich geschriebenen', () => {
    for (const group of FOOD_GROUPS) {
      const item = groupItem(group);
      expect(item && group.match.test(normalizeText(item.name)), group.id).toBe(true);
    }
    const matches = (id: string) =>
      FOODS.filter(({ name }) => groupOf(id).match.test(normalizeText(name))).map(
        ({ name }) => name,
      );
    expect(matches('leinsamen').some((name) => name.startsWith('Latte'))).toBe(false);
    expect(matches('fettfisch').some((name) => name.startsWith('Seelachs'))).toBe(false);
    expect(matches('kartoffeln').some((name) => name.startsWith('Raclettekäse'))).toBe(false);
  });

  it('bietet vegan nichts Tierisches an und Fehlendes zuerst', () => {
    const vegan = bestFoods(['Fe', 'B12', 'Zn'], targets, { diet: 'vegan' });
    expect(vegan.length).toBeGreaterThan(2);
    expect(vegan.every(({ group }) => group.origin === 'vegan')).toBe(true);
    const [first] = bestFoods(['Fe', 'C'], targets, { lacking: ['Fe'] });
    expect(first.delivers[0].key).toBe('Fe');
  });

  it('zählt Tage statt Mahlzeiten', () => {
    const meals = [
      meal('2026-12-29', 8, 'Müesli', [271, 20]),
      meal('2026-12-29', 16, 'Nüsse', [271, 20]),
      meal('2026-12-30', 16, 'Nüsse', [271, 20]),
    ];
    expect(daysWith(groupOf('baumnuesse'), meals).size).toBe(2);
  });
});

describe('Gelegenheit', () => {
  const early = meal('2026-12-30', 11, 'Zmittag', [1063, 300], [13297, 100]);
  const labels = (...input: Parameters<typeof nextOccasions>) =>
    nextOccasions(...input).map(({ label }) => label);

  it.each<[number, string[]]>([
    [7, ['Zum Frühstück', 'Zum Znüni']],
    [10.5, ['Zum Znüni', 'Zum Zmittag']],
    [12, ['Zum Zmittag', 'Zum Zvieri']],
    [15, ['Zum Zvieri', 'Zum Znacht']],
    [18, ['Zum Znacht', 'Als Abendsnack', 'Morgen zum Frühstück']],
    [22, ['Als Abendsnack', 'Morgen zum Frühstück']],
    [1, ['Als Abendsnack', 'Zum Frühstück']],
  ])('um %s Uhr: %s', (hour, expected) => {
    expect(labels(at(Math.floor(hour), (hour % 1) * 60), [], 1500)).toEqual(expected);
  });

  it('springt weiter, wenn die Mahlzeit schon eingetragen ist', () => {
    expect(labels(at(12, 30), [early], 1500)).toEqual(['Zum Zvieri', 'Zum Znacht']);
    const dinner = meal('2026-12-30', 19, 'Znacht', [1063, 300], [13297, 100]);
    expect(labels(at(19, 30), [dinner], 500)).toEqual(['Als Abendsnack', 'Morgen zum Frühstück']);
  });

  it('schaut auf morgen, wenn für heute genug gegessen ist', () => {
    const occasions = nextOccasions(at(20), [early], 50);
    expect(occasions.map(({ slot }) => slot)).toEqual(['fruehstueck', 'zmittag']);
    expect(occasions.every(({ tomorrow }) => tomorrow)).toBe(true);
  });
});

describe('Vorschläge', () => {
  const lunch: Occasion = { slot: 'zmittag', label: '' };
  const snack: Occasion = { slot: 'snack', label: '' };
  const base: SuggestionInput = {
    occasion: lunch,
    targets,
    eatenToday: share(0.3),
    today: '2026-12-30',
  };

  it('gleicht aus, was gestern fehlte', () => {
    const eatenYesterday = share(1, { Fe: targets.Fe * 0.2 });
    const [best] = suggest({ ...base, eatenToday: share(0.9, { kcal: 700 }), eatenYesterday });
    expect(best.delivers[0]).toMatchObject({ key: 'Fe', missedYesterday: true });
  });

  it('behauptet nichts über gestern, wenn der Tag nicht vollständig ist', () => {
    const all = suggest(base).flatMap(({ delivers }) => delivers);
    expect(all.some(({ missedYesterday }) => missedYesterday)).toBe(false);
  });

  it('hält sich an Ernährung, Tageszeit und Ausgeblendetes', () => {
    const [first] = suggest({ ...base, diet: 'vegan' });
    expect(
      suggest({ ...base, diet: 'vegan' }).every(({ items: i }) => originOf(i) === 'vegan'),
    ).toBe(true);
    const rest = suggest({ ...base, diet: 'vegan', hidden: [first.id] });
    expect(rest.map(({ id }) => id)).not.toContain(first.id);
    expect(suggest({ ...base, occasion: snack }).every(({ kcal }) => kcal < 350)).toBe(true);
  });

  it('wiederholt nicht, was es gerade erst gab', () => {
    const [first] = suggest(base);
    const eaten = { ...meal('2026-12-29', 12, first.title), items: first.items };
    expect(suggest({ ...base, history: [eaten] })[0].title).not.toBe(first.title);
  });

  it('schlägt auch bewährte eigene Mahlzeiten vor', () => {
    const own = meal('2026-12-10', 12, 'Mein Linsentopf', [1060, 250], [1025, 200], [600, 10]);
    const other = ['26', '27', '28', '29'].map((day) =>
      meal(`2026-12-${day}`, 12, 'Reis', [1066, 200]),
    );
    const found = suggest({ ...base, history: [...other, own] });
    expect(found.find(({ title }) => title === 'Mein Linsentopf')?.isOwn).toBe(true);
  });

  it('rechnet für morgen mit einem leeren Tag', () => {
    const occasion: Occasion = { slot: 'fruehstueck', label: '', tomorrow: true };
    const [best] = suggest({ ...base, occasion, eatenToday: share(1.05) });
    expect(best.kcal).toBeGreaterThan(250);
  });

  it('kommt mit einem ganz leeren Tag zurecht', () => {
    expect(suggest({ ...base, eatenToday: emptyTotals() }).length).toBeGreaterThan(3);
  });
});

describe('Erkannter Teller', () => {
  const pasta = { name: 'Teigwaren', items: items([1063, 220]) };
  const bolognese = { name: 'Spaghetti Bolognese', items: items([1063, 220], [653, 150]) };
  const salad = { name: 'Grüner Salat', items: items([1127, 80]) };

  it('setzt Begriffe zusammen, ohne Zutaten zu verdoppeln', () => {
    const plate = addPart(addPart([], pasta), bolognese);
    expect(plate).toHaveLength(2);
    expect(sumItems(plate).kcal).toBeCloseTo(sumItems(bolognese.items).kcal);
    expect(isOnPlate(removePart(plate, bolognese), pasta)).toBe(false);
  });

  it('tauscht eine ähnliche Sorte aus, statt beide einzutragen', () => {
    const white = { name: 'Weissbrot', items: items([14077, 60]), family: 0 };
    const whole = { name: 'Vollkornbrot', items: items([14150, 60]), family: 0 };
    const parts = [white, whole, salad];
    const plate = togglePart(addPart(white.items, salad), whole, parts);
    expect(parts.map((part) => isOnPlate(plate, part))).toEqual([false, true, true]);
    expect(togglePart(plate, whole, parts)).toEqual(salad.items);
  });

  it('nennt nur, was nicht schon in einem anderen Begriff steckt', () => {
    const parts = [pasta, bolognese, salad];
    expect(plateTitle(addPart(bolognese.items, salad), parts)).toBe(
      'Spaghetti Bolognese und Grüner Salat',
    );
    expect(plateTitle(items([378, 150]), parts)).toBe('Apfel');
  });
});

describe('Wochenziele', () => {
  it('zählt sieben Tage und lässt Fleisch bei vegetarischer Ernährung weg', () => {
    const meals = [
      meal('2026-12-20', 12, 'Linsen', [1060, 200]),
      meal('2026-12-28', 12, 'Rind', [13297, 100]),
      meal('2026-12-30', 12, 'Wurst', [1081, 100]),
    ];
    const habits = weekHabits(meals, '2026-12-30');
    expect(habits.map(({ id, days }) => [id, days.size])).toEqual([
      ['huelsen', 0],
      ['nuesse', 0],
      ['fleisch', 2],
    ]);
    expect(weekHabits(meals, '2026-12-30', 'vegetarisch').map(({ id }) => id)).not.toContain(
      'fleisch',
    );
  });
});
