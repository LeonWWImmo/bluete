import { describe, expect, it } from 'vitest';
import { itemsFromIds } from './foods';
import { earnedGuests, gardenStats, GUESTS, nextGuest } from './guests';
import type { Meal } from './meals';
import { dailyNeeds } from './needs';
import { mapValues, type ValueKey } from './nutrients';
import { lightOf, plantOf, plantsOf, seasonOf, treeLevel } from './plants';

const { targets } = dailyNeeds({
  sex: 'w',
  birthYear: 1998,
  heightCm: 168,
  weightKg: 62,
  activity: 1.5,
  goal: 'halten',
});
const mealOn = (day: string, items: readonly (readonly [number, number])[]): Meal => ({
  id: day,
  day,
  eatenAt: 0,
  title: 'Test',
  items: itemsFromIds(items.map(([foodId, grams]) => ({ foodId, grams }))),
  status: 'ready',
});
const shares = (value: number, extra: Partial<Record<ValueKey, number>> = {}) =>
  mapValues((key) => extra[key] ?? value);

describe('Pflanzen', () => {
  it('wachsen mit der Abdeckung, nicht mit den Kalorien', () => {
    const stages = [0.1, 0.3, 0.6, 1].map((value) => plantOf('x', shares(value)).stage);
    expect(stages).toEqual([0, 1, 2, 3]);
    expect(plantOf('x', shares(1, { kcal: 0.4 })).stage).toBe(3);
    expect(plantOf('x', shares(1, { D: 0 })).stage).toBe(3);
  });

  it('zeigen, wovon es besonders viel gab', () => {
    expect(plantOf('x', shares(0.5, { Ca: 1.4 })).nutrient).toBe('Ca');
    expect(plantOf('x', shares(0.5, { Fe: 3, Ca: 1.4 }), ['Fe']).nutrient).toBe('Ca');
    expect(plantOf('x', shares(0.2, { Fe: 0 }), ['Fe']).lacking).not.toContain('Fe');
  });

  it('gibt es nur für Tage mit Einträgen', () => {
    const meals = [mealOn('2027-01-01', [[1005, 300]]), mealOn('2027-01-02', [])];
    expect(plantsOf(meals, targets).map(({ day }) => day)).toEqual(['2027-01-01']);
  });
});

describe('Garten im Jahr', () => {
  it('kennt Jahreszeit und Tageslicht', () => {
    expect([0, 2, 4, 5, 8, 11].map(seasonOf)).toEqual([
      'winter',
      'fruehling',
      'fruehling',
      'sommer',
      'herbst',
      'winter',
    ]);
    expect(lightOf(17, 'winter')).toBe('abend');
    expect(lightOf(17, 'sommer')).toBe('tag');
    expect(lightOf(3, 'sommer')).toBe('nacht');
  });

  it('lässt den Baum nie schrumpfen', () => {
    const levels = Array.from({ length: 400 }, (_, days) => treeLevel(days));
    expect(levels).toEqual([...levels].sort((a, b) => a - b));
    expect(levels[0]).toBe(0);
    expect(levels[399]).toBe(9);
  });
});

describe('Tiere', () => {
  const meals = [1005, 360, 1002, 381, 395].map((foodId, index) =>
    mealOn(`2027-01-0${index + 1}`, [
      [foodId, 300],
      [271, 30],
    ]),
  );
  const drinks = ['2027-01-01', '2027-01-02', '2027-01-03'].map((day) => ({ day, ml: 1600 }));
  const stats = gardenStats(meals, drinks, { targets, drinkMl: 1500 });

  it('zählen, was gegessen und getrunken wurde', () => {
    expect(stats).toMatchObject({ days: 5, kinds: 5, drinkDays: 3, nutDays: 5, vegetableDays: 3 });
    expect(earnedGuests(stats)).toEqual(
      expect.arrayContaining(['schnecke', 'marienkaefer', 'biene', 'frosch', 'eichhoernchen']),
    );
    expect(earnedGuests(stats)).not.toContain('eule');
  });

  it('als Nächstes kommt, wer am nächsten dran ist', () => {
    const here = new Set(earnedGuests(stats));
    const next = nextGuest(stats, here);
    expect(next && here.has(next.id)).toBe(false);
    expect(nextGuest(stats, new Set(GUESTS.map(({ id }) => id)))).toBeUndefined();
  });
});
