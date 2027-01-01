import { describe, expect, it } from 'vitest';
import {
  cookable,
  describePantry,
  describeUntil,
  isSameFood,
  keepsDays,
  matchPantry,
  type PantryItem,
} from './pantry';

const TODAY = '2027-01-01';
const at = (label: string, until = '2027-06-01'): PantryItem => ({
  id: label,
  label,
  until,
  addedAt: 0,
});

describe('Vorrat', () => {
  it.each([
    ['Milch', 'Vollmilch, pasteurisiert', true],
    ['Milch', 'Kokosnussmilch', false],
    ['Milch', 'Milchreis', false],
    ['Eier', 'Hühnerei, ganz, roh', true],
    ['Rüebli', 'Karotte, roh', true],
    ['Mehl', 'Weizenmehl, weiss, Typ 400', true],
    ['Käse', 'Hartkäse', true],
    ['Käse', 'Frischkäse', false],
    ['Feta', 'Käse in Salzlake (Kuhmilch)', true],
    ['Apfel', 'Apfelsaft', false],
    ['Kartoffeln', 'Süsskartoffel, roh', false],
    ['Spaghetti', 'Teigwaren ohne Ei, trocken', true],
    ['Tomaten', 'Tomatenpüree', false],
    ['Butter', 'Erdnussbutter', false],
  ])('%s und %s: %s', (a, b, same) => {
    expect(isSameFood(a, b)).toBe(same);
    expect(isSameFood(b, a)).toBe(same);
  });

  it('schätzt, wie lange etwas hält', () => {
    expect(keepsDays('Pouletbrust')).toBeLessThanOrEqual(2);
    expect(keepsDays('Hackfleisch')).toBe(1);
    expect(keepsDays('Tiefgekühlte Beeren')).toBeGreaterThan(90);
    expect(keepsDays('Beeren')).toBeLessThan(7);
    expect(keepsDays('Reis')).toBeGreaterThan(180);
  });

  it('sagt, wie viel Zeit bleibt', () => {
    expect(describeUntil('2026-12-31', TODAY)).toBe('Datum vorbei');
    expect(describeUntil(TODAY, TODAY)).toBe('nur noch heute');
    expect(describeUntil('2027-01-02', TODAY)).toBe('bis morgen');
    expect(describeUntil('2027-01-11', TODAY)).toBe('noch 10 Tage');
    expect(describeUntil('2027-09-01', TODAY)).toBe('');
    expect(describePantry([at('Reis'), at('Spinat', '2027-01-03')], TODAY)).toBe(
      '2 Sachen, 1 bald aufbrauchen',
    );
  });

  it('zählt Salz und Wasser nicht als fehlend', () => {
    const match = matchPantry(['Speisesalz mit Jod', 'Reis', 'Spinat'], [at('Reis')], TODAY);
    expect(match).toEqual({ have: ['Reis'], missing: ['Spinat'], saves: [] });
  });

  it('schlägt zuerst vor, was etwas vor dem Wegwerfen rettet', () => {
    const pantry = [at('Spinat', '2027-01-02'), at('Linsen'), at('Reis'), at('Eier')];
    const dishes = [
      ['Reis', 'Eier', 'Lauch'],
      ['Spinat', 'Linsen', 'Feta'],
      ['Reis', 'Lachs', 'Feta'],
    ];
    const result = cookable(dishes, (dish) => dish, pantry, TODAY);
    expect(result.map(({ dish }) => dish[0])).toEqual(['Spinat', 'Reis']);
    expect(result[0].saves.map(({ label }) => label)).toEqual(['Spinat']);
  });
});
