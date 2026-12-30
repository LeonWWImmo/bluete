import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { findFood, toMealItem } from '../domain/foods';
import type { MealItem } from '../domain/meals';
import { processQueue } from '../services/queue';
import { exportBackup, importBackup } from './backup';
import { db } from './db';
import {
  addSupplement,
  allBloodValues,
  allSupplements,
  bloodValuesOf,
  createMeal,
  deleteMeal,
  recentMeals,
  saveBloodValue,
  saveProfile,
  stopSupplement,
  titleFromItems,
  updateMeal,
} from './repository';

const itemOf = (id: number, grams: number): MealItem => {
  const food = findFood(id);
  if (!food) throw new Error('Testdaten fehlen');
  return toMealItem(food, grams);
};
const apple = itemOf(378, 150);
const photo = { jpeg: new Uint8Array([0xff, 0xd8]).buffer };

/** Nährwerte, wie sie die erste Version der App gespeichert hat. */
const withoutNewValues = (values: MealItem['per100']) =>
  Object.fromEntries(Object.entries(values).filter(([key]) => !['satFat', 'Se'].includes(key)));

const mockApi = (recognize: () => Response) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) =>
      url === '/api/status' ? Response.json({ recognition: true }) : recognize(),
    ),
  );

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()));
  vi.stubGlobal('navigator', { onLine: true });
});
afterEach(() => vi.unstubAllGlobals());

describe('Mahlzeiten', () => {
  it('löscht das Foto zusammen mit der Mahlzeit', async () => {
    const meal = await createMeal({ title: 'Apfel', items: [apple], status: 'ready' }, photo);
    expect(await db.photos.count()).toBe(1);
    await deleteMeal(meal.id);
    expect([await db.photos.count(), await db.meals.count()]).toEqual([0, 0]);
  });

  it('listet zuletzt Gegessenes ohne Doppelte, Neuestes zuerst', async () => {
    for (const [index, title] of ['Apfel', 'Birne', 'Apfel'].entries()) {
      await createMeal({ title, items: [apple], status: 'ready', eatenAt: index + 1 });
    }
    expect((await recentMeals()).map((meal) => meal.title)).toEqual(['Apfel', 'Birne']);
  });

  it('verschiebt eine Mahlzeit mit der Zeit auch auf den richtigen Tag', async () => {
    const { id } = await createMeal({ title: 'Apfel', items: [apple], status: 'ready' });
    await updateMeal(id, { eatenAt: new Date(2026, 0, 5, 23, 59).getTime() });
    expect((await db.meals.get(id))?.day).toBe('2026-01-05');
  });

  it('bildet einen Titel aus den grössten Zutaten', () => {
    expect(titleFromItems([itemOf(273, 20), apple])).toBe('Apfel mit Mandel');
    expect(titleFromItems([])).toBe('Mahlzeit');
  });
});

