import { createMeal, deleteMeal } from '../data/repository';
import type { MealItem } from '../domain/meals';
import { showToast } from '../ui/toastStore';

/** Trägt eine Mahlzeit mit einem Tipp ein und lässt sie wieder zurücknehmen. */
export async function logMeal(title: string, items: MealItem[]): Promise<void> {
  const { id } = await createMeal({ title, items, status: 'ready' });
  showToast({
    text: `${title} eingetragen`,
    action: { label: 'Rückgängig', run: () => void deleteMeal(id) },
  });
}
