import { describe, expect, it } from 'vitest';
import { allowedGoals, dailyNeeds, micronutrientTargets, type Profile } from './needs';

const TODAY = new Date(2026, 11, 29);
const profile: Profile = {
  sex: 'm',
  birthYear: 1997,
  heightCm: 180,
  weightKg: 78,
  activity: 1.5,
  goal: 'halten',
};

describe('dailyNeeds', () => {
  it('rechnet Grundumsatz, Kalorien und Makros', () => {
    const { basalKcal, targets } = dailyNeeds(profile, TODAY);
    expect(basalKcal).toBe(1765);
    expect(targets).toMatchObject({ kcal: 2650, protein: 125, fat: 88, carbs: 340, fiber: 30 });
  });

  it('nutzt für Frauen die eigene Formel und eigene Referenzwerte', () => {
    const { basalKcal, targets } = dailyNeeds({ ...profile, sex: 'w' }, TODAY);
    expect(basalKcal).toBe(1599);
    expect(targets).toMatchObject({ Fe: 16, Mg: 300, C: 95 });
  });

  it('geht beim Abnehmen nie unter den Grundumsatz', () => {
    const { basalKcal, targets } = dailyNeeds(
      { ...profile, activity: 1.2, goal: 'abnehmen' },
      TODAY,
    );
    expect(targets.kcal).toBeGreaterThanOrEqual(basalKcal);
  });

  it('begrenzt das Eiweissziel bei hohem Gewicht', () => {
    expect(dailyNeeds({ ...profile, weightKg: 130 }, TODAY).targets.protein).toBe(130);
  });

  it('ignoriert ein Abnehmziel bei Minderjährigen', () => {
    const teen = { ...profile, birthYear: 2010 };
    expect(allowedGoals(16)).not.toContain('abnehmen');
    expect(dailyNeeds({ ...teen, goal: 'abnehmen' }, TODAY)).toEqual(dailyNeeds(teen, TODAY));
  });
});

describe('micronutrientTargets', () => {
  it('unterscheidet Altersgruppen', () => {
    expect(micronutrientTargets('m', 16).Ca).toBe(1200);
    expect(micronutrientTargets('w', 55).Fe).toBe(14);
    expect(micronutrientTargets('m', 70).A).toBe(800);
  });
});
