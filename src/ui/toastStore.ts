import { useSyncExternalStore } from 'react';

export interface ToastMessage {
  text: string;
  action?: { label: string; run: () => void };
}

const VISIBLE_MS = 6000;

let current: ToastMessage | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function set(next: ToastMessage | null) {
  current = next;
  listeners.forEach((notify) => notify());
}

/** Kurze Rückmeldung am unteren Rand, eine neue ersetzt die alte. */
export function showToast(message: ToastMessage) {
  clearTimeout(timer);
  set(message);
  timer = setTimeout(hideToast, VISIBLE_MS);
}

export function hideToast() {
  clearTimeout(timer);
  set(null);
}

const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => listeners.delete(notify);
};

export const useToast = () => useSyncExternalStore(subscribe, () => current);
