import { sumItems, type MealItem } from './meals';

/** Ein eigenes Rezept. Die Mengen gelten für alle Portionen zusammen. */
export interface Recipe {
  id: string;
  title: string;
  servings: number;
  items: MealItem[];
  /** Gewürze und anderes ohne Nährwerte, nur zum Lesen. */
  extras?: string[];
  steps?: string;
  photoId?: string;
  createdAt: number;
}

export const MAX_SERVINGS = 24;

/** Zutaten für die gegessenen Portionen. */
export const itemsForServings = ({ items, servings }: Recipe, eaten: number): MealItem[] =>
  items.map((item) => ({
    ...item,
    grams: Math.max(1, Math.round((item.grams * eaten) / servings)),
  }));

export const kcalPerServing = ({ items, servings }: Pick<Recipe, 'items' | 'servings'>) =>
  sumItems(items).kcal / servings;
