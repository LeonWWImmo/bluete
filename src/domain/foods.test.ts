import { describe, expect, it } from 'vitest';
import { defaultGrams, findFood, FOODS, itemsFromIds, searchFoods, splitName } from './foods';

const firstHit = (query: string) => searchFoods(query)[0]?.name;

describe('Nährwertdatenbank', () => {
  it('ist vollständig und in der richtigen Spaltenreihenfolge geladen', () => {
    expect(FOODS).toHaveLength(1216);
    const almond = findFood(273);
    expect(almond?.name).toBe('Mandel');
    expect(almond?.per100.kcal).toBeGreaterThan(550);
    expect(almond?.per100.Mg).toBeGreaterThan(200);
    expect(almond?.per100.B12).toBe(0);
  });
});

describe('searchFoods', () => {
  it.each([
    ['apfel', 'Apfel, roh'],
    ['Mandel', 'Mandel'],
    ['banane', 'Banane, roh'],
    ['paprika rot', 'Peperoni, rot, roh'],
    ['birchermuesli', 'Birchermüesli, zubereitet (ungezuckert)'],
  ])('findet "%s"', (query, expected) => {
    expect(firstHit(query)).toBe(expected);
  });

  it('versteht andere Bezeichnungen', () => {
    expect(firstHit('Hähnchen')).toMatch(/Poulet/);
    expect(firstHit('Nudeln')).toMatch(/Teigwaren/);
  });

  it('liefert nichts bei leerer oder unsinniger Eingabe', () => {
    expect(searchFoods('  ')).toEqual([]);
    expect(searchFoods('xyzxyz')).toEqual([]);
  });
});

it('schlägt sinnvolle Portionen vor', () => {
  const grams = (id: number) => defaultGrams(findFood(id) ?? FOODS[0]);
  expect([grams(273), grams(378), grams(1070)]).toEqual([30, 130, 55]);
});

it('trennt Zusätze in Klammern vom Namen', () => {
  expect(splitName('Poulet, Brust, gebraten (ohne Zusatz von Fett und Salz)')).toEqual({
    name: 'Poulet, Brust, gebraten',
    details: 'ohne Zusatz von Fett und Salz',
  });
});

it('itemsFromIds verwirft unbekannte Lebensmittel', () => {
  expect(
    itemsFromIds([
      { foodId: 378, grams: 150 },
      { foodId: -1, grams: 10 },
    ]),
  ).toHaveLength(1);
});
