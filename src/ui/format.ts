const whole = new Intl.NumberFormat('de-CH', { maximumFractionDigits: 0 });
const precise = new Intl.NumberFormat('de-CH', { maximumFractionDigits: 1 });

export const formatNumber = (value: number) => (value < 10 ? precise : whole).format(value);
export const formatPercent = (share: number) => `${Math.round(share * 100)} %`;

/** "Calcium, Zink und Jod" */
export const formatList = (words: readonly string[]) =>
  new Intl.ListFormat('de-CH', { type: 'conjunction' }).format(words);
