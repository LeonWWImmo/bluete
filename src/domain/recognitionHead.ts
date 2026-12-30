import type { FoodId } from './meals';

/**
 * Letzte Schicht der Fotoerkennung: macht aus dem Bildvektor Wahrscheinlichkeiten pro Begriff.
 * Trainiert und gemessen wird sie mit scripts/erkennung.
 */
export interface HeadEntry {
  name: string;
  items: readonly (readonly [foodId: FoodId, grams: number])[];
  scale: number;
  bias: number;
  /** Sorten mit gleicher Nummer sehen auf einem Foto fast gleich aus, etwa Weiss- und Ruchbrot. */
  family?: number;
  /** Nur aus einer Beschreibung gelernt, ohne Fotos: wird vorgeschlagen, aber nie eingetragen. */
  onlySuggest?: boolean;
  /** Begriffe, die in diesem Gericht schon stecken, etwa Reis in der Poke Bowl. */
  covers?: readonly string[];
}

export interface Scored {
  entry: HeadEntry;
  probability: number;
}

/** `weights` enthält pro Begriff eine Zeile in der Länge des Bildvektors. */
export function scoreEntries(
  embedding: Float32Array,
  entries: readonly HeadEntry[],
  weights: Int8Array,
): Scored[] {
  return entries
    .map((entry, row) => {
      const offset = row * embedding.length;
      const sum = embedding.reduce((total, value, i) => total + value * weights[offset + i], 0);
      return { entry, probability: 1 / (1 + Math.exp(-(sum * entry.scale + entry.bias))) };
    })
    .sort((a, b) => b.probability - a.probability);
}

/**
 * Was sicher genug ist, um es gleich einzutragen. Von ähnlichen Sorten zählt die Summe, eingetragen
 * wird nur die wahrscheinlichste: Dass Brot auf dem Teller liegt, ist auch dann klar, wenn sich
 * Weiss- und Ruchbrot die Wahrscheinlichkeit teilen. Was in einem Gericht schon steckt, fällt weg.
 */
export function likelyEntries(scored: readonly Scored[], threshold: number): Set<HeadEntry> {
  const sums = new Map<number, number>();
  for (const { entry, probability } of scored) {
    if (entry.family === undefined) continue;
    sums.set(entry.family, (sums.get(entry.family) ?? 0) + probability);
  }
  const taken = new Set<number>();
  const likely = new Set<HeadEntry>();
  for (const { entry, probability } of scored) {
    const { family } = entry;
    if (entry.onlySuggest) continue;
    const certainty = family === undefined ? probability : (sums.get(family) ?? 0);
    if (certainty < threshold || (family !== undefined && taken.has(family))) continue;
    if (family !== undefined) taken.add(family);
    likely.add(entry);
  }
  const covered = new Set([...likely].flatMap(({ covers = [] }) => covers));
  return new Set([...likely].filter(({ name }) => !covered.has(name)));
}
