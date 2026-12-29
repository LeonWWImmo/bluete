import { useSyncExternalStore } from 'react';

export type Screen = 'heute' | 'essen' | 'aufnehmen' | 'suchen' | 'mahlzeit' | 'garten' | 'bedarf';

const SCREENS: readonly string[] = [
  'heute',
  'essen',
  'aufnehmen',
  'suchen',
  'mahlzeit',
  'garten',
  'bedarf',
];

export interface Route {
  screen: Screen;
  /** Kalendertag oder ID der Mahlzeit, je nach Bildschirm. */
  param?: string;
}

/** Adressen im #-Teil: Damit funktioniert die Zurück-Geste, und die App braucht keinen Server. */
export function parseRoute(hash: string): Route {
  const [screen, param] = hash.replace(/^#\/?/, '').split('/');
  if (!SCREENS.includes(screen)) return { screen: 'heute' };
  return { screen: screen as Screen, ...(param && { param: decodeURIComponent(param) }) };
}

export const hrefFor = (screen: Screen, param?: string) =>
  `#/${screen}${param ? `/${encodeURIComponent(param)}` : ''}`;

export const navigate = (screen: Screen, param?: string) => {
  window.location.hash = hrefFor(screen, param);
};

/** Ersetzt den aktuellen Schritt, damit "Zurück" ihn überspringt. */
export const redirect = (screen: Screen, param?: string) =>
  window.location.replace(hrefFor(screen, param));

export const goBack = () => {
  if (window.history.length > 1) window.history.back();
  else navigate('heute');
};

const subscribe = (notify: () => void) => {
  window.addEventListener('hashchange', notify);
  return () => window.removeEventListener('hashchange', notify);
};

export const useRoute = () =>
  parseRoute(useSyncExternalStore(subscribe, () => window.location.hash));
