import { liveQuery } from 'dexie';
import type { Conditions } from '../domain/conditions';
import type { Profile } from '../domain/needs';
import { db } from './db';
import { isStorageFull } from './errors';

/**
 * Das Profil gilt sofort und geht nie verloren. Jede Änderung liegt augenblicklich als Kopie bereit
 * (localStorage schreibt ohne Wartezeit) und wandert danach gebündelt in die Datenbank. Wird die App
 * dazwischen geschlossen, holt der nächste Start die Kopie nach.
 */
const COPY_KEY = 'bluete-profil';
const RETRY_MS = 3000;

interface Copy {
  profile: Profile;
  /** Steht so schon in der Datenbank. */
  isSaved: boolean;
}

/** `undefined`: noch nicht geladen. `null`: noch kein Profil. */
type Loaded = Profile | null | undefined;

let stored: Loaded;
/** Geändert, aber noch nicht in der Datenbank. */
let open: Partial<Profile> = {};
let view: Loaded;
let saving: Promise<void> | undefined;
const listeners = new Set<() => void>();

const hasOpen = () => Object.keys(open).length > 0;

/** Die offene Kopie stammt von hier und nicht aus einem zweiten Fenster. */
let isOwnCopy = false;

function writeCopy(profile: Profile): boolean {
  try {
    const isSaved = !hasOpen();
    // Was ein anderes Fenster noch nicht speichern konnte, bleibt liegen.
    if (isSaved && !isOwnCopy && readCopy()?.isSaved === false) return true;
    const copy: Copy = { profile, isSaved };
    globalThis.localStorage?.setItem(COPY_KEY, JSON.stringify(copy));
    isOwnCopy = !isSaved;
    return true;
  } catch {
    return false;
  }
}

function readCopy(): Copy | null {
  try {
    const copy = JSON.parse(globalThis.localStorage?.getItem(COPY_KEY) ?? 'null') as Copy | null;
    return copy?.profile?.birthYear ? copy : null;
  } catch {
    return null;
  }
}

/** Gibt den neuen Stand bekannt. `false`, wenn die Kopie nicht geschrieben werden konnte. */
function refresh(): boolean {
  view = stored && { ...stored, ...open };
  const isCopied = !view || writeCopy(view);
  listeners.forEach((notify) => notify());
  return isCopied;
}

const withoutId = (row: (Profile & { id?: string }) | undefined): Profile | null => {
  if (!row) return null;
  const profile = { ...row };
  delete profile.id;
  return profile;
};

async function writeOpen(): Promise<void> {
  while (hasOpen()) {
    const batch = open;
    await db.transaction('rw', db.profile, async () => {
      const current = (await db.profile.get('me')) ?? stored;
      if (current) await db.profile.put({ ...current, ...batch, id: 'me' });
    });
    if (stored) stored = { ...stored, ...batch };
    // Was sich während des Schreibens nochmals geändert hat, kommt in der nächsten Runde dran.
    open = Object.fromEntries(
      Object.entries(open).filter(([key, value]) => batch[key as keyof Profile] !== value),
    );
    refresh();
  }
}

/** Immer nur ein Schreibvorgang: Beim Schieben eines Reglers stauen sich sonst Dutzende. */
function save(): Promise<void> {
  saving ??= writeOpen().finally(() => {
    saving = undefined;
  });
  return saving;
}

/** Klappt es nicht, bleibt die Änderung offen und wird bald nochmals versucht. */
async function saveOrRetry(isCopied: boolean): Promise<void> {
  try {
    await save();
  } catch (error) {
    // Das iPhone trennt die Datenbank manchmal im Hintergrund. Ein neuer Zugriff öffnet sie wieder.
    if (!isStorageFull(error)) db.close({ disableAutoOpen: false });
    globalThis.setTimeout(() => void saveOrRetry(true), RETRY_MS);
    if (!isCopied) throw error;
    console.warn('Profil noch nicht in der Datenbank, die Kopie liegt bereit', error);
  }
}

/** Lädt das Profil und holt nach, was beim letzten Mal nicht mehr fertig wurde. */
async function load(): Promise<void> {
  let isRestoring = false;
  if (!stored) {
    // Die Kopie ist sofort da, so muss der Start nicht auf die Datenbank warten.
    const copy = readCopy();
    if (copy) {
      stored = copy.profile;
      isRestoring = !copy.isSaved;
      if (isRestoring) {
        open = { ...copy.profile };
        isOwnCopy = true;
      }
      refresh();
    }
  }
  const row = withoutId(await db.profile.get('me'));
  if (!stored || (row && !hasOpen())) {
    stored = row;
    refresh();
    return;
  }
  if (!row) open = { ...stored, ...open };
  else if (isRestoring) {
    // Was in der Kopie fehlt, wurde entfernt und soll auch aus der Datenbank verschwinden.
    const removed = Object.keys(row).map((key) => [key, undefined]);
    open = { ...Object.fromEntries(removed), ...open };
  }
  await saveOrRetry(true);
}

/** Nach einer neuen Verbindung zur Datenbank: Hängengebliebenes nochmals schreiben. */
export function resumeSaving(): void {
  saving = undefined;
  if (hasOpen()) void saveOrRetry(true);
}

export async function saveProfile(profile: Profile): Promise<void> {
  stored = profile;
  open = { ...profile };
  await saveOrRetry(refresh());
}

/** Ändert das Profil. Eine Funktion erhält den neuesten Stand, das ist sicher bei schnellem Tippen. */
export async function changeProfile(
  change: Partial<Profile> | ((profile: Profile) => Partial<Profile>),
): Promise<void> {
  if (stored === undefined) await load();
  if (!view) return;
  open = { ...open, ...(typeof change === 'function' ? change(view) : change) };
  await saveOrRetry(refresh());
}

/** Ergänzt statt ersetzt, damit zwei schnelle Änderungen einander nicht überschreiben. */
export const changeConditions = (changes: Partial<Conditions>) =>
  changeProfile(({ conditions }) => ({ conditions: { ...conditions, ...changes } }));

let failure: unknown;

/** Lädt das Profil und folgt Änderungen von anderswo, etwa einer eingespielten Sicherung. */
export function watchProfile(): () => void {
  failure = undefined;
  const follow = liveQuery(() => db.profile.get('me')).subscribe({
    next: (row) => {
      // Vor dem ersten Laden und solange etwas offen ist, gilt der eigene Stand.
      if (stored === undefined || hasOpen()) return;
      stored = withoutId(row) ?? stored;
      refresh();
    },
    error: (error) => console.warn('Profil lässt sich nicht verfolgen', error),
  });
  load().catch((error: unknown) => {
    failure = error;
    listeners.forEach((notify) => notify());
  });
  return () => follow.unsubscribe();
}

export const subscribeProfile = (notify: () => void) => {
  listeners.add(notify);
  return () => listeners.delete(notify);
};

export function currentProfile(): Loaded {
  if (failure) throw failure;
  return view;
}
