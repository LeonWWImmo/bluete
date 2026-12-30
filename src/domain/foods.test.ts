import { describe, expect, it } from 'vitest';
import {
  categoryOf,
  defaultGrams,
  findFood,
  FOODS,
  itemsFromIds,
  loadAllFoods,
  splitName,
} from './foods';
import { VALUE_KEYS } from './nutrients';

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

describe('Grosse Liste', () => {
  it('kennt die Gruppe auch, bevor sie geladen ist', () => {
    expect(categoryOf('bls:T207132')).toBe('Fisch');
    expect(categoryOf('bls:X203850')).toBe('');
    expect(categoryOf('ean:7610000000004')).toBe('');
  });

  it('ergänzt über 6000 Einträge mit eindeutigen IDs und Namen', async () => {
    const foods = await loadAllFoods();
    expect(foods.length).toBeGreaterThan(7000);
    expect(new Set(foods.map(({ id }) => id)).size).toBe(foods.length);
    expect(foods.every(({ name, category }) => name && category && !name.includes('ß'))).toBe(true);
    expect(findFood('bls:T207132')?.category).toBe('Fisch');
  });

  it('hat Werte in denselben Einheiten wie die Schweizer Datenbank', async () => {
    await loadAllFoods();
    const swiss = findFood(380)?.per100;
    const bls = findFood('bls:F502100')?.per100;
    // Avocado in beiden Quellen: höchstens Faktor drei auseinander, sonst stimmt eine Einheit nicht.
    for (const key of VALUE_KEYS) {
      const [a, b] = [swiss?.[key], bls?.[key]];
      if (a && b && a > 0.1) expect(b / a, key).toBeGreaterThan(1 / 3);
      if (a && b && a > 0.1) expect(b / a, key).toBeLessThan(3);
    }
  });

  it('schlägt bei Gerichten die ganze Portion vor', async () => {
    const foods = await loadAllFoods();
    const ramen = foods.find(({ name }) => name === 'Ramen mit Poulet');
    expect(ramen && defaultGrams(ramen)).toBe(672);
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
