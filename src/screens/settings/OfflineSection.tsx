import { useEffect, useState } from 'react';
import { isOfflineModelInstalled, removeOfflineModel } from '../../services/offlineModel';
import { ModelInstaller } from '../../ui/ModelInstaller';

export function OfflineSection() {
  const [installed, setInstalled] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    void isOfflineModelInstalled().then((value) => {
      if (active) setInstalled(value);
    });
    return () => {
      active = false;
    };
  }, []);

  const remove = async () => {
    await removeOfflineModel();
    setInstalled(false);
  };

  return (
    <section className="settings">
      <h2>Fotoerkennung</h2>
      <p>
        Läuft ganz auf deinem Handy: kostenlos, ohne Netz, und kein Foto verlässt das Gerät. Aus
        jeder Mahlzeit, die du bestätigst, lernt sie dazu.
      </p>
      {installed === false && <ModelInstaller onInstalled={() => setInstalled(true)} />}
      {installed && (
        <p>
          <b>Eingerichtet.</b>{' '}
          <button type="button" className="link" onClick={() => void remove()}>
            Entfernen
          </button>
        </p>
      )}
    </section>
  );
}
