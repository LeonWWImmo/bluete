import { installOfflineModel, OFFLINE_MODEL_MB, useModelState } from '../services/offlineModel';
import { formatPercent } from './format';

/** Fortschritt der Fotoerkennung. Sie lädt von selbst, der Knopf ist für alle anderen Fälle. */
export function ModelInstaller() {
  const model = useModelState();
  if (model.state === 'ready') return null;
  if (model.state === 'loading') {
    return (
      <div role="status" className="installer">
        <progress value={model.share} aria-label="Fortschritt" />
        Fotoerkennung lädt, {formatPercent(model.share)}
      </div>
    );
  }
  return (
    <>
      {model.state === 'failed' && (
        <p className="error" role="alert">
          Das Laden hat nicht geklappt. Prüf das Netz, danach geht es dort weiter.
        </p>
      )}
      <button type="button" className="button" onClick={() => void installOfflineModel()}>
        Fotoerkennung laden, {OFFLINE_MODEL_MB} MB
      </button>
    </>
  );
}
