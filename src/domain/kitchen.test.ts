import { describe, expect, it } from 'vitest';
import { BAKES } from '../data/bakes';
import { groupByAisle, placeOf } from './aisles';
import { shoppingOf } from './baking';
import { formatCountdown, minutesIn, splitSteps } from './cooking';

describe('Kochen', () => {
  it('findet die Zeit in einem Schritt', () => {
    expect(minutesIn('Rund 50 Minuten backen.')).toBe(50);
    expect(minutesIn('50 bis 60 Minuten backen')).toBe(50);
    expect(minutesIn('Zugedeckt gut 1 Stunde aufgehen lassen')).toBe(60);
    expect(minutesIn('1,5 Stunden kühl stellen')).toBe(90);
    expect(minutesIn('Bake 12 min.')).toBe(12);
    expect(minutesIn('Ofen auf 180 °C vorheizen')).toBeNull();
    expect(minutesIn('30 Sekunden ziehen lassen')).toBeNull();
    expect(minutesIn('12 Stunden einweichen')).toBeNull();
  });

  it('teilt eine Zubereitung in Schritte', () => {
    expect(splitSteps('1. Rühren.\n\n2) Backen.')).toEqual(['Rühren.', 'Backen.']);
    expect(splitSteps('')).toEqual([]);
    const long =
      'Den Ofen auf 180 Grad vorheizen und ein Blech belegen. Mehl und Zucker mischen. Eier dazugeben und alles glatt rühren. In die Form füllen und backen. Auskühlen lassen und mit Puderzucker bestreuen.';
    expect(splitSteps(long)).toHaveLength(3);
  });

  it('zeigt die Restzeit', () => {
    expect(formatCountdown(65_000)).toBe('1:05');
    expect(formatCountdown(3_600_000)).toBe('1:00:00');
    expect(formatCountdown(-5)).toBe('0:00');
  });
});

describe('Abteilungen', () => {
  it.each([
    ['Banane', 'frisch'],
    ['Erdbeere', 'frisch'],
    ['Kürbiskerne', 'snack'],
    ['Kürbis', 'frisch'],
    ['Erdnussbutter', 'snack'],
    ['Kokosnussmilch', 'vorrat'],
    ['Tomatenpüree', 'vorrat'],
    ['Tomate', 'frisch'],
    ['Buttermilch', 'kuehl'],
    ['Käsereibutter', 'kuehl'],
    ['Hühnerei', 'kuehl'],
    ['Eier', 'kuehl'],
    ['Reis', 'vorrat'],
    ['Eistee', 'trinken'],
    ['Mineralwasser', 'trinken'],
    ['Wassermelone', 'frisch'],
    ['Zuckermais', 'frisch'],
    ['Zuckerschoten', 'frisch'],
    ['Käse in Salzlake', 'kuehl'],
    ['Knoblauch', 'frisch'],
    ['Dinkelmehl', 'brot'],
    ['Lachs', 'fleisch'],
    ['WC-Papier', 'rest'],
  ])('%s liegt bei %s', (label, aisle) => {
    expect(placeOf(label).aisle).toBe(aisle);
  });

  it('zeigen das richtige Bild', () => {
    expect(placeOf('Spinat oder Mangold').sign).toBe('🥬');
    expect(placeOf('Knoblauch').sign).toBe('🧄');
    expect(placeOf('Mango').sign).toBe('🥭');
  });

  it('kennen jede Zutat der Backideen', () => {
    const unknown = BAKES.flatMap((bake) => shoppingOf(bake).map(({ label }) => label)).filter(
      (label) => placeOf(label).aisle === 'rest',
    );
    expect([...new Set(unknown)]).toEqual([]);
  });

  it('lassen leere weg und behalten die Reihenfolge des Ladens', () => {
    const item = (label: string, addedAt: number) => ({ id: label, label, done: false, addedAt });
    const groups = groupByAisle([item('Cola', 1), item('Milch', 2), item('Apfel', 3)]);
    expect(groups.map(({ id }) => id)).toEqual(['frisch', 'kuehl', 'trinken']);
  });
});
