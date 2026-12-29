import { db, photoBlob } from '../data/db';
import { resolveWaiting, waitingMeals } from '../data/repository';
import type { Meal } from '../domain/meals';
import { cloudState, RecognitionError, recognizeInCloud } from './cloudRecognition';
import { lookupProduct, productToItem } from './products';

const MAX_FAILED_ATTEMPTS = 3;

async function resolveCode({ id }: Meal, code: string): Promise<void> {
  const lookup = await lookupProduct(code);
  if (lookup.state === 'offline') return;
  if (lookup.state === 'unknown') {
    await resolveWaiting(id, { title: 'Unbekanntes Produkt', status: 'review' });
    return;
  }
  const { product } = lookup;
  await resolveWaiting(id, {
    title: product.name,
    items: [productToItem(product)],
    status: 'review',
  });
}

async function resolvePhoto(meal: Meal): Promise<void> {
  const photo = meal.photoId ? await db.photos.get(meal.photoId) : undefined;
  if (!photo) {
    await resolveWaiting(meal.id, { status: 'review' });
    return;
  }
  try {
    const { title, items } = await recognizeInCloud(photoBlob(photo));
    await resolveWaiting(meal.id, { title, items, status: 'review' });
  } catch (error) {
    if (!(error instanceof RecognitionError)) throw error;
    if (error.kind === 'unavailable') return;
    const failedAttempts = (meal.failedAttempts ?? 0) + 1;
    const giveUp = error.kind === 'rejected' || failedAttempts >= MAX_FAILED_ATTEMPTS;
    await resolveWaiting(meal.id, {
      failedAttempts,
      ...(giveUp && { title: 'Nicht erkannt', status: 'review' }),
    });
  }
}

async function processOnce(): Promise<void> {
  const meals = await waitingMeals();
  if (meals.length === 0) return;
  const cloudReady = (await cloudState()) === 'ready';
  for (const meal of meals) {
    if (meal.pendingCode) await resolveCode(meal, meal.pendingCode);
    else if (cloudReady) await resolvePhoto(meal);
  }
}

let running = false;
let runAgain = false;

/** Holt alles nach, was noch auf eine Auswertung wartet. */
export async function processQueue(): Promise<void> {
  if (!navigator.onLine) return;
  if (running) {
    runAgain = true;
    return;
  }
  running = true;
  try {
    do {
      runAgain = false;
      await processOnce();
    } while (runAgain);
  } finally {
    running = false;
  }
}

/** Startet die Warteschlange beim Öffnen, bei neuem Empfang und bei jeder Rückkehr zur App. */
export function watchQueue(): () => void {
  const run = () => void processQueue();
  const onVisible = () => {
    if (document.visibilityState === 'visible') run();
  };
  run();
  window.addEventListener('online', run);
  document.addEventListener('visibilitychange', onVisible);
  return () => {
    window.removeEventListener('online', run);
    document.removeEventListener('visibilitychange', onVisible);
  };
}
