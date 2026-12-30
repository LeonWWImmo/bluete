import { useSyncExternalStore } from 'react';

/** Chrome bietet die Installation über dieses Ereignis an, Safari kennt es nicht. */
interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
}

/** `prompt`: Ein Knopf genügt. Sonst braucht es den Weg über das Menü des Browsers. */
export type InstallWay = 'installed' | 'prompt' | 'iphone' | 'android' | 'computer';

let promptEvent: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const setPrompt = (event: InstallPromptEvent | null) => {
  promptEvent = event;
  listeners.forEach((notify) => notify());
};

/** So früh wie möglich aufrufen, Chrome meldet sich nur einmal. */
export function watchInstall(): void {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    setPrompt(event as InstallPromptEvent);
  });
  window.addEventListener('appinstalled', () => setPrompt(null));
}

export const isInstalled = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as { standalone?: boolean }).standalone === true;

function installWay(): InstallWay {
  if (isInstalled()) return 'installed';
  if (promptEvent) return 'prompt';
  const { userAgent, maxTouchPoints } = navigator;
  // Das iPad gibt sich als Mac aus, hat aber einen Touchscreen.
  if (/iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1)) {
    return 'iphone';
  }
  return /Android/.test(userAgent) ? 'android' : 'computer';
}

const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => listeners.delete(notify);
};
export const useInstallWay = () => useSyncExternalStore(subscribe, installWay);

export async function install(): Promise<void> {
  await promptEvent?.prompt();
  // Jedes Angebot gilt nur einmal.
  setPrompt(null);
}
