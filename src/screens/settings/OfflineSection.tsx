import { removeOfflineModel, useModelState } from '../../services/offlineModel';
import { ModelInstaller } from '../../ui/ModelInstaller';

export function OfflineSection() {
  const isReady = useModelState().state === 'ready';
  return (
    <section className="settings">
      <h2>Fotoerkennung</h2>
      <ModelInstaller />
      {isReady && (
        <p>
          <b>Eingerichtet.</b>{' '}
          <button type="button" className="link" onClick={() => void removeOfflineModel()}>
            Entfernen
          </button>
        </p>
      )}
    </section>
  );
}
