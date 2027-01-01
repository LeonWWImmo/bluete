import type { EntityTable } from 'dexie';
import { z } from 'zod';
import { isDayKey } from '../domain/days';
import { AVOIDABLE, type AvoidId } from '../domain/avoid';
import type { DrinkDay } from '../domain/drinks';
import type { Recipe } from '../domain/recipes';
import type { PantryItem } from '../domain/pantry';
import type { ShoppingItem } from '../domain/shopping';
import type { Weight } from '../domain/weight';
import { FLOWS, SYMPTOMS, type CycleDay, type Flow, type Symptom } from '../domain/cycle';
import type { Meal } from '../domain/meals';
import { MARKERS, type BloodValue, type MarkerId } from '../domain/bloodMarkers';
import type { Profile } from '../domain/needs';
import type { Product } from '../domain/products';
import { THEMES, type ThemeId } from '../domain/themes';
import { VALUE_KEYS } from '../domain/nutrients';
import { SUPPLEMENT_KEYS, type Supplement } from '../domain/supplements';
import { db, hadSickleCellDisease, upgradeItem, type GardenGuest, type SavedBake } from './db';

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
    drink: z.boolean().optional(),
    similar: z.number().optional(),
  }),
);

const backupSchema = z.object({
  app: z.literal('bluete'),
  version: z.union([z.literal(1), z.literal(2)]),
  profile: z
    .object({
      sex: z.enum(['m', 'w']),
      birthYear: z.number(),
      birthMonth: z.number().int().min(1).max(12).optional(),
      birthDay: z.number().int().min(1).max(31).optional(),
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
          sickleCell: z.union([z.boolean(), z.string().transform(hadSickleCellDisease)]).optional(),
          ironOverload: z.boolean().optional(),
          kidneys: z.boolean().optional(),
          drinkMl: z.number().positive().optional(),
        })
        .optional(),
      training: z
        .object({
          goal: z.enum(['halten', 'aufbau', 'abnehmen']),
          days: z.array(z.number().int().min(0).max(6)),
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
      status: z.enum(['waiting', 'review', 'ready']),
      items: itemsSchema,
      photoId: z.string().optional(),
      pendingCode: z.string().optional(),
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
        photoId: z.string().optional(),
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
  savedBakes: z.array(z.object({ id: z.string(), at: z.number() })).default([]),
  pantry: z
    .array(z.object({ id: z.string(), label: z.string(), until: daySchema, addedAt: z.number() }))
    .default([]),
  guests: z.array(z.object({ id: z.string(), at: z.number(), seen: z.boolean() })).default([]),
  products: z
    .array(
      z.object({
        code: z.string(),
        foodId: foodIdSchema,
        name: z.string(),
        grams: z.number().positive(),
        per100: valuesSchema,
        drink: z.boolean().optional(),
        own: z.boolean().optional(),
        estimated: z.boolean().optional(),
        similar: z.number().optional(),
      }),
    )
    .default([]),
  /** Fotos in der Reihenfolge, in der ihre Bytes folgen. Längen in Bytes. */
  photos: z
    .array(z.object({ id: z.string(), jpeg: z.number(), embedding: z.number() }))
    .default([]),
});

/** Tabellen, die unverändert mitgesichert werden. */
const PLAIN_TABLES = [
  'bloodValues',
  'supplements',
  'cycleDays',
  'shopping',
  'weights',
  'drinks',
  'savedBakes',
  'pantry',
  'guests',
] as const;

/**
 * Aufbau der Datei: "BLUETE2 <Länge>\n", dann JSON dieser Länge, dann die Bytes aller Fotos.
 * Fotos als Text im JSON würden bei Hunderten von Bildern den Speicher eines Handys sprengen.
 */
const MAGIC = 'BLUETE2 ';
const MAX_HEADER = 32;

/** Sichert alles, auch Fotos und was die Erkennung aus ihnen gelernt hat. */
export async function exportBackup(): Promise<Blob> {
  return db.transaction('r', db.tables, async () => {
    const [profile, meals, recipes, products, ...plain] = await Promise.all([
      db.profile.get('me'),
      db.meals.toArray(),
      db.recipes.toArray(),
      db.products.toArray(),
      ...PLAIN_TABLES.map((name) => db.table(name).toArray()),
    ]);
    const photos: { id: string; jpeg: number; embedding: number }[] = [];
    const bytes: Blob[] = [];
    await db.photos.each(({ id, jpeg, embedding }) => {
      photos.push({ id, jpeg: jpeg.byteLength, embedding: embedding?.byteLength ?? 0 });
      bytes.push(new Blob(embedding ? [jpeg, new Float32Array(embedding)] : [jpeg]));
    });
    const data = backupSchema.parse({
      app: 'bluete',
      version: 2,
      profile: profile ?? null,
      meals,
      recipes,
      products,
      photos,
      ...Object.fromEntries(PLAIN_TABLES.map((name, index) => [name, plain[index]])),
    });
    const json = new Blob([JSON.stringify(data)]);
    return new Blob([`${MAGIC}${json.size}\n`, json, ...bytes], {
      type: 'application/octet-stream',
    });
  });
}

/** Die Datei ist abgeschnitten, etwa durch eine abgebrochene Übertragung. */
export class IncompleteBackupError extends Error {}

/** Der Inhalt passt nicht, also ist es gar keine Sicherung aus dieser App. */
export const isForeignFile = (error: unknown) =>
  error instanceof z.ZodError || error instanceof SyntaxError;

type Backup = z.infer<typeof backupSchema>;

/** Liest und prüft die ganze Datei, bevor irgendetwas gespeichert wird. */
async function readBackup(file: Blob): Promise<{ data: Backup; photoBytes: Blob }> {
  const [header] = (await file.slice(0, MAX_HEADER).text()).split('\n');
  if (!header.startsWith(MAGIC)) {
    return { data: backupSchema.parse(JSON.parse(await file.text())), photoBytes: new Blob() };
  }
  const start = header.length + 1;
  const end = start + Number(header.slice(MAGIC.length));
  if (!(file.size >= end)) throw new IncompleteBackupError();
  const data = backupSchema.parse(JSON.parse(await file.slice(start, end).text()));
  const photoBytes = file.slice(end);
  const expected = data.photos.reduce((sum, { jpeg, embedding }) => sum + jpeg + embedding, 0);
  if (photoBytes.size !== expected) throw new IncompleteBackupError();
  return { data, photoBytes };
}

/** Eins nach dem anderen, damit nie alle Fotos gleichzeitig im Speicher liegen. */
async function addPhotos({ photos }: Backup, bytes: Blob): Promise<void> {
  const existing = new Set(await db.photos.toCollection().primaryKeys());
  let position = 0;
  for (const { id, jpeg, embedding } of photos) {
    const middle = position + jpeg;
    const end = middle + embedding;
    if (!existing.has(id)) {
      await db.photos.add({
        id,
        jpeg: await bytes.slice(position, middle).arrayBuffer(),
        ...(embedding > 0 && {
          embedding: new Float32Array(await bytes.slice(middle, end).arrayBuffer()),
        }),
      });
    }
    position = end;
  }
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

/**
 * Ergänzt fehlende Einträge und zählt sie. Vorhandene bleiben unverändert. Das Profil kommt aus der
 * Sicherung, solange auf diesem Gerät noch nichts eingetragen ist.
 */
export async function importBackup(file: Blob): Promise<number> {
  const { data, photoBytes } = await readBackup(file);
  const { profile } = data;
  const upgrade = <T extends Meal | Recipe>(entries: readonly T[]) =>
    entries.map((entry) => ({ ...entry, items: entry.items.map(upgradeItem) }));
  // Fotos zuerst: Bricht es ab, fehlt keiner Mahlzeit ihr Bild, und nochmals einspielen genügt.
  await addPhotos(data, photoBytes);
  return db.transaction(
    'rw',
    [db.profile, db.meals, db.recipes, db.products, ...PLAIN_TABLES.map((name) => db.table(name))],
    async () => {
      const isNewDevice = (await db.meals.count()) === 0;
      if (profile && (isNewDevice || !(await db.profile.get('me')))) {
        await db.profile.put({ ...(profile as Profile), id: 'me' });
      }
      await addMissing<Product, 'code'>(db.products, 'code', data.products as Product[]);
      const counts = [
        await addMissing<Meal, 'id'>(db.meals, 'id', upgrade(data.meals as Meal[])),
        await addMissing<Recipe, 'id'>(db.recipes, 'id', upgrade(data.recipes as Recipe[])),
        await addMissing<BloodValue, 'id'>(db.bloodValues, 'id', data.bloodValues as BloodValue[]),
        await addMissing<Supplement, 'id'>(db.supplements, 'id', data.supplements as Supplement[]),
        await addMissing<CycleDay, 'day'>(db.cycleDays, 'day', data.cycleDays as CycleDay[]),
        await addMissing<ShoppingItem, 'id'>(db.shopping, 'id', data.shopping as ShoppingItem[]),
        await addMissing<Weight, 'day'>(db.weights, 'day', data.weights),
        await addMissing<DrinkDay, 'day'>(db.drinks, 'day', data.drinks),
        await addMissing<SavedBake, 'id'>(db.savedBakes, 'id', data.savedBakes),
        await addMissing<PantryItem, 'id'>(db.pantry, 'id', data.pantry),
        await addMissing<GardenGuest, 'id'>(db.guests, 'id', data.guests),
      ];
      return counts.reduce((sum, count) => sum + count, 0);
    },
  );
}
