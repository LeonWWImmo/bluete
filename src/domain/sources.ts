import { defaultGrams, findFood, splitName } from './foods';
import type { FoodId } from './meals';
import type { ValueKey } from './nutrients';

type Source = number | readonly [id: number, grams: number];

/** Von Hand gewählt: alltagstauglich, tierisch und pflanzlich gemischt. Mengen sind Portionen. */
const SOURCES: Partial<Record<ValueKey, readonly Source[]>> = {
  protein: [13276, [71, 200], 1060, 13437],
  fiber: [1060, [198, 60], 824, 390],
  C: [360, 395, 1021, 405],
  D: [13354, 13976, 1070, 1037],
  B12: [13354, 13297, 1070, [530, 40]],
  B9: [1059, 1025, 1021, [271, 30]],
  A: [355, 14262, 1025, 1070],
  B6: [13354, 381, 14259, 274],
  Ca: [[530, 40], [52, 180], 14120, 1005],
  Mg: [276, [198, 60], 273, 1060],
  Fe: [1060, 276, 13297, 13437],
  Zn: [13297, 276, [530, 40], [198, 60]],
  K: [14259, 1060, 1025, 381],
  I: [13350, [14077, 100], 1070],
  E: [281, 273, [600, 10], 360],
  B1: [13283, 281, [198, 60], 1060],
  B2: [[52, 180], 1037, 1070, 273],
  B3: [13276, 13354, 282],
  B5: [1037, 1070, 13276, [380, 80]],
  Se: [[279, 8], 418, 1070, 1063],
  ala: [[277, 15], 271, [600, 10]],
  omega3: [13354, 413, 13976],
};

export interface FoodSource {
  id: FoodId;
  name: string;
  grams: number;
  amount: number;
}

/** Gute Quellen mit üblicher Portion, die ergiebigste zuerst. */
export const sourcesOf = (key: ValueKey): FoodSource[] =>
  (SOURCES[key] ?? [])
    .flatMap((source) => {
      const [id, ownGrams] = typeof source === 'number' ? [source] : source;
      const food = findFood(id);
      const per100 = food?.per100[key];
      if (!food || !per100) return [];
      const grams = ownGrams ?? defaultGrams(food);
      return [{ id, name: splitName(food.name).name, grams, amount: (per100 * grams) / 100 }];
    })
    .sort((a, b) => b.amount - a.amount);
