import { titleFromItems, type MealItem } from './meals';

/** Ein erkannter Begriff mit seinen Zutaten. */
export interface PlatePart {
  name: string;
  items: MealItem[];
}

const MAX_NAMES = 3;

/** Angewählt ist ein Begriff, wenn alle seine Zutaten auf dem Teller sind. */
export const isOnPlate = (plate: readonly MealItem[], { items }: PlatePart) =>
  items.every(({ foodId }) => plate.some((item) => item.foodId === foodId));

export const addPart = (plate: readonly MealItem[], { items }: PlatePart): MealItem[] => [
  ...plate,
  ...items.filter(({ foodId }) => !plate.some((item) => item.foodId === foodId)),
];

export const removePart = (plate: readonly MealItem[], { items }: PlatePart): MealItem[] =>
  plate.filter(({ foodId }) => !items.some((item) => item.foodId === foodId));

/** "Lachs, Kartoffeln und Broccoli": aus den angewählten Begriffen, sonst aus den Zutaten. */
export function plateTitle(plate: readonly MealItem[], parts: readonly PlatePart[]): string {
  const chosen = parts.filter((part) => isOnPlate(plate, part));
  // "Teigwaren" steckt schon in "Spaghetti Bolognese".
  const names = chosen
    .filter(
      (part) =>
        !chosen.some(
          (other) => other.items.length > part.items.length && isOnPlate(other.items, part),
        ),
    )
    .slice(0, MAX_NAMES)
    .map(({ name }) => name);
  if (names.length === 0) return titleFromItems(plate);
  return new Intl.ListFormat('de-CH', { type: 'conjunction' }).format(names);
}
