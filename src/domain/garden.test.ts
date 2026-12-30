import { expect, it } from 'vitest';
import { findFood, toMealItem } from './foods';
import { sharesByDay, shortages } from './garden';
import type { Meal } from './meals';
import { dailyNeeds } from './needs';

const { targets } = dailyNeeds({
  sex: 'm',
  birthYear: 1997,
  heightCm: 180,
  weightKg: 78,
  activity: 1.5,
  goal: 'halten',
});

const mealOn = (day: string, grams: number): Meal => {
  const almonds = findFood(273);
  if (!almonds) throw new Error('Testdaten fehlen');
  const items = grams ? [toMealItem(almonds, grams)] : [];
  return { id: day + grams, day, eatenAt: 0, title: 'Mandeln', items, status: 'ready' };
};

it('fasst Mahlzeiten pro Tag zusammen und lässt leere Tage weg', () => {
  const days = sharesByDay(
    [mealOn('2026-12-01', 75), mealOn('2026-12-01', 75), mealOn('2026-12-02', 0)],
    targets,
  );
  expect([...days.keys()]).toEqual(['2026-12-01']);
  expect(days.get('2026-12-01')?.Mg).toBeGreaterThan(0.7);
});

it('zählt, welche Nährstoffe wie oft zu kurz kamen', () => {
  const days = sharesByDay([mealOn('2026-12-01', 150), mealOn('2026-12-02', 10)], targets);
  const result = shortages([...days.values()], [], 12);
  expect(result.find(({ label }) => label === 'Vitamin B12')?.days).toBe(2);
  expect(result.find(({ label }) => label === 'Magnesium')?.days).toBe(1);
});
