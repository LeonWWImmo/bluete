import { removeOfflineModel, useModelState } from '../../services/offlineModel';
import { PACK_COUNT, usePackState } from '../../services/productPack';
import { ModelInstaller } from '../../ui/ModelInstaller';

export function OfflineSection() {
  const pack = usePackState();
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
      <h2>Produkte zum Scannen</h2>
      <p>
        {pack === 'ready' ? (
          <b>{PACK_COUNT.toLocaleString('de-CH')} Produkte sind auf dem Handy.</b>
        ) : (
          `${PACK_COUNT.toLocaleString('de-CH')} Produkte laden im Hintergrund, solange die App offen ist.`
        )}
      </p>
    </section>
  );
}
