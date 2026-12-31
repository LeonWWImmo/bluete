import { useSyncExternalStore } from 'react';
import { assetUrl } from './assets';

/** SigLIP 2 von Google (Apache 2.0), nur der Bildteil. */
const MODEL_URL = 'models/siglip2-b16.onnx';
const WASM_URL = 'wasm/ort-wasm-simd-threaded.wasm';
const CACHE_NAME = 'fotoerkennung-v3';
/** Angefangenes liegt hier, damit ein Unterbruch nicht von vorne beginnt. */
const PARTS_CACHE = 'fotoerkennung-v3-teile';
const OLD_CACHES = ['offline-erkennung-v1'];
const PART_BYTES = 2 * 1024 * 1024;

/** Eingabe, mit der das Modell trainiert wurde. */
export const INPUT = { size: 224, mean: 0.5, std: 0.5 };
export const OUTPUT_NAME = 'pooler_output';

export const OFFLINE_MODEL_MB = 78;

export type ModelState =
  | { state: 'missing' }
  | { state: 'loading'; share: number }
  | { state: 'failed' }
  | { state: 'ready' };

/** Steht auf "aus", wenn jemand die Erkennung selbst entfernt hat. */
const AUTO_KEY = 'fotoerkennung-automatisch';
/** Erst in Ruhe starten lassen, dann laden. */
const AUTO_DELAY_MS = 20_000;
/** Atempause zwischen zwei Stücken, damit Einträge und Seiten nicht warten müssen. */
const PART_PAUSE_MS = 250;

let current: ModelState = { state: 'missing' };
let running: Promise<void> | undefined;
const listeners = new Set<() => void>();
const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => listeners.delete(notify);
};
const publish = (next: ModelState) => {
  current = next;
  listeners.forEach((notify) => notify());
};
export const useModelState = () => useSyncExternalStore(subscribe, () => current);

/** Wartet, bis die Erkennung geladen ist. */
export const whenModelReady = () =>
  new Promise<void>((resolve) => {
    const check = () => {
      if (current.state !== 'ready') return;
      listeners.delete(check);
      resolve();
    };
    listeners.add(check);
    check();
  });

export async function isOfflineModelInstalled(): Promise<boolean> {
  if (!('caches' in globalThis)) return false;
  return Boolean(await (await caches.open(CACHE_NAME)).match(assetUrl(MODEL_URL)));
}

/** Holt ein Stück der Datei. `total` ist die Grösse der ganzen Datei. */
async function fetchPart(url: string, from: number): Promise<{ part: Blob; total: number }> {
  const response = await fetch(url, {
    headers: { Range: `bytes=${from}-${from + PART_BYTES - 1}` },
  });
  // Vite und viele Hoster antworten bei fehlenden Dateien mit der Startseite statt mit 404.
  if (!response.ok || response.headers.get('content-type')?.includes('html')) {
    throw new Error(`Nicht gefunden: ${url}`);
  }
  const part = await response.blob();
  // Ohne Teilstücke schickt der Server gleich alles.
  if (response.status !== 206) return { part, total: part.size };
  const total = Number(response.headers.get('content-range')?.split('/')[1]);
  if (!total) throw new Error('Grösse unbekannt');
  return { part, total };
}

async function downloadFile(file: string, onBytes: (bytes: number) => void): Promise<void> {
  const url = assetUrl(file);
  const cache = await caches.open(CACHE_NAME);
  const done = await cache.match(url);
  if (done) return onBytes((await done.blob()).size);

  const store = await caches.open(PARTS_CACHE);
  const parts: Blob[] = [];
  let received = 0;
  let total = Infinity;
  while (received < total) {
    const key = `${url}?ab=${received}`;
    const saved = await store.match(key);
    const loaded = saved
      ? { part: await saved.blob(), total: Number(saved.headers.get('x-total')) }
      : await fetchPart(url, received);
    if (!saved) {
      await store.put(
        key,
        new Response(loaded.part, { headers: { 'x-total': String(loaded.total) } }),
      );
    }
    if (loaded.part.size === 0) throw new Error('Leeres Stück');
    parts.push(loaded.part);
    received += loaded.part.size;
    total = loaded.total;
    onBytes(loaded.part.size);
    if (!saved) await new Promise((resolve) => setTimeout(resolve, PART_PAUSE_MS));
  }
  await cache.put(url, new Response(new Blob(parts)));
}

async function download(): Promise<void> {
  await Promise.all(OLD_CACHES.map((name) => caches.delete(name)));
  let received = 0;
  const onBytes = (bytes: number) => {
    received += bytes;
    publish({ state: 'loading', share: Math.min(1, received / (OFFLINE_MODEL_MB * 1e6)) });
  };
  // Das Modell zuletzt: Erst wenn es da ist, gilt die Erkennung als eingerichtet.
  await downloadFile(WASM_URL, onBytes);
  await downloadFile(MODEL_URL, onBytes);
  await caches.delete(PARTS_CACHE);
}

/** Lädt die Erkennung einmalig aufs Gerät. Läuft sie schon, zählt der laufende Vorgang. */
export function installOfflineModel(): Promise<void> {
  running ??= (async () => {
    localStorage.removeItem(AUTO_KEY);
    publish({ state: 'loading', share: 0 });
    try {
      await download();
      publish({ state: 'ready' });
    } catch (error) {
      console.warn('Fotoerkennung nicht geladen', error);
      publish({ state: 'failed' });
    } finally {
      running = undefined;
    }
  })();
  return running;
}

const savesData = () =>
  (navigator as { connection?: { saveData?: boolean } }).connection?.saveData === true;

async function installIfWanted(): Promise<void> {
  if (running || current.state === 'ready' || !('caches' in globalThis)) return;
  if (await isOfflineModelInstalled()) return publish({ state: 'ready' });
  const isWanted = localStorage.getItem(AUTO_KEY) !== 'aus' && !savesData();
  if (isWanted && navigator.onLine && document.visibilityState === 'visible') {
    await installOfflineModel();
  }
}

/** Lädt die Erkennung von selbst und macht weiter, sobald wieder Netz da ist. */
export function watchOfflineModel(): () => void {
  let timer = 0;
  const check = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => void installIfWanted(), AUTO_DELAY_MS);
  };
  check();
  // Ob sie schon da ist, zählt sofort.
  void isOfflineModelInstalled().then((isInstalled) => {
    if (isInstalled && !running) publish({ state: 'ready' });
  });
  window.addEventListener('online', check);
  document.addEventListener('visibilitychange', check);
  return () => {
    window.clearTimeout(timer);
    window.removeEventListener('online', check);
    document.removeEventListener('visibilitychange', check);
  };
}

export async function removeOfflineModel(): Promise<void> {
  localStorage.setItem(AUTO_KEY, 'aus');
  await Promise.all([caches.delete(CACHE_NAME), caches.delete(PARTS_CACHE)]);
  publish({ state: 'missing' });
}

async function readCached(url: string): Promise<ArrayBuffer> {
  const response = await (await caches.open(CACHE_NAME)).match(assetUrl(url));
  if (!response) throw new Error('Offline-Erkennung ist nicht installiert');
  return response.arrayBuffer();
}

export const readOfflineModel = async () => ({
  model: await readCached(MODEL_URL),
  wasm: await readCached(WASM_URL),
});
