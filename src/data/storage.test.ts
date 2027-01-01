import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { findFood, toMealItem } from '../domain/foods';
import { titleFromItems, type MealItem } from '../domain/meals';
import { mapValues } from '../domain/nutrients';
import { enrichHistory, enrichHistoryAgain } from '../services/products';
import { processQueue } from '../services/queue';
import { exportBackup, importBackup, IncompleteBackupError } from './backup';
import { backupStatus, markBackup } from './backupStatus';
import { db } from './db';
import { saveProfile } from './profileStore';
import {
  addDrink,
  addGuests,
  addToPantry,
  allGuests,
  allPantry,
  allShopping,
  greetGuests,
  storeShopping,
  addSupplement,
  addToShopping,
  allWeights,
  findRecipe,
  saveRecipe,
  saveWeight,
  allCycleDays,
  changeCycleDay,
  changeMeal,
  allBloodValues,
  allSupplements,
  bloodValuesOf,
  createMeal,
  deleteMeal,
  recentMeals,
  saveBloodValue,
  stopSupplement,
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

const mockProduct = (respond: () => Response) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => respond()),
  );
const bar = () =>
  Response.json({
    product: { product_name: 'Riegel', nutriments: { 'energy-kcal_100g': 400 } },
  });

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

describe('Gemerkte Strichcodes', () => {
  const waiting = () =>
    createMeal({ title: 'Code', items: [], status: 'waiting', pendingCode: '7610000000004' });

  it('schlägt sie nach, sobald Netz da ist', async () => {
    const { id } = await waiting();
    mockProduct(bar);
    await processQueue();
    expect(await db.meals.get(id)).toMatchObject({ title: 'Riegel', status: 'review' });
  });

  it('wartet weiter, wenn der Dienst nicht erreichbar ist', async () => {
    const { id } = await waiting();
    mockProduct(() => Response.error());
    await processQueue();
    expect((await db.meals.get(id))?.status).toBe('waiting');
  });

  it('überschreibt keine Eingabe von Hand', async () => {
    const { id } = await waiting();
    mockProduct(bar);
    const running = processQueue();
    await updateMeal(id, { title: 'Mein Apfel', items: [apple], status: 'ready' });
    await running;
    expect(await db.meals.get(id)).toMatchObject({ title: 'Mein Apfel', status: 'ready' });
  });

  it('macht ohne Netz nichts', async () => {
    await waiting();
    mockProduct(bar);
    vi.stubGlobal('navigator', { onLine: false });
    await processQueue();
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('Zyklustage', () => {
  it('ändert einen Tag und löscht ihn, sobald nichts mehr eingetragen ist', async () => {
    await changeCycleDay('2026-12-01', () => ({ flow: 'stark', symptoms: ['kraempfe'] }));
    await changeCycleDay('2026-12-01', () => ({ flow: undefined }));
    expect(await allCycleDays()).toMatchObject([{ day: '2026-12-01', symptoms: ['kraempfe'] }]);
    await changeCycleDay('2026-12-01', () => ({ symptoms: [] }));
    expect(await allCycleDays()).toEqual([]);
  });

  it('verliert bei schnellem Tippen nichts', async () => {
    await Promise.all([
      changeCycleDay('2026-12-01', () => ({ flow: 'leicht' })),
      changeCycleDay('2026-12-01', ({ symptoms }) => ({ symptoms: [...symptoms, 'muede'] })),
    ]);
    expect(await allCycleDays()).toMatchObject([{ flow: 'leicht', symptoms: ['muede'] }]);
    const { id } = await createMeal({ title: 'Teller', items: [], status: 'review' });
    await Promise.all(
      [apple, itemOf(381, 120)].map((item) =>
        changeMeal(id, ({ items }) => ({ items: [...items, item] })),
      ),
    );
    expect((await db.meals.get(id))?.items).toHaveLength(2);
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
    const file = await exportBackup();
    expect(await importBackup(file)).toBe(0);
    await Promise.all(db.tables.map((table) => table.clear()));
    expect(await importBackup(file)).toBe(1);
    expect(await db.profile.get('me')).toMatchObject({ weightKg: 65 });
  });

  it('sichert Blutwerte und Präparate mit', async () => {
    await saveBloodValue({ marker: 'ferritin', day: '2026-12-01', value: 41, unit: 'µg/l' });
    await addSupplement({ key: 'D', amount: 20, from: '2026-12-01' });
    const file = await exportBackup();
    await Promise.all(db.tables.map((table) => table.clear()));
    expect(await importBackup(file)).toBe(2);
    expect((await allBloodValues())[0]).toMatchObject({ marker: 'ferritin', value: 41 });
    expect((await allSupplements())[0]).toMatchObject({ key: 'D', amount: 20 });
  });

  it('sichert Zyklus und Vorlieben mit', async () => {
    await saveProfile({
      sex: 'w',
      birthYear: 1990,
      heightCm: 170,
      weightKg: 65,
      activity: 1.4,
      goal: 'halten',
      diet: 'vegan',
      focus: 'blutbildung',
      hiddenIdeas: ['kiwi'],
    });
    await changeCycleDay('2026-12-01', () => ({ flow: 'mittel', symptoms: ['muede'] }));
    const file = await exportBackup();
    await Promise.all(db.tables.map((table) => table.clear()));
    expect(await importBackup(file)).toBe(1);
    expect(await allCycleDays()).toEqual([
      { day: '2026-12-01', flow: 'mittel', symptoms: ['muede'] },
    ]);
    expect(await db.profile.get('me')).toMatchObject({
      diet: 'vegan',
      focus: 'blutbildung',
      hiddenIdeas: ['kiwi'],
    });
  });

  it('sichert Rezepte, Gewicht, Trinken, Einkauf und Besonderheiten mit', async () => {
    await saveProfile({
      sex: 'w',
      birthYear: 1996,
      heightCm: 168,
      weightKg: 62,
      activity: 1.4,
      goal: 'halten',
      conditions: { sickleCell: true, ironOverload: true, drinkMl: 3200 },
      avoid: ['laktose'],
      dislikes: ['Rosenkohl'],
    });
    const id = await saveRecipe({ title: 'Apfelmus', servings: 2, items: [apple] }, { photo });
    await saveWeight('2026-12-28', 61.4);
    await addDrink('2026-12-28', 500);
    await addToShopping([{ label: 'Spinat' }, { label: 'Spinat' }]);
    const file = await exportBackup();
    await Promise.all(db.tables.map((table) => table.clear()));
    expect(await importBackup(file)).toBe(4);
    expect(await findRecipe(id)).toMatchObject({ title: 'Apfelmus', servings: 2 });
    expect(await allWeights()).toEqual([{ day: '2026-12-28', kg: 61.4 }]);
    expect(await db.profile.get('me')).toMatchObject({
      weightKg: 61.4,
      conditions: { sickleCell: true, ironOverload: true, drinkMl: 3200 },
      avoid: ['laktose'],
      dislikes: ['Rosenkohl'],
    });
  });

  it('sichert Vorrat und Tiere im Garten mit', async () => {
    await addToPantry(['Spinat', 'Reis'], '2027-01-01');
    await addGuests(['schnecke', 'biene']);
    await greetGuests(['schnecke']);
    const before = [await allPantry(), await allGuests()];
    const file = await exportBackup();
    await Promise.all(db.tables.map((table) => table.clear()));
    await importBackup(file);
    expect([await allPantry(), await allGuests()]).toEqual(before);
  });

  it('räumt den Korb in den Vorrat und wieder zurück', async () => {
    await addToPantry(['Milch'], '2026-12-01');
    await addToShopping([{ label: 'Milch' }, { label: 'Reis' }, { label: 'Seife' }]);
    const basket = await allShopping();
    const undo = await storeShopping(basket, '2027-01-01');
    expect((await allPantry()).map(({ label }) => label).sort()).toEqual(['Milch', 'Reis']);
    expect((await allPantry())[0].until > '2027-01-01').toBe(true);
    expect(await allShopping()).toEqual([]);
    await undo();
    expect((await allPantry()).map(({ label }) => label)).toEqual(['Milch']);
    expect(await allShopping()).toHaveLength(3);
  });

  it('ergänzt Mineralstoffe bei schon gescannten Produkten und Mahlzeiten', async () => {
    const per100 = mapValues((key) =>
      key === 'kcal'
        ? 359
        : key === 'protein'
          ? 13
          : key === 'carbs'
            ? 71
            : key === 'fat'
              ? 2
              : null,
    );
    const product = { foodId: 'ean:1', code: '1', name: 'Spaghetti', per100, grams: 100 } as const;
    await db.products.put(product);
    const meal = await createMeal({
      title: 'Spaghetti',
      items: [{ foodId: 'ean:1', name: 'Spaghetti', grams: 80, per100 }, apple],
      status: 'ready',
    });
    const recipe = await saveRecipe({ title: 'Pasta', servings: 1, items: meal.items });
    await enrichHistory();
    const [spaghetti, untouched] = (await db.meals.get(meal.id))?.items ?? [];
    expect(spaghetti.per100.Mg).toBeGreaterThan(20);
    expect(spaghetti.per100.kcal).toBe(359);
    expect(spaghetti.similar).toBe(800);
    expect(untouched).toEqual(apple);
    expect((await db.products.get('1'))?.per100.Fe).toBeGreaterThan(0);
    expect((await findRecipe(recipe))?.items[0].per100.Mg).toBeGreaterThan(20);
    // Was gefüllt ist, bleibt, auch wenn es nochmals läuft.
    const filled = await db.meals.get(meal.id);
    await enrichHistoryAgain();
    await enrichHistory();
    expect(await db.meals.get(meal.id)).toEqual(filled);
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
    expect(await importBackup(new Blob([JSON.stringify(old)]))).toBe(1);
    expect((await db.meals.get('alt'))?.items[0].per100).toEqual(apple.per100);
  });

  it('bringt Fotos und Gelerntes Byte für Byte auf ein neues Handy', async () => {
    const jpeg = new Uint8Array([255, 216, 10, 0, 123, 34, 255, 217]).buffer;
    const embedding = new Float32Array([0.25, -1, 3.5]);
    await db.photos.bulkAdd([
      { id: 'a', jpeg, embedding },
      { id: 'b', jpeg: new Uint8Array([1, 2, 3]).buffer },
    ]);
    const meal = { day: '2026-12-01', eatenAt: 5, title: 'Curry – süss', items: [apple] };
    await db.meals.bulkAdd([
      { ...meal, id: 'm', status: 'ready', photoId: 'a' },
      { ...meal, id: 'w', status: 'waiting', items: [], pendingCode: '7610' },
    ]);
    const before = await Promise.all([db.meals.toArray(), db.photos.toArray()]);
    const file = await exportBackup();
    await Promise.all(db.tables.map((table) => table.clear()));
    expect(await importBackup(file)).toBe(2);
    expect(await Promise.all([db.meals.toArray(), db.photos.toArray()])).toEqual(before);
    expect([...((await db.photos.get('a'))?.embedding ?? [])]).toEqual([0.25, -1, 3.5]);
    expect(await importBackup(file)).toBe(0);
  });

  it('weist eine abgeschnittene Datei ab und speichert nichts davon', async () => {
    await db.photos.add({ id: 'a', jpeg: new Uint8Array(500).buffer });
    await createMeal({ title: 'Apfel', items: [apple], status: 'ready' });
    const file = await exportBackup();
    await Promise.all(db.tables.map((table) => table.clear()));
    for (const size of [40, file.size - 1]) {
      await expect(importBackup(file.slice(0, size))).rejects.toThrow(IncompleteBackupError);
    }
    expect(await db.photos.count()).toBe(0);
    expect(await db.meals.count()).toBe(0);
  });

  it('macht aus den früheren Formen der Sichelzellkrankheit Ja oder Nein', async () => {
    for (const [old, now] of [
      ['ss', true],
      ['unbekannt', true],
      ['traeger', false],
    ] as const) {
      const profile = {
        ...{ sex: 'w', birthYear: 1990, heightCm: 170, weightKg: 65 },
        ...{ activity: 1.4, goal: 'halten', conditions: { sickleCell: old } },
      };
      const file = new Blob([JSON.stringify({ app: 'bluete', version: 1, profile, meals: [] })]);
      await db.profile.clear();
      await importBackup(file);
      expect((await db.profile.get('me'))?.conditions?.sickleCell).toBe(now);
    }
  });

  it('erinnert erst nach zwei Wochen und nach dem Sichern wieder neu', async () => {
    const days = (count: number) => Date.now() + count * 86_400_000;
    expect(await backupStatus(days(100))).toEqual({ last: null, isDue: false });
    await createMeal({ title: 'Apfel', items: [apple], status: 'ready' });
    expect((await backupStatus(days(13))).isDue).toBe(false);
    expect((await backupStatus(days(15))).isDue).toBe(true);
    await markBackup();
    expect((await backupStatus(days(13))).isDue).toBe(false);
    expect((await backupStatus(days(15))).isDue).toBe(true);
  });

  it('lehnt fremde Dateien ab', async () => {
    await expect(importBackup(new Blob(['{"app":"andere"}']))).rejects.toThrow();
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
  const photoMeal = { id: 'foto', day: '2026-01-05', eatenAt: 2, title: 'Foto', items: [] };
  await old.table('meals').add({ ...photoMeal, status: 'waiting', photoId: 'x' });
  await old.table('meals').add({ ...photoMeal, id: 'code', status: 'waiting', pendingCode: '1' });
  await old.table('profile').add({ id: 'me', conditions: { sickleCell: 'ss', kidneys: true } });
  old.close();

  await db.open();
  const meal = await db.meals.get('alt');
  expect(meal?.items[0].per100).toEqual(apple.per100);
  expect(meal?.items[1].per100).toMatchObject({ kcal: apple.per100.kcal, satFat: null, Se: null });
  // Fotos warten nicht mehr auf eine Auswertung im Netz, Strichcodes schon.
  expect((await db.meals.get('foto'))?.status).toBe('review');
  expect((await db.meals.get('code'))?.status).toBe('waiting');
  expect((await db.profile.get('me'))?.conditions).toEqual({ sickleCell: true, kidneys: true });
});
