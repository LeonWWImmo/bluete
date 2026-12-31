import { describe, expect, it } from 'vitest';
import { BAKES } from '../data/bakes';
import credits from '../data/bakeCredits.json';
import {
  bakedItems,
  ingredientsOf,
  pinterestUrl,
  shoppingOf,
  similarBakes,
  suggestBakes,
} from './baking';
import { reasonToAvoid } from './avoid';
import { sumItems } from './meals';
import { dailyNeeds, type Profile } from './needs';

const profile: Profile = {
  sex: 'w',
  birthYear: 1996,
  heightCm: 168,
  weightKg: 62,
  activity: 1.6,
  goal: 'halten',
};
const { targets } = dailyNeeds(profile);
const bakeOf = (id: string) => {
  const bake = BAKES.find((entry) => entry.id === id);
  if (!bake) throw new Error('Testdaten fehlen');
  return bake;
};

describe('Backideen', () => {
  it('kennen jede Zutat, haben ein Bild mit Quelle und eine vernünftige Stückgrösse', () => {
    for (const bake of BAKES) {
      expect(ingredientsOf(bake), bake.id).toHaveLength(bake.items.length);
      expect(Object.keys(credits), bake.id).toContain(bake.id);
      const { kcal, salt } = sumItems(bakedItems(bake, 1));
      expect(kcal, bake.id).toBeGreaterThan(60);
      expect(kcal, bake.id).toBeLessThan(520);
      expect(salt, bake.id).toBeLessThan(2);
    }
  });

  it('stellen nach oben, was fehlt', () => {
    const [iron] = suggestBakes(['Ca'], targets);
    expect(iron.fills).toContain('Ca');
    const [b12] = suggestBakes(['B12'], targets);
    expect(b12.fills[0]).toBe('B12');
  });

  it('halten sich an Allergien und Ernährung', () => {
    for (const id of ['gluten', 'laktose', 'nuesse', 'ei', 'erdnuss'] as const) {
      const offers = suggestBakes([], targets, { avoided: { avoid: [id] } });
      expect(offers.length, id).toBeGreaterThan(1);
      for (const { bake } of offers) {
        for (const { name } of ingredientsOf(bake)) {
          expect(reasonToAvoid(name, { avoid: [id] }), `${bake.id}: ${name}`).toBeNull();
        }
      }
    }
    const vegan = suggestBakes([], targets, { diet: 'vegan' });
    expect(vegan.length).toBeGreaterThan(3);
    expect(vegan.every(({ bake }) => bake.origin === 'vegan')).toBe(true);
  });

  it('empfehlen Eisen nicht, wenn es bei jemandem nicht zählt', () => {
    const offers = suggestBakes(['Fe'], targets, { neutral: ['Fe'] });
    expect(offers.every(({ delivers }) => delivers.every(({ key }) => key !== 'Fe'))).toBe(true);
  });

  it('ziehen ab, was beim Backen verloren geht', () => {
    const bake = bakeOf('broccolimuffins');
    const raw = sumItems(ingredientsOf(bake));
    const baked = sumItems(bakedItems(bake, bake.pieces));
    expect(baked.C).toBeCloseTo(raw.C * 0.4, 0);
    expect(baked.Mg).toBeCloseTo(raw.Mg, 0);
  });

  it('schreiben eine Einkaufsliste ohne Wasser und Salz', () => {
    const labels = shoppingOf(bakeOf('kuerbisbrot')).map(({ label }) => label);
    expect(labels).toEqual([
      'Dinkelmehl, Vollkorn, Typ 1900',
      'Kürbis',
      'Kürbiskerne',
      'Bäckerhefe',
      'Rapsöl',
    ]);
    expect(shoppingOf(bakeOf('bananenbrot')).map(({ label }) => label)).toContain('Backpulver');
  });

  it('kommen mit genug Auswahl und verschiedenen Bildern', () => {
    expect(BAKES.length).toBeGreaterThanOrEqual(60);
    expect(new Set(BAKES.map(({ id }) => id)).size).toBe(BAKES.length);
  });

  it('schlagen Ähnliches vor, nie dasselbe', () => {
    const offers = suggestBakes([], targets);
    const similar = similarBakes(bakeOf('zimtsterne'), offers, 6);
    expect(similar).toHaveLength(6);
    expect(similar.every(({ bake }) => bake.id !== 'zimtsterne')).toBe(true);
    expect(similar[0].bake.items.some(([id]) => id === 273)).toBe(true);
  });

  it('schreiben nur auf die Liste, was noch fehlt', () => {
    const labels = shoppingOf(bakeOf('bananenbrot'), new Set(['381']));
    expect(labels.map(({ label }) => label)).toEqual(['Banane']);
  });

  it('öffnen die passende Suche auf Pinterest', () => {
    expect(pinterestUrl({ search: 'Rüebli Torte' })).toBe(
      'https://www.pinterest.com/search/pins/?q=R%C3%BCebli%20Torte',
    );
  });
});
