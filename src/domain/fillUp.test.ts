import { describe, expect, it } from 'vitest';
import { fillUp } from './fillUp';
import { totalsOfDay } from './health';
import { addTotals, emptyTotals, sumItems, type Meal } from './meals';
import { itemsFromIds } from './foods';
import { dailyNeeds } from './needs';
import { THEMES } from './themes';

const { targets } = dailyNeeds(
  { sex: 'w', birthYear: 1996, heightCm: 168, weightKg: 62, activity: 1.6, goal: 'halten' },
  new Date(2026, 11, 30),
);
const keysOf = (kind: 'hormon' | 'koerper') =>
  THEMES.filter((theme) => theme.kind === kind).map(({ roles }) => roles.map(([key]) => key));
const lunch: Meal = {
  id: 'a',
  day: '2026-12-30',
  eatenAt: 0,
  title: 'Teigwaren',
  items: itemsFromIds([{ foodId: 1063, grams: 250 }]),
  status: 'ready',
};
const eaten = totalsOfDay([lunch], [], '2026-12-30');

describe('Auffüllen', () => {
  it.each(['hormon', 'koerper'] as const)('bringt %s deutlich näher an 100 %', (kind) => {
    const { offers, before, after } = fillUp(keysOf(kind), eaten, targets, { limit: 4 });
    expect(offers.length).toBeGreaterThan(1);
    expect(new Set(offers.map(({ group }) => group)).size).toBe(offers.length);
    expect(after).toBeGreaterThan(before + 0.2);
    expect(after).toBeLessThanOrEqual(1);
  });

  it('füllt jedes einzelne Thema und nennt nur, was noch offen war', () => {
    for (const { id, roles } of THEMES) {
      const keys = roles.map(([key]) => key);
      const { offers, before, after } = fillUp([keys], eaten, targets);
      expect(after, id).toBeGreaterThan(before);
      expect(
        offers.every(({ delivers }) => delivers.every(({ key }) => keys.includes(key))),
        id,
      ).toBe(true);
    }
  });

  it('nennt weitere Möglichkeiten mit ihrer eigenen Wirkung', () => {
    const { offers, others, before } = fillUp(keysOf('koerper'), eaten, targets, {
      diet: 'vegetarisch',
      neutral: ['Fe'],
    });
    const chosen = offers.map(({ group }) => group.id);
    expect(others.length).toBeGreaterThan(3);
    for (const { group, delivers, after } of others) {
      expect(chosen).not.toContain(group.id);
      expect(['fleisch', 'fisch']).not.toContain(group.origin);
      expect(delivers.map(({ key }) => key)).not.toContain('Fe');
      expect(after, group.id).toBeGreaterThan(before);
      expect(after, group.id).toBeLessThanOrEqual(1);
    }
  });

  it('schlägt nichts vor, wenn alles gedeckt ist', () => {
    const full = { ...targets, salt: 0, sugar: 0, satFat: 0, alcohol: 0 };
    const day = { days: 1, totals: full, coverage: targets };
    expect(fillUp(keysOf('hormon'), day, targets).offers).toEqual([]);
  });

  it('hält sich an Ernährung, Unverträglichkeit und Eisen als Nicht-Lücke', () => {
    const keys = keysOf('koerper');
    const vegan = fillUp(keys, eaten, targets, { diet: 'vegan', limit: 5 });
    expect(vegan.offers.every(({ group }) => group.origin === 'vegan')).toBe(true);
    const { offers, open } = fillUp(keys, eaten, targets, { neutral: ['Fe'], limit: 5 });
    expect(offers.some(({ delivers }) => delivers.some(({ key }) => key === 'Fe'))).toBe(false);
    expect(open).not.toContain('Fe');
    const [first] = offers;
    const without = fillUp(keys, eaten, targets, {
      neutral: ['Fe'],
      avoided: { dislikes: [first.group.label] },
      limit: 5,
    });
    expect(without.offers.map(({ group }) => group.id)).not.toContain(first.group.id);
  });

  it('rechnet auch ohne eine einzige Mahlzeit und bleibt im Rahmen der Kalorien', () => {
    const { offers, before } = fillUp(keysOf('hormon'), null, targets, { limit: 4 });
    const kcal = offers.map(({ item }) => sumItems([item])).reduce(addTotals, emptyTotals()).kcal;
    expect(before).toBeLessThan(0.5);
    expect(kcal).toBeLessThan(targets.kcal * 0.7);
  });
});
