import Dexie from 'dexie';
import { isStorageFull } from '../data/errors';
import { showToast } from '../ui/toastStore';

/** Scheitert irgendwo das Speichern, soll das niemand übersehen. */
export function watchSaveErrors(): void {
  window.addEventListener('unhandledrejection', ({ reason }) => {
    if (isStorageFull(reason)) {
      showToast({ text: 'Nicht gespeichert, der Handyspeicher ist voll' });
    } else if (reason instanceof Dexie.DexieError) {
      console.error('Speichern fehlgeschlagen', reason);
      showToast({ text: 'Das wurde nicht gespeichert. Bitte nochmals eingeben.' });
    }
  });
}
