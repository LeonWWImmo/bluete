import { useSyncExternalStore } from 'react';
import pack from '../data/productPack.json';
import { normalizeText } from '../domain/foods';
import { fullCode, shardOf, SHARDS, unpackProduct, type Product } from '../domain/products';
import { assetUrl } from './assets';

/** Produkte aus der Schweiz, Deutschland und Österreich, damit Scannen ohne Netz geht. */
export const PACK_COUNT = pack.count;

const PREFIX = 'produkte-';
const CACHE_NAME = `${PREFIX}${pack.version}`;
const SEARCH_FILE = 'suche';
/** Erst wenn die App ruhig läuft und in kleinen Schritten, damit nichts anderes wartet. */
const START_DELAY_MS = 8_000;
const PAUSE_MS = 150;
const AT_ONCE = 4;
/** GitHub setzt manchmal für eine einzelne Datei aus. */
const RETRY_MS = 60_000;

const urlOf = (name: string | number) => assetUrl(`produkte/${name}.txt?v=${pack.version}`);
const hasCache = () => 'caches' in globalThis;

async function download(cache: Cache, name: string | number): Promise<boolean> {
  const response = await fetch(urlOf(name)).catch(() => null);
  // Vite und viele Hoster antworten bei fehlenden Dateien mit der Startseite statt mit 404.
  if (!response?.ok || response.headers.get('content-type')?.includes('html')) return false;
  await cache.put(urlOf(name), response);
  return true;
}

async function readFile(name: string | number, mayLoad: boolean): Promise<string | null> {
  if (!hasCache()) return null;
  const cache = await caches.open(CACHE_NAME);
  const url = urlOf(name);
  const saved = await cache.match(url);
  if (saved) return saved.text();
  if (!mayLoad) return null;
  return (await download(cache, name)) ? ((await cache.match(url))?.text() ?? null) : null;
}

/** Sucht eine Nummer im Paket. `mayLoad` holt den passenden Teil bei Bedarf aus dem Netz. */
export async function findInPack(input: string, mayLoad = false): Promise<Product | null> {
  const code = fullCode(input);
  try {
    const text = await readFile(shardOf(code), mayLoad);
    const start = text?.indexOf(`\n${code}\t`) ?? -1;
    if (!text || start < 0) return null;
    return unpackProduct(text.slice(start + 1, text.indexOf('\n', start + 1)));
  } catch {
    return null;
  }
}

interface SearchIndex {
  rows: string[];
  names: string[];
}
let index: Promise<SearchIndex | null> | undefined;

async function loadIndex(): Promise<SearchIndex | null> {
  const text = await readFile(SEARCH_FILE, true);
  if (!text) return null;
  const rows = text.split('\n').filter(Boolean);
  return { rows, names: rows.map((row) => ` ${normalizeText(row.split('\t', 2)[1])}`) };
}

/** Bekannte Markenprodukte nach Namen, das Beliebteste zuerst. */
export async function searchPack(query: string, limit: number): Promise<Product[]> {
  index ??= loadIndex().catch(() => null);
  const loaded = await index;
  if (!loaded) {
    index = undefined;
    return [];
  }
  const terms = normalizeText(query).split(' ').filter(Boolean);
  if (terms.length === 0) return [];
  const { rows, names } = loaded;
  const starts: string[] = [];
  const contains: string[] = [];
  for (let i = 0; i < names.length && starts.length < limit; i += 1) {
    if (terms.every((term) => names[i].includes(` ${term}`))) starts.push(rows[i]);
    else if (contains.length < limit && terms.every((term) => names[i].includes(term)))
      contains.push(rows[i]);
  }
  return [...starts, ...contains].slice(0, limit).map(unpackProduct);
}

export type PackState = 'missing' | 'loading' | 'ready';
let state: PackState = 'missing';
const listeners = new Set<() => void>();
const publish = (next: PackState) => {
  state = next;
  listeners.forEach((notify) => notify());
};
const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => listeners.delete(notify);
};
export const usePackState = () => useSyncExternalStore(subscribe, () => state);

const FILES = [SEARCH_FILE, ...Array.from({ length: SHARDS }, (_, shard) => shard)];
const missingFiles = async () => {
  const cache = await caches.open(CACHE_NAME);
  const saved = new Set((await cache.keys()).map(({ url }) => url));
  return FILES.filter((name) => !saved.has(new URL(urlOf(name), window.location.href).href));
};

async function removeOldPacks(): Promise<void> {
  const names = await caches.keys();
  const old = names.filter((name) => name.startsWith(PREFIX) && name !== CACHE_NAME);
  await Promise.all(old.map((name) => caches.delete(name)));
}

let running = false;

/** Unsichtbar oder ohne Netz lohnt sich kein Versuch, dafür gibt es die Ereignisse unten. */
const mayDownload = () => {
  const { connection } = navigator as { connection?: { saveData?: boolean } };
  return navigator.onLine && document.visibilityState === 'visible' && !connection?.saveData;
};
export const isReady = () => state === 'ready';

/** Holt, was noch fehlt. Bricht es ab, geht es beim nächsten Mal dort weiter. */
async function install(): Promise<void> {
  running = true;
  try {
    const missing = await missingFiles();
    if (missing.length > 0) {
      if (!mayDownload()) return;
      publish('loading');
      const cache = await caches.open(CACHE_NAME);
      let failed = 0;
      for (let i = 0; i < missing.length; i += AT_ONCE) {
        if (document.visibilityState === 'hidden') return publish('missing');
        const next = missing.slice(i, i + AT_ONCE).map((name) => download(cache, name));
        failed += (await Promise.all(next)).filter((isSaved) => !isSaved).length;
        // Ein Ausfall hält den Rest nicht auf. Fehlt alles, ist das Netz weg.
        if (failed > AT_ONCE) return publish('missing');
        await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
      }
    }
    if ((await missingFiles()).length > 0) return publish('missing');
    publish('ready');
    await removeOldPacks();
  } catch {
    publish('missing');
  } finally {
    running = false;
  }
}

/** Lädt das Paket von selbst, nach der Fotoerkennung. */
export function watchProductPack(onReady: () => void): () => void {
  let timer = 0;
  let isActive = true;
  const run = async () => {
    if (running || isReady() || !hasCache()) return;
    await install();
    if (isReady()) onReady();
    if (isActive && !isReady() && mayDownload()) plan(RETRY_MS);
  };
  const plan = (delay = START_DELAY_MS) => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => void run(), delay);
  };
  const planSoon = () => plan();
  plan();
  window.addEventListener('online', planSoon);
  document.addEventListener('visibilitychange', planSoon);
  return () => {
    isActive = false;
    window.clearTimeout(timer);
    window.removeEventListener('online', planSoon);
    document.removeEventListener('visibilitychange', planSoon);
  };
}
