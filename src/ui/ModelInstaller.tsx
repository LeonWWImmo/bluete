import { useState } from 'react';
import { installOfflineModel, OFFLINE_MODEL_MB } from '../services/offlineModel';
import { formatPercent } from './format';

/** Lädt die Erkennung einmalig aufs Handy und zeigt den Fortschritt. */
export function ModelInstaller({ onInstalled }: { onInstalled: () => void }) {
  const [share, setShare] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);

  const install = async () => {
    setFailed(false);
    setShare(0);
    try {
      await installOfflineModel(setShare);
      onInstalled();
    } catch {
      setFailed(true);
      setShare(null);
    }
  };

  if (share !== null) {
    return (
      <div role="status" className="installer">
        <progress value={share} aria-label="Fortschritt" />
        {formatPercent(share)} geladen
      </div>
    );
  }
  return (
    <>
      {failed && (
        <p className="error" role="alert">
          Das Laden hat nicht geklappt. Prüf das Netz und versuch es nochmals.
        </p>
      )}
      <button type="button" className="button" onClick={() => void install()}>
        Fotoerkennung laden, {OFFLINE_MODEL_MB} MB
      </button>
    </>
  );
}
