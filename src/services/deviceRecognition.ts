import type { InferenceSession, TypedTensor } from 'onnxruntime-web/wasm';
import { db } from '../data/db';
import { itemsFromIds, loadAllFoods } from '../domain/foods';
import type { MealItem } from '../domain/meals';
import type { PlatePart } from '../domain/plate';
import { likelyEntries, scoreEntries, type HeadEntry } from '../domain/recognitionHead';
import { INPUT, isOfflineModelInstalled, OUTPUT_NAME, readOfflineModel } from './offlineModel';
import { normalizeVector, rankBySimilarity } from './vectors';

/** Ein Begriff aus dem Katalog, etwa "Reis" oder "Pizza", mit üblicher Portion. */
export interface Guess extends PlatePart {
  /** Die Erkennung ist sich sicher genug, um ihn gleich einzutragen. */
  isLikely: boolean;
}

/** Eine frühere eigene Mahlzeit, mit den damals angepassten Mengen. */
export interface KnownMeal {
  title: string;
  items: MealItem[];
  /** Ähnlich genug, um sie gleich einzutragen. Sonst wird sie nur angeboten. */
  isLikely: boolean;
}

export interface Recognition {
  known: KnownMeal | null;
  guesses: Guess[];
}

const GUESS_COUNT = 8;
/** Unter dieser Wahrscheinlichkeit lohnt sich ein Vorschlag nicht mehr. */
const MIN_PROBABILITY = 0.02;
/**
 * Ähnlichkeit zu einem früheren Foto. Gemessen an 3000 Fotos: Ab 0.9 liegt in 7 von 10 Fällen genau
 * dasselbe auf dem Teller, ab 0.94 in fast 9 von 10.
 */
const KNOWN_MEAL = { offer: 0.9, enter: 0.94 };

let sessionPromise: Promise<InferenceSession> | undefined;

async function createSession(): Promise<InferenceSession> {
  const [ort, { model, wasm }] = await Promise.all([
    import('onnxruntime-web/wasm'),
    readOfflineModel(),
  ]);
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmBinary = wasm;
  return ort.InferenceSession.create(model, { executionProviders: ['wasm'] });
}

function loadSession(): Promise<InferenceSession> {
  sessionPromise ??= createSession().catch((error: unknown) => {
    sessionPromise = undefined;
    throw error;
  });
  return sessionPromise;
}

/** Quadratischer Ausschnitt aus der Mitte als normalisierte Farbkanäle, wie beim Training. */
async function toModelInput(photo: Blob): Promise<Float32Array> {
  const { size, mean, std } = INPUT;
  const bitmap = await createImageBitmap(photo);
  const edge = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('Canvas nicht verfügbar');
  context.imageSmoothingQuality = 'high';
  context.drawImage(
    bitmap,
    (bitmap.width - edge) / 2,
    (bitmap.height - edge) / 2,
    edge,
    edge,
    0,
    0,
    size,
    size,
  );
  bitmap.close();
  const { data } = context.getImageData(0, 0, size, size);
  const pixels = size * size;
  const input = new Float32Array(3 * pixels);
  for (let pixel = 0; pixel < pixels; pixel += 1) {
    for (let channel = 0; channel < 3; channel += 1) {
      input[channel * pixels + pixel] = (data[pixel * 4 + channel] / 255 - mean) / std;
    }
  }
  return input;
}

async function embed(photo: Blob): Promise<Float32Array> {
  const [session, input, { Tensor }] = await Promise.all([
    loadSession(),
    toModelInput(photo),
    import('onnxruntime-web/wasm'),
  ]);
  const output = await session.run({
    pixel_values: new Tensor('float32', input, [1, 3, INPUT.size, INPUT.size]),
  });
  return normalizeVector((output[OUTPUT_NAME] as TypedTensor<'float32'>).data);
}

async function classify(embedding: Float32Array): Promise<Guess[]> {
  const { default: head } = await import('../data/recognition.json');
  const weights = Int8Array.from(atob(head.weights), (char) => char.charCodeAt(0));
  const scored = scoreEntries(embedding, head.entries as unknown as HeadEntry[], weights);
  const likely = likelyEntries(scored, head.threshold);
  const best = scored
    .filter(({ entry, probability }) => probability >= MIN_PROBABILITY || likely.has(entry))
    .slice(0, GUESS_COUNT);
  // Kennungen mit Buchstaben stehen im grossen Verzeichnis, das erst bei Bedarf geladen wird.
  if (best.some(({ entry }) => entry.items.some(([foodId]) => typeof foodId === 'string'))) {
    await loadAllFoods();
  }
  return best.map(({ entry }) => ({
    name: entry.name,
    items: itemsFromIds(entry.items.map(([foodId, grams]) => ({ foodId, grams }))),
    family: entry.family,
    covers: entry.covers,
    isLikely: likely.has(entry),
  }));
}

/** Sucht das ähnlichste frühere Foto. So lernt die Erkennung aus jeder bestätigten Mahlzeit. */
async function findKnownMeal(embedding: Float32Array, photoId: string): Promise<KnownMeal | null> {
  const photos = await db.photos
    .filter(({ id, embedding: other }) => id !== photoId && other?.length === embedding.length)
    .toArray();
  const [best] = rankBySimilarity(embedding, photos, (photo) => photo.embedding as Float32Array);
  if (!best || best.score < KNOWN_MEAL.offer) return null;
  const meal = await db.meals.filter(({ photoId: id }) => id === best.entry.id).first();
  if (meal?.status !== 'ready' || meal.items.length === 0) return null;
  return { title: meal.title, items: meal.items, isLikely: best.score >= KNOWN_MEAL.enter };
}

export async function recognizeOnDevice(
  photo: Blob,
  photoId: string,
): Promise<(Recognition & { embedding: Float32Array }) | null> {
  if (!(await isOfflineModelInstalled())) return null;
  const embedding = await embed(photo);
  const [known, guesses] = await Promise.all([
    findKnownMeal(embedding, photoId),
    classify(embedding),
  ]);
  return { embedding, known, guesses };
}
