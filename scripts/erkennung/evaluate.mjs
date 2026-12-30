const ranked = (scores) =>
  scores.map((score, index) => ({ score, index })).sort((a, b) => b.score - a.score);
const percent = (value) => `${(value * 100).toFixed(1)} %`;
const CHIPS = 8;

/** Kennzahlen, die dem entsprechen, was man in der App erlebt. */
export function evaluate(samples, scoresOf, threshold = 0.5) {
  let first = 0,
    inFive = 0,
    inChips = 0,
    labelCount = 0,
    chosen = 0,
    right = 0,
    exact = 0,
    silent = 0;
  for (const { vector, labels } of samples) {
    const order = ranked(scoresOf(vector));
    const has = ({ index }) => labels.includes(index);
    if (has(order[0])) first += 1;
    if (order.slice(0, 5).some(has)) inFive += 1;
    inChips += order.slice(0, CHIPS).filter(has).length;
    labelCount += labels.length;
    const picked = order.filter(({ score }) => score >= threshold);
    chosen += picked.length;
    right += picked.filter(has).length;
    if (picked.length === 0) silent += 1;
    if (picked.length === labels.length && picked.every(has)) exact += 1;
  }
  const n = samples.length;
  return {
    'Erster Vorschlag stimmt': percent(first / n),
    'Treffer unter den ersten 5': percent(inFive / n),
    [`Zutaten unter den ${CHIPS} Vorschlägen`]: percent(inChips / labelCount),
    'Automatisch Eingetragenes stimmt': percent(right / Math.max(1, chosen)),
    'Automatisch gefunden': percent(right / labelCount),
    'Teller ganz richtig ohne Tippen': percent(exact / n),
    'Nichts eingetragen': percent(silent / n),
  };
}
