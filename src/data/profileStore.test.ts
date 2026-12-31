import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Profile } from '../domain/needs';

const START: Profile = {
  sex: 'w',
  birthYear: 1996,
  heightCm: 168,
  weightKg: 62,
  activity: 1.4,
  goal: 'halten',
};

/** Wie ein Neustart der App: Alles im Arbeitsspeicher ist weg. */
async function restart() {
  vi.resetModules();
  const store = await import('./profileStore');
  const { db } = await import('./db');
  return { store, db };
}

const running = new Set<() => void>();

/** Startet die App und wartet, bis das Profil da ist. */
async function open() {
  const app = await restart();
  const unwatch = app.store.watchProfile();
  const stop = () => {
    running.delete(stop);
    unwatch();
  };
  running.add(stop);
  await vi.waitFor(() => expect(app.store.currentProfile()).not.toBeUndefined());
  return { ...app, stop };
}

beforeEach(async () => {
  const items = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  });
  const { db } = await restart();
  await db.delete();
});
afterEach(() => {
  running.forEach((stop) => stop());
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('zeigt jede Änderung sofort und bündelt das Schreiben', async () => {
  const { store, db } = await open();
  await store.saveProfile(START);
  const put = vi.spyOn(db, 'transaction');
  const changes = Array.from({ length: 40 }, (_, step) =>
    store.changeProfile({ heightCm: 169 + step }),
  );
  expect(store.currentProfile()?.heightCm).toBe(208);
  await Promise.all(changes);
  expect(put.mock.calls.length).toBeLessThan(5);
  expect((await db.profile.get('me'))?.heightCm).toBe(208);
});

it('verliert nichts, wenn die App vor dem Schreiben zugeht', async () => {
  const first = await open();
  await first.store.saveProfile({ ...START, kcalAdjust: 200 });
  // Der Speicher antwortet nicht mehr, dann ist die App weg.
  vi.spyOn(first.db, 'transaction').mockReturnValue(new Promise(() => {}) as never);
  void first.store.changeProfile({ heightCm: 181, kcalAdjust: undefined });
  void first.store.changeProfile(({ avoid = [] }) => ({ avoid: [...avoid, 'laktose'] }));
  void first.store.changeConditions({ kidneys: true });
  first.stop();

  const { store, db } = await open();
  const expected = { heightCm: 181, avoid: ['laktose'], conditions: { kidneys: true } };
  expect(store.currentProfile()).toMatchObject(expected);
  await vi.waitFor(async () => expect(await db.profile.get('me')).toMatchObject(expected));
  expect((await db.profile.get('me'))?.kcalAdjust).toBeUndefined();
});

it('lässt ein zweites Fenster die offene Kopie nicht überschreiben', async () => {
  const first = await open();
  await first.store.saveProfile(START);
  const second = await open();
  vi.spyOn(first.db, 'transaction').mockReturnValue(new Promise(() => {}) as never);
  void first.store.changeProfile({ heightCm: 181 });
  first.stop();
  await second.db.profile.update('me', { weightKg: 61 });
  await vi.waitFor(() => expect(second.store.currentProfile()?.weightKg).toBe(61));
  second.stop();
  const third = await open();
  expect(third.store.currentProfile()?.heightCm).toBe(181);
});

it('stellt das Profil her, wenn die Datenbank leer ist', async () => {
  const first = await open();
  await first.store.saveProfile(START);
  first.stop();
  await first.db.delete();
  const { store } = await open();
  expect(store.currentProfile()).toEqual(START);
});

it('versucht es nach einem Fehler nochmals', async () => {
  const { store, db } = await open();
  await store.saveProfile(START);
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(db, 'transaction').mockRejectedValueOnce(new Error('Verbindung verloren') as never);
  vi.useFakeTimers({ toFake: ['setTimeout'] });
  await store.changeProfile({ heightCm: 175 });
  await vi.advanceTimersByTimeAsync(3500);
  vi.useRealTimers();
  await vi.waitFor(async () => expect((await db.profile.get('me'))?.heightCm).toBe(175));
});

it('übernimmt Änderungen von anderswo, etwa ein neues Gewicht', async () => {
  const { store } = await open();
  await store.saveProfile(START);
  const { saveWeight } = await import('./repository');
  await saveWeight('2026-12-31', 60.5);
  await vi.waitFor(() => expect(store.currentProfile()?.weightKg).toBe(60.5));
});
