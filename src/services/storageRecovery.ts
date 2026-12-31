import { useSyncExternalStore } from 'react';
import { db } from '../data/db';
import { resumeSaving } from '../data/profileStore';

/**
 * Safari trennt die Datenbank einer Web-App manchmal, während sie im Hintergrund ist. Danach
 * antwortet sie nicht mehr, und die Bildschirme warten für immer. Hier wird das bemerkt und behoben:
 * zuerst neu verbinden, dann neu laden, und erst zuletzt fragt die App um Hilfe.
 */
const ANSWER_MS = 3000;
const REMOUNT_PAUSE_MS = 30_000;
const RELOAD_KEY = 'bluete-neu-geladen';
const RELOAD_WINDOW_MS = 120_000;
const MAX_RELOADS = 2;
const RETRY_MS = 5000;

interface StorageState {
  /** Steigt nach jeder neuen Verbindung, damit alle Abfragen von vorne beginnen. */
  epoch: number;
  isStuck: boolean;
}

let current: StorageState = { epoch: 0, isStuck: false };
let running: Promise<void> | undefined;
let lastRemount = -Infinity;
const listeners = new Set<() => void>();
const publish = (next: StorageState) => {
  current = next;
  listeners.forEach((notify) => notify());
};
const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => listeners.delete(notify);
};
export const useStorageState = () => useSyncExternalStore(subscribe, () => current);

function isAnswering(): Promise<boolean> {
  const answer = db.state.count().then(
    () => true,
    () => false,
  );
  const silence = new Promise<boolean>((resolve) => {
    window.setTimeout(() => resolve(false), ANSWER_MS);
  });
  return Promise.race([answer, silence]);
}

async function reconnect(): Promise<boolean> {
  db.close({ disableAutoOpen: false });
  if (!(await isAnswering())) return false;
  lastRemount = performance.now();
  resumeSaving();
  publish({ epoch: current.epoch + 1, isStuck: false });
  return true;
}

/** Merkt sich das Neuladen, damit daraus nie eine Endlosschleife wird. */
function mayReload(): boolean {
  const now = Date.now();
  const recent = (JSON.parse(sessionStorage.getItem(RELOAD_KEY) ?? '[]') as number[]).filter(
    (time) => now - time < RELOAD_WINDOW_MS,
  );
  if (recent.length >= MAX_RELOADS) return false;
  sessionStorage.setItem(RELOAD_KEY, JSON.stringify([...recent, now]));
  return true;
}

function keepTrying(): void {
  window.setTimeout(() => {
    void reconnect().then((isBack) => {
      if (!isBack) keepTrying();
    });
  }, RETRY_MS);
}

async function recover(): Promise<void> {
  const hasJustReconnected = performance.now() - lastRemount < REMOUNT_PAUSE_MS;
  if (!hasJustReconnected && (await reconnect())) return;
  if (mayReload()) {
    window.location.reload();
    return;
  }
  if (current.isStuck) return;
  publish({ ...current, isStuck: true });
  keepTrying();
}

export function recoverStorage(): Promise<void> {
  running ??= recover().finally(() => {
    running = undefined;
  });
  return running;
}

/** Prüft bei jeder Rückkehr zur App, ob die Datenbank noch antwortet. */
export function watchStorage(): void {
  const check = async () => {
    if (document.visibilityState === 'visible' && !(await isAnswering())) await recoverStorage();
  };
  document.addEventListener('visibilitychange', () => void check());
  window.addEventListener('pageshow', ({ persisted }) => {
    if (persisted) void check();
  });
}
