import { resolveWaiting, waitingMeals } from '../data/repository';
import { productToItem } from '../domain/products';
import { lookupProduct } from './products';

async function resolveCode(id: string, code: string): Promise<void> {
  const lookup = await lookupProduct(code);
  if (lookup.state === 'offline') return;
  if (lookup.state !== 'found') {
    const title = lookup.state === 'incomplete' ? lookup.draft.name : 'Unbekanntes Produkt';
    await resolveWaiting(id, { title, status: 'review' });
    return;
  }
  const { product } = lookup;
  await resolveWaiting(id, {
    title: product.name,
    items: [productToItem(product)],
    status: 'review',
  });
}

let running = false;

/** Schlägt gemerkte Strichcodes nach, sobald Netz da ist. Fotos brauchen kein Netz. */
export async function processQueue(): Promise<void> {
  if (!navigator.onLine || running) return;
  running = true;
  try {
    for (const { id, pendingCode } of await waitingMeals()) {
      if (pendingCode) await resolveCode(id, pendingCode);
    }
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
