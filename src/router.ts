import { useSyncExternalStore } from 'react';

const SCREENS = [
  'heute',
  'essen',
  'aufnehmen',
  'suchen',
  'mahlzeit',
  'rezepte',
  'rezept',
  'einkauf',
  'vorrat',
  'backen',
  'training',
  'garten',
  'koerper',
  'blutwerte',
  'blutwert',
  'befund',
  'gewicht',
  'besonderheiten',
  'bedarf',
  'sicherung',
  'widget',
] as const;

export type Screen = (typeof SCREENS)[number];

const isScreen = (name: string): name is Screen => (SCREENS as readonly string[]).includes(name);

export interface Route {
  screen: Screen;
  /** Kalendertag, Mahlzeit, Rezept, Thema, Blutwert oder Ansicht, je nach Bildschirm. */
  param?: string;
}

/** Kaputte Adressen dürfen die App nicht anhalten. */
function decode(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

/** Adressen im #-Teil: Damit funktioniert die Zurück-Geste, und die App braucht keinen Server. */
export function parseRoute(hash: string): Route {
  const [screen, param] = hash.replace(/^#\/?/, '').split('/');
  if (!isScreen(screen)) return { screen: 'heute' };
  return { screen, ...(param && { param: decode(param) }) };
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
