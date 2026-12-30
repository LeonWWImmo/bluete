import type { EntityTable } from 'dexie';
import { z } from 'zod';
import { isDayKey } from '../domain/days';
import { AVOIDABLE, type AvoidId } from '../domain/avoid';
import type { DrinkDay } from '../domain/drinks';
import type { Recipe } from '../domain/recipes';
import type { ShoppingItem } from '../domain/shopping';
import type { Weight } from '../domain/weight';
import { FLOWS, SYMPTOMS, type CycleDay, type Flow, type Symptom } from '../domain/cycle';
import type { Meal } from '../domain/meals';
import { MARKERS, type BloodValue, type MarkerId } from '../domain/bloodMarkers';
import type { Profile } from '../domain/needs';
import { THEMES, type ThemeId } from '../domain/themes';
import { VALUE_KEYS } from '../domain/nutrients';
import { SUPPLEMENT_KEYS, type Supplement } from '../domain/supplements';
import { db, upgradeItem } from './db';

const valuesSchema = z.partialRecord(z.enum(VALUE_KEYS), z.number().nullable());
const daySchema = z.string().refine(isDayKey);
const foodIdSchema = z.union([
  z.number(),
  z.templateLiteral(['ean:', z.string()]),
  z.templateLiteral(['bls:', z.string()]),
  z.templateLiteral(['rez:', z.string()]),
]);
const itemsSchema = z.array(
  z.object({
    foodId: foodIdSchema,
    name: z.string(),
    grams: z.number().positive(),
    per100: valuesSchema,
  }),
);

const backupSchema = z.object({
  app: z.literal('bluete'),
  version: z.literal(1),
  profile: z
    .object({
      sex: z.enum(['m', 'w']),
      birthYear: z.number(),
      heightCm: z.number(),
      weightKg: z.number(),
      activity: z.number(),
      goal: z.enum(['abnehmen', 'halten', 'zunehmen']),
      phase: z.enum(['periode', 'ohne', 'danach']).optional(),
      diet: z.enum(['alles', 'vegetarisch', 'vegan']).optional(),
      focus: z.enum(THEMES.map(({ id }) => id) as [ThemeId, ...ThemeId[]]).optional(),
      hiddenIdeas: z.array(z.string()).optional(),
      conditions: z
        .object({
          sickleCell: z.enum(['traeger', 'ss', 'sc', 'unbekannt']).optional(),
          ironOverload: z.boolean().optional(),
          kidneys: z.boolean().optional(),
          drinkMl: z.number().positive().optional(),
        })
        .optional(),
      kcalAdjust: z.number().optional(),
      avoid: z.array(z.enum(AVOIDABLE.map(([id]) => id) as [AvoidId, ...AvoidId[]])).optional(),
      dislikes: z.array(z.string()).optional(),
    })
    .nullable(),
  meals: z.array(
    z.object({
      id: z.string(),
      day: daySchema,
      eatenAt: z.number(),
      title: z.string(),
      status: z.enum(['review', 'ready']),
      items: itemsSchema,
    }),
  ),
  // Sicherungen von früher kennen die folgenden Teile noch nicht.
  bloodValues: z
    .array(
      z.object({
        id: z.string(),
        marker: z.enum(MARKERS.map(({ id }) => id) as [MarkerId, ...MarkerId[]]),
        day: daySchema,
        value: z.number(),
        unit: z.string(),
        labMin: z.number().optional(),
        labMax: z.number().optional(),
      }),
    )
    .default([]),
  supplements: z
    .array(
      z.object({
        id: z.string(),
        key: z.enum(SUPPLEMENT_KEYS),
        amount: z.number().positive(),
        from: daySchema,
        to: daySchema.optional(),
      }),
    )
    .default([]),
  cycleDays: z
    .array(
      z.object({
        day: daySchema,
        flow: z.enum(FLOWS.map(([id]) => id) as [Flow, ...Flow[]]).optional(),
        symptoms: z.array(z.enum(SYMPTOMS.map(([id]) => id) as [Symptom, ...Symptom[]])),
      }),
    )
    .default([]),
  recipes: z
    .array(
      z.object({
        id: z.string(),
        title: z.string(),
        servings: z.number().positive(),
        items: itemsSchema,
        extras: z.array(z.string()).optional(),
        steps: z.string().optional(),
        createdAt: z.number(),
      }),
    )
    .default([]),
  shopping: z
    .array(
      z.object({
        id: z.string(),
        label: z.string(),
        note: z.string().optional(),
        done: z.boolean(),
        addedAt: z.number(),
      }),
    )
    .default([]),
  weights: z.array(z.object({ day: daySchema, kg: z.number().positive() })).default([]),
  drinks: z.array(z.object({ day: daySchema, ml: z.number().positive() })).default([]),
});

