import { describe, expect, it } from 'vitest';
import { ageOf, allowedGoals, dailyNeeds, micronutrientTargets, type Profile } from './needs';

const TODAY = new Date(2026, 11, 29);
const profile: Profile = {
  sex: 'm',
  birthYear: 1997,
  birthMonth: 1,
  birthDay: 1,
  heightCm: 180,
  weightKg: 78,
  activity: 1.5,
  goal: 'halten',
};

describe('ageOf', () => {
  const born = { birthYear: 2008, birthMonth: 5, birthDay: 14 };

  it.each([
    [new Date(2026, 11, 31), 18],
    [new Date(2027, 0, 1), 18],
    [new Date(2027, 4, 13), 18],
    [new Date(2027, 4, 14), 19],
  ])('zählt erst am Geburtstag weiter (%s)', (today, age) => {
    expect(ageOf(born, today)).toBe(age);
  });

  it('macht ohne Geburtstag an Neujahr niemanden älter', () => {
    expect(ageOf({ birthYear: 2008 }, new Date(2026, 11, 31))).toBe(18);
    expect(ageOf({ birthYear: 2008 }, new Date(2027, 0, 1))).toBe(18);
  });
});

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

describe('Eisenbedarf bei Frauen', () => {
  const iron = (age: number, phase?: Profile['phase']) =>
    dailyNeeds({ ...profile, sex: 'w', birthYear: 2026 - age, ...(phase && { phase }) }, TODAY)
      .targets.Fe;

  it('richtet sich nach der Periode, ohne Angabe nach dem Alter', () => {
    expect([iron(30), iron(55)]).toEqual([16, 14]);
    expect([iron(30, 'ohne'), iron(53, 'periode'), iron(45, 'danach')]).toEqual([11, 16, 14]);
  });
});

describe('Obergrenzen', () => {
  it('folgen dem Kalorienbedarf und der WHO', () => {
    const { targets } = dailyNeeds(profile, TODAY);
    expect(targets).toMatchObject({ satFat: 29, salt: 5, omega3: 250, Se: 70, E: 8 });
    expect(targets.ala).toBeCloseTo(1.47, 2);
  });
});

describe('micronutrientTargets', () => {
  it('unterscheidet Altersgruppen', () => {
    expect(micronutrientTargets('m', 16, 'ohne').Ca).toBe(1200);
    expect(micronutrientTargets('w', 55, 'danach').Fe).toBe(14);
    expect(micronutrientTargets('m', 70, 'ohne').A).toBe(800);
  });
});
