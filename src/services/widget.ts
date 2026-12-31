import { useSyncExternalStore } from 'react';
import { androidWidgetUrl, iphoneWidgetUrl } from '../domain/widget';

const KEY = 'bluete-widget';
export const WIDGET_MISSING = 'fehlt';

export type Phone = 'android' | 'iphone' | 'computer';

export function phoneOf({ userAgent, maxTouchPoints } = navigator): Phone {
  if (/Android/.test(userAgent)) return 'android';
  // Das iPad gibt sich als Mac aus, hat aber einen Touchscreen.
  const isApple =
    /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
  return isApple ? 'iphone' : 'computer';
}

const listeners = new Set<() => void>();
const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => listeners.delete(notify);
};
const read = () => localStorage.getItem(KEY);

/** Zuletzt übergebene Werte, `null` ohne eingerichtetes Widget. */
export const useSentToWidget = () => useSyncExternalStore(subscribe, read);

function remember(query: string | null): void {
  if (query === null) localStorage.removeItem(KEY);
  else localStorage.setItem(KEY, query);
  listeners.forEach((notify) => notify());
}

export const disconnectWidget = () => remember(null);

/** Übergibt die Werte. Das geht nur kurz nach einem Tipp, sonst blockiert es der Browser. */
export function sendToWidget(query: string, isFirst = false): void {
  remember(query);
  const address = isFirst ? `${query}&neu=1` : query;
  const fallback = `${window.location.href.replace(/#.*/, '')}#/widget/${WIDGET_MISSING}`;
  window.location.href =
    phoneOf() === 'android' ? androidWidgetUrl(address, fallback) : iphoneWidgetUrl(address);
}
