import { CATALOG, COVERS, FAMILY } from './catalog.mjs';

const ranked = (scores) =>
  scores.map((score, index) => ({ score, index })).sort((a, b) => b.score - a.score);
const percent = (value) => `${(value * 100).toFixed(1)} %`;
const CHIPS = 8;

/**
 * Was die App von selbst einträgt, gleiche Regel wie in src/services/deviceRecognition.ts:
 * Von einer Familie zählt die Summe, eingetragen wird nur die wahrscheinlichste Sorte.
 * Was in einem eingetragenen Gericht steckt, fällt weg.
 */
export function pick(order, threshold) {
  const sums = new Map();
  for (const { score, index } of order) {
    if (FAMILY[index] >= 0) sums.set(FAMILY[index], (sums.get(FAMILY[index]) ?? 0) + score);
  }
  const taken = new Set();
  const picked = order.filter(({ score, index }) => {
    if (CATALOG[index].labels.length === 0) return false;
    const family = FAMILY[index];
    if (family < 0) return score >= threshold;
    if (taken.has(family) || sums.get(family) < threshold) return false;
    taken.add(family);
    return true;
  });
  const covered = new Set(picked.flatMap(({ index }) => COVERS.get(CATALOG[index].name) ?? []));
  return picked.filter(({ index }) => !covered.has(CATALOG[index].name));
}

/** Kennzahlen, die dem entsprechen, was man in der App erlebt. */
export function evaluate(samples, scoresOf, threshold = 0.5) {
  let first = 0,
    inFive = 0,
    inChips = 0,
    labelCount = 0,
    chosen = 0,
    right = 0,
    related = 0,
    exact = 0,
    silent = 0;
  for (const { vector, labels } of samples) {
    const order = ranked(scoresOf(vector));
    const has = ({ index }) => labels.includes(index);
    if (has(order[0])) first += 1;
    if (order.slice(0, 5).some(has)) inFive += 1;
    inChips += order.slice(0, CHIPS).filter(has).length;
    labelCount += labels.length;
    const picked = pick(order, threshold);
    chosen += picked.length;
    right += picked.filter(has).length;
    const families = labels.map((label) => FAMILY[label]).filter((family) => family >= 0);
    related += picked.filter((p) => has(p) || families.includes(FAMILY[p.index])).length;
    if (picked.length === 0) silent += 1;
    if (picked.length === labels.length && picked.every(has)) exact += 1;
  }
  const n = samples.length;
  return {
    'Erster Vorschlag stimmt': percent(first / n),
    'Treffer unter den ersten 5': percent(inFive / n),
    [`Zutaten unter den ${CHIPS} Vorschlägen`]: percent(inChips / labelCount),
    'Automatisch Eingetragenes stimmt': percent(right / Math.max(1, chosen)),
    'Eingetragenes stimmt oder ist eine ähnliche Sorte': percent(related / Math.max(1, chosen)),
    'Automatisch gefunden': percent(right / labelCount),
    'Teller ganz richtig ohne Tippen': percent(exact / n),
    'Nichts eingetragen': percent(silent / n),
  };
}
