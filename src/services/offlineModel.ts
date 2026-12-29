const MODEL_URL = '/models/clip-vit-b32.onnx';
const WASM_URL = '/wasm/ort-wasm-simd-threaded.wasm';
const CACHE_NAME = 'offline-erkennung-v1';

export const OFFLINE_MODEL_MB = 104;

export async function isOfflineModelInstalled(): Promise<boolean> {
  if (!('caches' in globalThis)) return false;
  return Boolean(await (await caches.open(CACHE_NAME)).match(MODEL_URL));
}

/** Lädt das Modell einmalig aufs Gerät. `onProgress` erhält Werte von 0 bis 1. */
export async function installOfflineModel(onProgress: (share: number) => void): Promise<void> {
  const cache = await caches.open(CACHE_NAME);
  await cache.add(WASM_URL);

  const response = await fetch(MODEL_URL);
  // Vite und viele Hoster antworten bei fehlenden Dateien mit der Startseite statt mit 404.
  if (!response.ok || !response.body || response.headers.get('content-type')?.includes('html')) {
    throw new Error('Modell nicht gefunden');
  }
  const total = Number(response.headers.get('content-length')) || OFFLINE_MODEL_MB * 1e6;
  let received = 0;
  const counter = new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      received += chunk.byteLength;
      onProgress(Math.min(1, received / total));
      controller.enqueue(chunk);
    },
  });
  await cache.put(MODEL_URL, new Response(response.body.pipeThrough(counter)));
}

export async function removeOfflineModel(): Promise<void> {
  await caches.delete(CACHE_NAME);
}

async function readCached(url: string): Promise<ArrayBuffer> {
  const response = await (await caches.open(CACHE_NAME)).match(url);
  if (!response) throw new Error('Offline-Erkennung ist nicht installiert');
  return response.arrayBuffer();
}

export const readOfflineModel = async () => ({
  model: await readCached(MODEL_URL),
  wasm: await readCached(WASM_URL),
});