/** Tabellen, die unverändert mitgesichert werden. */
const PLAIN_TABLES = [
  'bloodValues',
  'supplements',
  'cycleDays',
  'shopping',
  'weights',
  'drinks',
] as const;

/** Sichert alles ausser den Fotos. Die bleiben auf dem Gerät, sie wären zu gross. */
export async function exportBackup(): Promise<Blob> {
  const [profile, meals, recipes, ...plain] = await Promise.all([
    db.profile.get('me'),
    db.meals.where('status').anyOf('review', 'ready').toArray(),
    db.recipes.toArray(),
    ...PLAIN_TABLES.map((name) => db.table(name).toArray()),
  ]);
  const data = backupSchema.parse({
    app: 'bluete',
    version: 1,
    profile: profile ?? null,
    meals,
    recipes,
    ...Object.fromEntries(PLAIN_TABLES.map((name, index) => [name, plain[index]])),
  });
  return new Blob([JSON.stringify(data)], { type: 'application/json' });
}

async function addMissing<T extends object, K extends keyof T>(
  table: EntityTable<T, K>,
  key: K,
  entries: readonly T[],
): Promise<number> {
  const existing = new Set<unknown>(await table.toCollection().primaryKeys());
  const missing = entries.filter((entry) => !existing.has(entry[key]));
  await table.bulkAdd(missing);
  return missing.length;
}

/** Ergänzt fehlende Einträge und zählt sie. Vorhandene bleiben unverändert. */
export async function importBackup(text: string): Promise<number> {
  const { profile, ...data } = backupSchema.parse(JSON.parse(text));
  const upgrade = <T extends Meal | Recipe>(entries: readonly T[]) =>
    entries.map((entry) => ({ ...entry, items: entry.items.map(upgradeItem) }));
  return db.transaction(
    'rw',
    [db.profile, db.meals, db.recipes, ...PLAIN_TABLES.map((name) => db.table(name))],
    async () => {
      if (profile && !(await db.profile.get('me'))) {
        await db.profile.put({ ...(profile as Profile), id: 'me' });
      }
      const counts = [
        await addMissing<Meal, 'id'>(db.meals, 'id', upgrade(data.meals as Meal[])),
        await addMissing<Recipe, 'id'>(db.recipes, 'id', upgrade(data.recipes as Recipe[])),
        await addMissing<BloodValue, 'id'>(db.bloodValues, 'id', data.bloodValues as BloodValue[]),
        await addMissing<Supplement, 'id'>(db.supplements, 'id', data.supplements as Supplement[]),
        await addMissing<CycleDay, 'day'>(db.cycleDays, 'day', data.cycleDays as CycleDay[]),
        await addMissing<ShoppingItem, 'id'>(db.shopping, 'id', data.shopping as ShoppingItem[]),
        await addMissing<Weight, 'day'>(db.weights, 'day', data.weights),
        await addMissing<DrinkDay, 'day'>(db.drinks, 'day', data.drinks),
      ];
      return counts.reduce((sum, count) => sum + count, 0);
    },
  );
}
