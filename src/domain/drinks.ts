import { categoryOf } from './foods';
import type { Meal } from './meals';

/** Wasser und Tee, die ohne Mahlzeit eingetragen werden. */
export interface DrinkDay {
  day: string;
  ml: number;
}

export const DRINK_SIZES: readonly (readonly [ml: number, label: string])[] = [
  [200, 'Glas'],
  [300, 'Becher'],
  [500, 'Flasche'],
];

/** Getränke aus Mahlzeiten. Alkohol entzieht Wasser und zählt darum nicht. */
export const drinksInMeals = (meals: readonly Meal[]) =>
  meals
    .flatMap(({ items }) => items)
    .filter(({ foodId, drink, per100 }) =>
      drink ? !per100.alcohol : categoryOf(foodId).startsWith('Alkoholfreie Getränke'),
    )
    .reduce((sum, { grams }) => sum + grams, 0);

export const formatLitres = (ml: number) =>
  `${(ml / 1000).toLocaleString('de-CH', { maximumFractionDigits: 1 })} l`;
