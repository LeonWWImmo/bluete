import type { EntityTable } from 'dexie';
import { z } from 'zod';
import { isDayKey } from '../domain/days';
import type { Meal } from '../domain/meals';
import { MARKERS, type BloodValue, type MarkerId } from '../domain/bloodMarkers';
import type { Profile } from '../domain/needs';
import { VALUE_KEYS } from '../domain/nutrients';
import { SUPPLEMENT_KEYS, type Supplement } from '../domain/supplements';
import { db, upgradeItem } from './db';

const valuesSchema = z.partialRecord(z.enum(VALUE_KEYS), z.number().nullable());
const daySchema = z.string().refine(isDayKey);
const foodIdSchema = z.union([z.number(), z.templateLiteral(['ean:', z.string()])]);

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
    })
    .nullable(),
  meals: z.array(
    z.object({
      id: z.string(),
      day: daySchema,
      eatenAt: z.number(),
      title: z.string(),
      status: z.enum(['review', 'ready']),
      items: z.array(
        z.object({
          foodId: foodIdSchema,
          name: z.string(),
          grams: z.number().positive(),
          per100: valuesSchema,
        }),
      ),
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
});

/** Sichert alles ausser den Fotos. Die bleiben auf dem Gerät, sie wären zu gross. */
export async function exportBackup(): Promise<Blob> {
  const [profile, meals, bloodValues, supplements] = await Promise.all([
    db.profile.get('me'),
    db.meals.where('status').anyOf('review', 'ready').toArray(),
    db.bloodValues.toArray(),
    db.supplements.toArray(),
  ]);
  const data = backupSchema.parse({
    app: 'bluete',
    version: 1,
    profile: profile ?? null,
    meals,
    bloodValues,
    supplements,
  });
  return new Blob([JSON.stringify(data)], { type: 'application/json' });
}

async function addMissing<T extends { id: string }>(
  table: EntityTable<T, 'id'>,
  entries: readonly T[],
): Promise<number> {
  const existing = new Set<unknown>(await table.toCollection().primaryKeys());
  const missing = entries.filter(({ id }) => !existing.has(id));
  await table.bulkAdd(missing);
  return missing.length;
}

/** Ergänzt fehlende Einträge und zählt sie. Vorhandene bleiben unverändert. */
export async function importBackup(text: string): Promise<number> {
  const { profile, meals, bloodValues, supplements } = backupSchema.parse(JSON.parse(text));
  const upgraded = (meals as Meal[]).map((meal) => ({
    ...meal,
    items: meal.items.map(upgradeItem),
  }));
  return db.transaction('rw', db.meals, db.profile, db.bloodValues, db.supplements, async () => {
    if (profile && !(await db.profile.get('me'))) {
      await db.profile.put({ ...(profile as Profile), id: 'me' });
    }
    return (
      (await addMissing<Meal>(db.meals, upgraded)) +
      (await addMissing<BloodValue>(db.bloodValues, bloodValues as BloodValue[])) +
      (await addMissing<Supplement>(db.supplements, supplements as Supplement[]))
    );
  });
}
