import { categoryOf } from './foods';
import type { Meal } from './meals';

/** Wasser und Tee, die ohne Mahlzeit eingetragen werden. */
export interface DrinkDay {
  day: string;
  ml: number;
}

export const DRINK_SIZES: readonly (readonly [ml: number, label: string])[] = [
  [100, 'Schluck'],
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

/** Ein Satz zum Stand: wie es der Blume geht und wie viel noch fehlt. */
export function describeDrinking(ml: number, goalMl: number, glassMl: number): string {
  const share = ml / goalMl;
  if (share >= 1) return 'Voll aufgeblüht, dein Ziel ist erreicht.';
  const glasses = Math.ceil((goalMl - ml) / glassMl);
  const left = `noch ${glasses} ${glasses === 1 ? 'Glas' : 'Gläser'}`;
  if (ml === 0) return `Sie hat Durst. Tippe auf die Vase, ${left}.`;
  if (share < 0.25) return `Das tut gut, ${left}.`;
  if (share < 0.5) return `Sie richtet sich auf, ${left}.`;
  if (share < 0.75) return `Sie steht, ${left}.`;
  return `Fast ganz offen, ${left}.`;
}
