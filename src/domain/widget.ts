import { shareOf } from './meals';
import { NUTRIENTS, type NutrientTotals } from './nutrients';

/** Was die Widgets auf dem Startbildschirm zeigen. Mehr verlässt die App nicht. */
export interface WidgetDay {
  day: string;
  totals: NutrientTotals;
  targets: NutrientTotals;
  /** Nur wer trainiert, sieht im Widget auch das Eiweiss. */
  showsProtein: boolean;
}

const percent = (share: number) => Math.max(0, Math.round(share * 100));

/**
 * Tageswerte als Teil einer Adresse. Gelesen in android/…/Day.java und src/widget/bluete.js.
 * d: Tag, s: Blätter in der Reihenfolge von NUTRIENTS, e: Energie in %, o: offene kcal,
 * p und z: Eiweiss gegessen und Ziel in g.
 */
export const widgetQuery = ({ day, totals, targets, showsProtein }: WidgetDay): string =>
  [
    'v=1',
    `d=${day}`,
    `s=${NUTRIENTS.map(({ key }) => Math.min(100, percent(shareOf(totals, targets, key)))).join(',')}`,
    `e=${percent(shareOf(totals, targets, 'kcal'))}`,
    `o=${Math.round(targets.kcal - totals.kcal)}`,
    `p=${Math.round(totals.protein)}`,
    `z=${showsProtein ? Math.round(targets.protein) : 0}`,
  ].join('&');

const ANDROID_PACKAGE = 'io.github.leonwwimmo.bluete.widget';
export const SCRIPT_NAME = 'Bluete';

/** Fehlt die Zusatz-App, landet Chrome bei `fallback` statt im Play Store. */
export const androidWidgetUrl = (query: string, fallback: string) =>
  `intent://widget/?${query}#Intent;scheme=bluete;package=${ANDROID_PACKAGE};` +
  `S.browser_fallback_url=${encodeURIComponent(fallback)};end`;

export const iphoneWidgetUrl = (query: string) => `scriptable:///run/${SCRIPT_NAME}?${query}`;
