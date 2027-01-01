import { describe, expect, it } from 'vitest';
import { findFood, toMealItem } from './foods';
import type { Meal } from './meals';
import { dailyNeeds, type Profile } from './needs';
import { isTrainingDay, proteinDay, proteinPerMeal } from './training';

const profile: Profile = {
  sex: 'm',
  birthYear: 1996,
  heightCm: 180,
  weightKg: 80,
  activity: 1.6,
  goal: 'halten',
};
const proteinWith = (changes: Partial<Profile>) =>
  dailyNeeds({ ...profile, ...changes }).targets.protein;
const quark = (id: string, grams: number): Meal => {
  const food = findFood(71);
  if (!food) throw new Error('Testdaten fehlen');
  return {
    id,
    day: '2026-12-31',
    eatenAt: 0,
    title: 'Quark',
    status: 'ready',
    items: [toMealItem(food, grams)],
  };
};

describe('Eiweissziel beim Training', () => {
  it('richtet sich nach dem Trainingsziel', () => {
    expect(proteinWith({})).toBe(128);
    expect(proteinWith({ training: { goal: 'aufbau', days: [] } })).toBe(144);
    expect(proteinWith({ training: { goal: 'abnehmen', days: [] } })).toBe(160);
  });

  it('richtet sich auch bei Sichelzellkrankheit nach dem gewählten Ziel', () => {
    const conditions = { sickleCell: true };
    expect(proteinWith({ conditions })).toBe(96);
    expect(proteinWith({ conditions, training: { goal: 'aufbau', days: [] } })).toBe(144);
    expect(proteinWith({ conditions, training: { goal: 'abnehmen', days: [] } })).toBe(160);
  });

  it('steigt bei einer Nierenkrankheit und unter 18 nicht', () => {
    const training = { goal: 'abnehmen', days: [] } as const;
    for (const changes of [
      { conditions: { kidneys: true } },
      { conditions: { sickleCell: true, kidneys: true } },
      { birthYear: new Date().getFullYear() - 16 },
    ]) {
      expect(proteinWith({ ...changes, training: { ...training, days: [] } })).toBe(
        proteinWith(changes),
      );
    }
  });
});

describe('Eiweiss über den Tag', () => {
  it('bleibt pro Mahlzeit zwischen 20 und 40 g', () => {
    expect(proteinPerMeal(50, 60)).toBe(20);
    expect(proteinPerMeal(80, 144)).toBe(36);
    expect(proteinPerMeal(120, 220)).toBe(40);
  });

  it('zählt, was offen ist, auch mit Präparaten', () => {
    const { eaten, open, mealsLeft, meals } = proteinDay(
      [quark('a', 330), quark('b', 20)],
      144,
      36,
      10,
    );
    expect(eaten + open).toBeCloseTo(144);
    expect(mealsLeft).toBe(Math.ceil(open / 36));
    expect(meals.map(({ id, isEnough }) => [id, isEnough])).toEqual([['a', true]]);
  });

  it('kennt die Trainingstage', () => {
    const friday = new Date(2027, 0, 1);
    expect(isTrainingDay({ goal: 'halten', days: [5] }, friday)).toBe(true);
    expect(isTrainingDay({ goal: 'halten', days: [1] }, friday)).toBe(false);
    expect(isTrainingDay(undefined, friday)).toBe(false);
  });
});
