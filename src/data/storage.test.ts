import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { findFood, toMealItem } from '../domain/foods';
import type { MealItem } from '../domain/meals';
import { processQueue } from '../services/queue';
import { exportBackup, importBackup } from './backup';
import { db } from './db';
import {
  createMeal,
  deleteMeal,
  recentMeals,
  saveProfile,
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

  it('lehnt fremde Dateien ab', async () => {
    await expect(importBackup('{"app":"andere"}')).rejects.toThrow();
  });
});
