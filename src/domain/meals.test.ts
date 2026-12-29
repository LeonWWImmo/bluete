import { describe, expect, it } from 'vitest';
import {
  emptyTotals,
  itemsWithoutValue,
  scaleItems,
  shareOf,
  sumItems,
  type MealItem,
} from './meals';
import { mapValues } from './nutrients';

const item = (grams: number, values: Partial<MealItem['per100']>): MealItem => ({
  foodId: 1,
  name: 'Test',
  grams,
  per100: { ...mapValues(() => 0), ...values },
});

describe('sumItems', () => {
  it('rechnet Werte pro 100 g auf die Menge um', () => {
    const totals = sumItems([item(150, { kcal: 200, Ca: 80 }), item(50, { kcal: 100 })]);
    expect(totals.kcal).toBe(350);
    expect(totals.Ca).toBe(120);
  });

  it('zählt unbekannte Werte als 0 und macht sie auffindbar', () => {
    const items = [item(100, { I: null }), item(100, { I: 10 })];
    expect(sumItems(items).I).toBe(10);
    expect(itemsWithoutValue(items, 'I')).toHaveLength(1);
  });
});

it('shareOf liefert 0 statt einer Division durch 0', () => {
  expect(shareOf(emptyTotals(), emptyTotals(), 'kcal')).toBe(0);
});

it('scaleItems behält mindestens 1 g', () => {
  expect(scaleItems([item(1, {}), item(100, {})], 0.5).map((entry) => entry.grams)).toEqual([
    1, 50,
  ]);
});
