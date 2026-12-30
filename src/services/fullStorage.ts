import { isStorageFull } from '../data/errors';
import { showToast } from '../ui/toastStore';

/** Scheitert irgendwo das Speichern, weil das Handy voll ist, soll das niemand übersehen. */
export function watchFullStorage(): void {
  window.addEventListener('unhandledrejection', ({ reason }) => {
    if (isStorageFull(reason)) {
      showToast({ text: 'Nicht gespeichert, der Handyspeicher ist voll' });
    }
  });
}
