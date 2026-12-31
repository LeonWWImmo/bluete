import { useEffect } from 'react';
import { recoverStorage, useStorageState } from '../services/storageRecovery';

/** So lange braucht keine Abfrage. Dann antwortet der Speicher nicht mehr. */
const PATIENCE_MS = 3500;

/** Platzhalter eines Bildschirms, solange die Einträge geladen werden. */
export function Loading({ className }: { className: string }) {
  const { isStuck } = useStorageState();
  useEffect(() => {
    const timer = window.setTimeout(() => void recoverStorage(), PATIENCE_MS);
    return () => window.clearTimeout(timer);
  }, []);
  return (
    <main className={className} aria-busy="true">
      {isStuck ? (
        <div className="loading-help" role="alert">
          <h1>Der Handyspeicher antwortet nicht</h1>
          <p>Deine Einträge sind noch da. Schliess die App ganz und öffne sie nochmals.</p>
          <button type="button" className="button" onClick={() => window.location.reload()}>
            Neu laden
          </button>
        </div>
      ) : (
        <p className="loading" role="status">
          Einträge werden geladen
        </p>
      )}
    </main>
  );
}
