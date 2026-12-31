/** Liest eine getippte Zahl, mit Komma oder Punkt. `null`, wenn es keine ist. */
export function parseNumber(text: string): number | null {
  const cleaned = text
    .trim()
    .replace(/['’\s]/g, '')
    .replace(',', '.');
  if (cleaned === '') return null;
  const value = Number(cleaned);
  return Number.isFinite(value) && value >= 0 ? value : null;
}
