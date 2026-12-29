import { z } from 'zod';
import type { Meal } from '../domain/meals';
import { VALUE_KEYS } from '../domain/nutrients';
import { db } from './db';

const valuesSchema = z.record(z.enum(VALUE_KEYS as [string, ...string[]]), z.number().nullable());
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
    })
    .nullable(),
  meals: z.array(
    z.object({
      id: z.string(),
      day: z.string(),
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
});

/** Sichert Profil und Mahlzeiten. Fotos bleiben auf dem Gerät, sie wären zu gross. */
export async function exportBackup(): Promise<Blob> {
  const profile = await db.profile.get('me');
  const meals = await db.meals.where('status').anyOf('review', 'ready').toArray();
  const data = backupSchema.parse({ app: 'bluete', version: 1, profile: profile ?? null, meals });
  return new Blob([JSON.stringify(data)], { type: 'application/json' });
}

/** Ergänzt fehlende Mahlzeiten. Vorhandene Einträge bleiben unverändert. */
export async function importBackup(text: string): Promise<number> {
  const { profile, meals } = backupSchema.parse(JSON.parse(text));
  return db.transaction('rw', db.meals, db.profile, async () => {
    const existing = new Set(await db.meals.toCollection().primaryKeys());
    const missing = (meals as Meal[]).filter((meal) => !existing.has(meal.id));
    await db.meals.bulkAdd(missing);
    if (profile && !(await db.profile.get('me'))) await db.profile.put({ ...profile, id: 'me' });
    return missing.length;
  });
}