describe('Warteschlange', () => {
  const waiting = () => createMeal({ title: 'Foto', items: [], status: 'waiting' }, photo);

  it('wertet wartende Fotos aus', async () => {
    const { id } = await waiting();
    mockApi(() => Response.json({ title: 'Apfel', items: [{ foodId: 378, grams: 150 }] }));
    await processQueue();
    expect(await db.meals.get(id)).toMatchObject({ title: 'Apfel', status: 'review' });
  });

  it('behält das Foto, wenn der Dienst nicht erreichbar ist', async () => {
    const { id } = await waiting();
    mockApi(() => new Response(null, { status: 503 }));
    await processQueue();
    expect((await db.meals.get(id))?.status).toBe('waiting');
    expect(await db.photos.count()).toBe(1);
  });

  it('gibt ein Foto nach drei Fehlern zur Handarbeit frei, ohne andere zu blockieren', async () => {
    const { id } = await waiting();
    mockApi(() => new Response(null, { status: 502 }));
    await processQueue();
    await processQueue();
    expect((await db.meals.get(id))?.status).toBe('waiting');
    await processQueue();
    expect(await db.meals.get(id)).toMatchObject({ title: 'Nicht erkannt', status: 'review' });
  });

  it('überschreibt keine Eingabe von Hand', async () => {
    const { id } = await waiting();
    mockApi(() => Response.json({ title: 'Birne', items: [{ foodId: 382, grams: 150 }] }));
    const running = processQueue();
    await updateMeal(id, { title: 'Mein Apfel', items: [apple], status: 'ready' });
    await running;
    expect(await db.meals.get(id)).toMatchObject({ title: 'Mein Apfel', status: 'ready' });
  });

  it('macht ohne Netz nichts', async () => {
    await waiting();
    mockApi(() => Response.error());
    vi.stubGlobal('navigator', { onLine: false });
    await processQueue();
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('Blutwerte und Präparate', () => {
  const ferritin = (day: string, value: number) => ({
    marker: 'ferritin' as const,
    day,
    value,
    unit: 'µg/l',
  });

  it('behält pro Tag einen Wert und sortiert nach Datum', async () => {
    await saveBloodValue(ferritin('2026-12-01', 40));
    await saveBloodValue(ferritin('2026-03-01', 18));
    await saveBloodValue(ferritin('2026-12-01', 41));
    expect((await bloodValuesOf('ferritin')).map(({ value }) => value)).toEqual([18, 41]);
  });

  it('verschiebt einen korrigierten Wert auf den neuen Tag', async () => {
    await saveBloodValue(ferritin('2026-12-01', 40));
    const [entry] = await bloodValuesOf('ferritin');
    await saveBloodValue(ferritin('2026-11-30', 40), entry.id);
    expect((await bloodValuesOf('ferritin')).map(({ day }) => day)).toEqual(['2026-11-30']);
  });

  it('behält ein abgesetztes Präparat für die Tage davor', async () => {
    await addSupplement({ key: 'D', amount: 20, from: '2026-12-01' });
    await addSupplement({ key: 'Zn', amount: 10, from: '2026-12-30' });
    for (const entry of await allSupplements()) await stopSupplement(entry, '2026-12-30');
    expect(await allSupplements()).toMatchObject([{ key: 'D', to: '2026-12-29' }]);
  });
});

describe('Sicherung', () => {
  it('stellt Daten wieder her, ohne vorhandene zu verdoppeln', async () => {
    await saveProfile({
      sex: 'w',
      birthYear: 1990,
      heightCm: 170,
      weightKg: 65,
      activity: 1.4,
      goal: 'halten',
    });
    await createMeal({ title: 'Apfel', items: [apple], status: 'ready' });
    const text = await (await exportBackup()).text();
    expect(await importBackup(text)).toBe(0);
    await Promise.all(db.tables.map((table) => table.clear()));
    expect(await importBackup(text)).toBe(1);
    expect(await db.profile.get('me')).toMatchObject({ weightKg: 65 });
  });

  it('sichert Blutwerte und Präparate mit', async () => {
    await saveBloodValue({ marker: 'ferritin', day: '2026-12-01', value: 41, unit: 'µg/l' });
    await addSupplement({ key: 'D', amount: 20, from: '2026-12-01' });
    const text = await (await exportBackup()).text();
    await Promise.all(db.tables.map((table) => table.clear()));
    expect(await importBackup(text)).toBe(2);
    expect((await allBloodValues())[0]).toMatchObject({ marker: 'ferritin', value: 41 });
    expect((await allSupplements())[0]).toMatchObject({ key: 'D', amount: 20 });
  });

  it('liest Sicherungen von früher und füllt neue Nährwerte nach', async () => {
    const oldValues = withoutNewValues(apple.per100);
    const old = {
      app: 'bluete',
      version: 1,
      profile: null,
      meals: [
        {
          id: 'alt',
          day: '2026-01-05',
          eatenAt: 1,
          title: 'Apfel',
          status: 'ready',
          items: [{ ...apple, per100: oldValues }],
        },
      ],
    };
    expect(await importBackup(JSON.stringify(old))).toBe(1);
    expect((await db.meals.get('alt'))?.items[0].per100).toEqual(apple.per100);
  });

  it('lehnt fremde Dateien ab', async () => {
    await expect(importBackup('{"app":"andere"}')).rejects.toThrow();
  });
});

it('übernimmt Daten aus der ersten Version der Datenbank', async () => {
  await db.delete();
  const old = new Dexie('bluete');
  old.version(1).stores({
    meals: 'id, day, status, eatenAt',
    photos: 'id',
    products: 'code',
    profile: 'id',
  });
  const scanned = { ...apple, foodId: 'ean:123', per100: withoutNewValues(apple.per100) };
  const items = [{ ...apple, per100: withoutNewValues(apple.per100) }, scanned];
  await old.table('meals').add({ id: 'alt', day: '2026-01-05', eatenAt: 1, title: 'Alt', items });
  old.close();

  await db.open();
  const meal = await db.meals.get('alt');
  expect(meal?.items[0].per100).toEqual(apple.per100);
  expect(meal?.items[1].per100).toMatchObject({ kcal: apple.per100.kcal, satFat: null, Se: null });
});
