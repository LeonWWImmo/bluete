export const NUTRIENTS = [
  { key: 'C', label: 'Vitamin C', unit: 'mg', group: 'vitamin' },
  { key: 'Ca', label: 'Calcium', unit: 'mg', group: 'mineral' },
  { key: 'D', label: 'Vitamin D', unit: 'µg', group: 'vitamin' },
  { key: 'Mg', label: 'Magnesium', unit: 'mg', group: 'mineral' },
  { key: 'B12', label: 'Vitamin B12', unit: 'µg', group: 'vitamin' },
  { key: 'Fe', label: 'Eisen', unit: 'mg', group: 'mineral' },
  { key: 'A', label: 'Vitamin A', unit: 'µg', group: 'vitamin' },
  { key: 'Zn', label: 'Zink', unit: 'mg', group: 'mineral' },
  { key: 'B9', label: 'Folat', unit: 'µg', group: 'vitamin' },
  { key: 'K', label: 'Kalium', unit: 'mg', group: 'mineral' },
  { key: 'B6', label: 'Vitamin B6', unit: 'mg', group: 'vitamin' },
  { key: 'I', label: 'Jod', unit: 'µg', group: 'mineral' },
] as const;

export type NutrientKey = (typeof NUTRIENTS)[number]['key'];
export type MacroKey = 'kcal' | 'protein' | 'carbs' | 'fat' | 'fiber';
export type ValueKey = MacroKey | NutrientKey;

/** Nährwerte pro 100 g. `null` heisst: in der Quelle nicht angegeben. */
export type NutrientValues = Record<ValueKey, number | null>;
/** Aufsummierte Mengen oder Tagesziele. */
export type NutrientTotals = Record<ValueKey, number>;

/** Reihenfolge der Werte in foods.json, siehe scripts/build-foods.mjs. */
export const VALUE_KEYS: readonly ValueKey[] = [
  'kcal',
  'protein',
  'carbs',
  'fat',
  'fiber',
  'C',
  'D',
  'B12',
  'B9',
  'A',
  'B6',
  'Ca',
  'Mg',
  'Fe',
  'Zn',
  'K',
  'I',
];

export function mapValues<T>(create: (key: ValueKey) => T): Record<ValueKey, T> {
  return Object.fromEntries(VALUE_KEYS.map((key) => [key, create(key)])) as Record<ValueKey, T>;
}

export const nutrientByKey = (key: NutrientKey) => {
  const nutrient = NUTRIENTS.find((entry) => entry.key === key);
  if (!nutrient) throw new Error(`Unbekannter Nährstoff: ${key}`);
  return nutrient;
};
