import { assetUrl } from './assets';

/** SigLIP 2 von Google (Apache 2.0), nur der Bildteil. */
const MODEL_URL = 'models/siglip2-b16.onnx';
const WASM_URL = 'wasm/ort-wasm-simd-threaded.wasm';
const CACHE_NAME = 'fotoerkennung-v3';
const OLD_CACHES = ['offline-erkennung-v1'];

/** Eingabe, mit der das Modell trainiert wurde. */
export const INPUT = { size: 224, mean: 0.5, std: 0.5 };
export const OUTPUT_NAME = 'pooler_output';

export const OFFLINE_MODEL_MB = 78;

export async function isOfflineModelInstalled(): Promise<boolean> {
  if (!('caches' in globalThis)) return false;
  return Boolean(await (await caches.open(CACHE_NAME)).match(assetUrl(MODEL_URL)));
}

/** Lädt das Modell einmalig aufs Gerät. `onProgress` erhält Werte von 0 bis 1. */
export async function installOfflineModel(onProgress: (share: number) => void): Promise<void> {
  await Promise.all(OLD_CACHES.map((name) => caches.delete(name)));
  const cache = await caches.open(CACHE_NAME);
  await cache.add(assetUrl(WASM_URL));

  const response = await fetch(assetUrl(MODEL_URL));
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
  await cache.put(assetUrl(MODEL_URL), new Response(response.body.pipeThrough(counter)));
}

export async function removeOfflineModel(): Promise<void> {
  await caches.delete(CACHE_NAME);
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
