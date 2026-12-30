/** Die zwölf Nährstoffe der Blüte, in der Reihenfolge der Blätter. */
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
/** Weitere Werte für den Bereich Körper, sie haben kein eigenes Blatt in der Tagesblüte. */
export type BodyKey =
  | 'E'
  | 'B1'
  | 'B2'
  | 'B3'
  | 'B5'
  | 'Se'
  | 'ala'
  | 'omega3'
  | 'satFat'
  | 'sugar'
  | 'salt'
  | 'alcohol';
export type ValueKey = MacroKey | NutrientKey | BodyKey;

/** Nährwerte pro 100 g. `null` heisst: in der Quelle nicht angegeben. */
export type NutrientValues = Record<ValueKey, number | null>;
/** Aufsummierte Mengen oder Tagesziele. */
export type NutrientTotals = Record<ValueKey, number>;

/** Reihenfolge der Werte in foods.json, siehe scripts/build-foods.mjs. */
export const VALUE_KEYS = [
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
  'E',
  'B1',
  'B2',
  'B3',
  'B5',
  'Se',
  'ala',
  'omega3',
  'satFat',
  'sugar',
  'salt',
  'alcohol',
] as const satisfies readonly ValueKey[];

/** Hier zählt eine Obergrenze: Weniger ist gut, mehr nicht. */
export const LIMIT_KEYS: readonly ValueKey[] = ['satFat', 'salt'];

export interface ValueInfo {
  label: string;
  unit: string;
}

const OTHER_INFO: Record<MacroKey | BodyKey, ValueInfo> = {
  kcal: { label: 'Energie', unit: 'kcal' },
  protein: { label: 'Eiweiss', unit: 'g' },
  carbs: { label: 'Kohlenhydrate', unit: 'g' },
  fat: { label: 'Fett', unit: 'g' },
  fiber: { label: 'Ballaststoffe', unit: 'g' },
  E: { label: 'Vitamin E', unit: 'mg' },
  B1: { label: 'Vitamin B1', unit: 'mg' },
  B2: { label: 'Vitamin B2', unit: 'mg' },
  B3: { label: 'Niacin', unit: 'mg' },
  B5: { label: 'Pantothensäure', unit: 'mg' },
  Se: { label: 'Selen', unit: 'µg' },
  ala: { label: 'Omega-3 aus Pflanzen', unit: 'g' },
  omega3: { label: 'Omega-3 aus Fisch', unit: 'mg' },
  satFat: { label: 'Gesättigte Fette', unit: 'g' },
  sugar: { label: 'Zucker', unit: 'g' },
  salt: { label: 'Salz', unit: 'g' },
  alcohol: { label: 'Alkohol', unit: 'g' },
};

export const VALUE_INFO: Record<ValueKey, ValueInfo> = {
  ...OTHER_INFO,
  ...(Object.fromEntries(NUTRIENTS.map(({ key, label, unit }) => [key, { label, unit }])) as Record<
    NutrientKey,
    ValueInfo
  >),
};

export function mapValues<T>(create: (key: ValueKey) => T): Record<ValueKey, T> {
  return Object.fromEntries(VALUE_KEYS.map((key) => [key, create(key)])) as Record<ValueKey, T>;
}

/** Ergänzt Werte, die ein älterer Eintrag noch nicht kannte, aus einer zweiten Quelle. */
export const completeValues = (
  values: Partial<NutrientValues>,
  fallback?: NutrientValues,
): NutrientValues =>
  mapValues((key) => values[key] ?? (key in values ? null : (fallback?.[key] ?? null)));
