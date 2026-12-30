import { describe, expect, it } from 'vitest';
import { likelyEntries, scoreEntries, type HeadEntry } from './recognitionHead';

const entry = (name: string, family?: number): HeadEntry => ({
  name,
  items: [],
  scale: 0.1,
  bias: 0,
  family,
});
const scored = (...rows: [HeadEntry, number][]) =>
  rows.map(([e, probability]) => ({ entry: e, probability }));
const names = (entries: Set<HeadEntry>) => [...entries].map(({ name }) => name);

describe('Letzte Schicht der Fotoerkennung', () => {
  it('rechnet mit der Zeile des Begriffs und sortiert', () => {
    const entries = [entry('Reis'), entry('Brot')];
    const result = scoreEntries(new Float32Array([1, 0]), entries, new Int8Array([-20, 9, 20, 9]));
    expect(result.map(({ entry: { name } }) => name)).toEqual(['Brot', 'Reis']);
    expect(result[0].probability).toBeCloseTo(1 / (1 + Math.exp(-2)));
  });

  it('trägt von ähnlichen Sorten nur die wahrscheinlichste ein', () => {
    const rows = scored(
      [entry('Butter'), 0.6],
      [entry('Ruchbrot', 0), 0.35],
      [entry('Vollkornbrot', 0), 0.3],
      [entry('Käse'), 0.4],
    );
    expect(names(likelyEntries(rows, 0.5))).toEqual(['Butter', 'Ruchbrot']);
  });
});
