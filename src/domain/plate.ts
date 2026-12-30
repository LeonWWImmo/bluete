import { titleFromItems, type MealItem } from './meals';

/** Ein erkannter Begriff mit seinen Zutaten. */
export interface PlatePart {
  name: string;
  items: MealItem[];
  /** Sorten mit gleicher Nummer ersetzen einander, etwa Weiss- und Ruchbrot. */
  family?: number;
  /** Begriffe, die in diesem Gericht schon stecken. */
  covers?: readonly string[];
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

/**
 * Schaltet einen Begriff an oder aus. Eine ähnliche Sorte wird dabei ausgetauscht, und was im Gericht
 * schon steckt, zählt nicht doppelt.
 */
export function togglePart(
  plate: readonly MealItem[],
  part: PlatePart,
  parts: readonly PlatePart[],
): MealItem[] {
  if (isOnPlate(plate, part)) return removePart(plate, part);
  const replaced = parts.filter(
    (other) =>
      isOnPlate(plate, other) &&
      ((part.family !== undefined && other.family === part.family) ||
        part.covers?.includes(other.name)),
  );
  return addPart(replaced.reduce<MealItem[]>(removePart, [...plate]), part);
}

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
