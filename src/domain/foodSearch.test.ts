import { beforeAll, describe, expect, it } from 'vitest';
import { loadAllFoods, type Food } from './foods';
import { createFoodSearch, foodsInSection, SECTIONS, type FoodSearch } from './foodSearch';

let foods: readonly Food[];
let search: FoodSearch;
beforeAll(async () => {
  foods = await loadAllFoods();
  search = createFoodSearch(foods);
});

const top = (query: string, count = 3) => search(query, count).map(({ name }) => name);

describe('Suche', () => {
  it.each([
    ['apfel', 'Apfel, roh'],
    ['Mandel', 'Mandel'],
    ['banane', 'Banane, roh'],
    ['paprika rot', 'Peperoni, rot, roh'],
    ['birchermuesli', 'Birchermüesli, zubereitet (ungezuckert)'],
    ['ei', 'Hühnerei, ganz, roh'],
    ['erdnüsse', 'Erdnuss'],
    ['erdbeeren', 'Erdbeere, roh'],
  ])('zeigt bei "%s" zuerst "%s"', (query, expected) => {
    expect(top(query)[0]).toBe(expected);
  });

  it.each([
    ['Hähnchen', /Poulet/],
    ['Nudeln', /Teigwaren/],
    ['Walnuss', /Baumnuss/],
    ['cola', /Colagetränk/],
    ['spaghetti bolognese', /Bolognese/],
    ['ramen', /Ramen/],
    ['pad thai', /Pad Thai/],
    ['schinken', /schinken/i],
  ])('versteht "%s"', (query, expected) => {
    expect(top(query).every((name) => expected.test(name))).toBe(true);
  });

  it.each([
    ['spagetti', /Spaghetti/],
    ['mozarella', /Mozzarella/],
    ['brocoli', /Broccoli/],
    ['zuchini', /Zucchetti/],
  ])('verzeiht den Tippfehler "%s"', (query, expected) => {
    expect(top(query)[0]).toMatch(expected);
  });

  it('liefert nichts bei leerer oder unsinniger Eingabe', () => {
    expect(search('  ')).toEqual([]);
    expect(search('xyzxyz')).toEqual([]);
  });
});

describe('Stöbern', () => {
  it('ordnet jedes Lebensmittel genau einem Bereich zu', () => {
    const wrong = foods.filter(
      ({ category }) => SECTIONS.filter(({ match }) => match.test(category)).length !== 1,
    );
    expect(wrong.map(({ name }) => name)).toEqual([]);
    expect(SECTIONS.every((section) => foodsInSection(section, foods).length > 20)).toBe(true);
  });
});
