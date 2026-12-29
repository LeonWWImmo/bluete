import { useEffect, useState } from 'react';
import {
  installOfflineModel,
  isOfflineModelInstalled,
  OFFLINE_MODEL_MB,
  removeOfflineModel,
} from '../../services/offlineModel';
import { formatPercent } from '../../ui/format';

type State =
  | { name: 'loading' }
  | { name: 'missing'; failed?: boolean }
  | { name: 'installing'; share: number }
  | { name: 'installed' };

export function OfflineSection() {
  const [state, setState] = useState<State>({ name: 'loading' });

  useEffect(() => {
    let active = true;
    void isOfflineModelInstalled().then((installed) => {
      if (active) setState(installed ? { name: 'installed' } : { name: 'missing' });
    });
    return () => {
      active = false;
    };
  }, []);

  const install = async () => {
    setState({ name: 'installing', share: 0 });
    try {
      await installOfflineModel((share) => setState({ name: 'installing', share }));
      setState({ name: 'installed' });
    } catch {
      setState({ name: 'missing', failed: true });
    }
  };
  const remove = async () => {
    await removeOfflineModel();
    setState({ name: 'missing' });
  };

  return (
    <section className="settings">
      <h2>Vorschläge ohne Netz</h2>
      <p>
        Das Handy erkennt rund 170 häufige Gerichte selbst und merkt sich, was du schon einmal
        gegessen hast. Gröber als die KI, dafür kostenlos und überall.
      </p>
      {state.name === 'missing' && (
        <>
          {state.failed && (
            <p className="error">Das Laden hat nicht geklappt. Versuch es nochmals.</p>
          )}
          <button type="button" className="button" onClick={() => void install()}>
            Laden, {OFFLINE_MODEL_MB} MB
          </button>
        </>
      )}
      {state.name === 'installing' && (
        <p role="status">
          <progress value={state.share} aria-label="Fortschritt" />
          {formatPercent(state.share)} geladen
        </p>
      )}
      {state.name === 'installed' && (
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
