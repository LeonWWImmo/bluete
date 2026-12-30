import { useSyncExternalStore } from 'react';
import { registerSW } from 'virtual:pwa-register';
import { showToast } from '../ui/toastStore';

const VERSION_KEY = 'bluete-version';
/** So lange nach dem Öffnen stört ein Neuladen niemanden. */
const LAUNCH_MS = 8000;

let isReady = false;
let registration: ServiceWorkerRegistration | undefined;
let apply: (() => Promise<void>) | undefined;
const listeners = new Set<() => void>();

/** Nie mitten in einer Eingabe: nur auf den Hauptseiten und ohne offenen Dialog. */
const isIdle = () =>
  document.querySelector('nav') !== null && document.querySelector('dialog[open]') === null;

export const applyUpdate = () => apply?.();

/**
 * Hält die App aktuell. Eine neue Version lädt im Hintergrund und übernimmt beim Öffnen oder beim
 * Zurückkehren. Die Einträge liegen in der Datenbank und bleiben unberührt.
 */
export function startUpdates(): void {
  apply = registerSW({
    onNeedRefresh() {
      isReady = true;
      listeners.forEach((notify) => notify());
      if (performance.now() < LAUNCH_MS && isIdle()) void applyUpdate();
    },
    onRegisteredSW: (_, registered) => {
      registration = registered;
    },
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (isReady && isIdle()) void applyUpdate();
    else void checkForUpdate();
  });

  const previous = localStorage.getItem(VERSION_KEY);
  localStorage.setItem(VERSION_KEY, __APP_VERSION__);
  if (previous && previous !== __APP_VERSION__) {
    showToast({ text: `Aktualisiert auf Version ${__APP_VERSION__}` });
  }
}

/** Fragt nach einer neuen Version. `false`, wenn das gerade nicht geht, etwa ohne Netz. */
export async function checkForUpdate(): Promise<boolean> {
  if (!registration) return false;
  try {
    await registration.update();
    return true;
  } catch {
    return false;
  }
}

const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => listeners.delete(notify);
};
export const useUpdateReady = () => useSyncExternalStore(subscribe, () => isReady);
