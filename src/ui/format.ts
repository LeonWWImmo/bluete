const whole = new Intl.NumberFormat('de-CH', { maximumFractionDigits: 0 });
const precise = new Intl.NumberFormat('de-CH', { maximumFractionDigits: 1 });

const exact = new Intl.NumberFormat('de-CH', { maximumFractionDigits: 3 });
const threeDigits = new Intl.NumberFormat('de-CH', { maximumSignificantDigits: 3 });

/** Laborwerte erscheinen so genau, wie sie eingegeben wurden. */
export const formatMeasured = (value: number) => exact.format(value);
/** Umgerechnete Grenzen und Verlaufswerte, gerundet auf drei Stellen. */
export const formatRounded = (value: number) => threeDigits.format(value);

export const formatNumber = (value: number) => (value < 10 ? precise : whole).format(value);
/** Zahl aus einem Eingabefeld, mit Komma oder Punkt. `null`, wenn es keine positive Zahl ist. */
export function parseDecimal(text: string): number | null {
  const normalized = text
    .trim()
    .replace(/['’\s]/g, '')
    .replace(',', '.');
  return /^\d+(\.\d*)?$|^\.\d+$/.test(normalized) ? Number(normalized) : null;
}

export const formatPercent = (share: number) => `${Math.round(share * 100)}\u00a0%`;

/** "Calcium, Zink und Jod" */
export const formatList = (words: readonly string[]) =>
  new Intl.ListFormat('de-CH', { type: 'conjunction' }).format(words);
