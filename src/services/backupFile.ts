import { markBackup } from '../data/backupStatus';
import { dayKey } from '../domain/days';

export async function createBackupFile(): Promise<File> {
  const { exportBackup } = await import('../data/backup');
  const blob = await exportBackup();
  return new File([blob], `bluete-${dayKey(new Date())}.bluete`, { type: blob.type });
}

function download(file: File) {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Das iPhone teilt jede Datei. Chrome erlaubt nur bekannte Dateitypen und lädt sie herunter. */
export const canShareFile = (file: File) => navigator.canShare?.({ files: [file] }) ?? false;

/**
 * Übergibt die Datei. `blocked`: Das Handy verlangt dafür einen neuen Tipp, weil das Vorbereiten zu
 * lange gedauert hat.
 */
export async function handOver(file: File): Promise<'saved' | 'cancelled' | 'blocked'> {
  if (canShareFile(file)) {
    try {
      await navigator.share({ files: [file] });
    } catch (error) {
      const name = error instanceof DOMException ? error.name : '';
      if (name === 'AbortError') return 'cancelled';
      if (name === 'NotAllowedError') return 'blocked';
      download(file);
    }
  } else {
    download(file);
  }
  await markBackup();
  return 'saved';
}

/** Bittet das Handy, die Daten auch bei Platzmangel nie zu löschen. */
export async function keepStorage(): Promise<boolean> {
  const { storage } = navigator;
  if (!storage?.persist) return false;
  return (await storage.persisted()) || storage.persist();
}
