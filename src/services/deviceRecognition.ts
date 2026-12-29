import type { InferenceSession, TypedTensor } from 'onnxruntime-web/wasm';
import { db } from '../data/db';
import { itemsFromIds } from '../domain/foods';
import type { MealItem } from '../domain/meals';
import { isOfflineModelInstalled, readOfflineModel } from './offlineModel';
import { normalizeVector, rankBySimilarity } from './vectors';

export interface Suggestion {
  title: string;
  items: MealItem[];
  /** Aus einer früheren eigenen Mahlzeit, mit den damals angepassten Mengen. */
  known: boolean;
}

export interface DeviceResult {
  embedding: Float32Array;
  suggestions: Suggestion[];
}

const INPUT_SIZE = 224;
/** Normalisierung, mit der CLIP trainiert wurde. */
const MEAN = [0.48145466, 0.4578275, 0.40821073];
const STD = [0.26862954, 0.26130258, 0.27577711];
const SUGGESTION_COUNT = 5;
/** Ab dieser Ähnlichkeit gilt ein Foto als dieselbe Mahlzeit wie früher. */
const KNOWN_MEAL_THRESHOLD = 0.9;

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

/** Quadratischer Ausschnitt aus der Mitte, 224 × 224, als normalisierte Farbkanäle. */
async function toModelInput(photo: Blob): Promise<Float32Array> {
  const bitmap = await createImageBitmap(photo);
  const edge = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = INPUT_SIZE;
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
    INPUT_SIZE,
    INPUT_SIZE,
  );
  bitmap.close();
  const { data } = context.getImageData(0, 0, INPUT_SIZE, INPUT_SIZE);
  const pixels = INPUT_SIZE * INPUT_SIZE;
  const input = new Float32Array(3 * pixels);
  for (let pixel = 0; pixel < pixels; pixel += 1) {
    for (let channel = 0; channel < 3; channel += 1) {
      const value = data[pixel * 4 + channel] / 255;
      input[channel * pixels + pixel] = (value - MEAN[channel]) / STD[channel];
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
    pixel_values: new Tensor('float32', input, [1, 3, INPUT_SIZE, INPUT_SIZE]),
  });
  return normalizeVector((output.image_embeds as TypedTensor<'float32'>).data);
}

async function loadCatalog() {
  const [{ default: dishes }, { default: embeddings }] = await Promise.all([
    import('../data/catalog.json'),
    import('../data/catalog-embeddings.json'),
  ]);
  const bytes = Int8Array.from(atob(embeddings.int8), (char) => char.charCodeAt(0));
  return dishes.map((dish, index) => ({
    ...dish,
    vector: normalizeVector(
      bytes.subarray(index * embeddings.dimensions, (index + 1) * embeddings.dimensions),
    ),
  }));
}

async function findKnownMeal(embedding: Float32Array): Promise<Suggestion[]> {
  const photos = await db.photos.filter((photo) => Boolean(photo.embedding)).toArray();
  const [best] = rankBySimilarity(
    embedding,
    photos,
    (photo) => photo.embedding ?? new Float32Array(embedding.length),
  );
  if (!best || best.score < KNOWN_MEAL_THRESHOLD) return [];
  const meal = await db.meals.filter(({ photoId }) => photoId === best.entry.id).first();
  if (!meal || meal.items.length === 0) return [];
  return [{ title: meal.title, items: meal.items, known: true }];
}

export async function recognizeOnDevice(photo: Blob): Promise<DeviceResult | null> {
  if (!(await isOfflineModelInstalled())) return null;
  const embedding = await embed(photo);
  const [known, catalog] = await Promise.all([findKnownMeal(embedding), loadCatalog()]);
  const suggestions = rankBySimilarity(embedding, catalog, (dish) => dish.vector)
    .slice(0, SUGGESTION_COUNT)
    .map(({ entry }) => ({
      title: entry.name,
      items: itemsFromIds(
        (entry.items as [number, number][]).map(([foodId, grams]) => ({ foodId, grams })),
      ),
      known: false,
    }))
    .filter(({ title }) => title !== known[0]?.title);
  return { embedding, suggestions: [...known, ...suggestions] };
}
