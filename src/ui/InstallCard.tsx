import { install, useInstallWay } from '../services/install';

/** Zeigt, wie die App auf den Startbildschirm kommt. Nichts, wenn sie dort schon ist. */
export function InstallCard() {
  const way = useInstallWay();
  if (way === 'installed' || way === 'computer') return null;
  return (
    <section className="install-card">
      <h2>Als App installieren</h2>
      {way === 'prompt' && (
        <>
          <p>Mit eigenem Symbol, ohne Netz nutzbar und immer aktuell.</p>
          <button type="button" className="button" onClick={() => void install()}>
            Installieren
          </button>
        </>
      )}
      {way === 'android' && (
        <ol className="steps">
          <li>In Chrome oben rechts auf die drei Punkte tippen.</li>
          <li>«App installieren» oder «Zum Startbildschirm» wählen.</li>
        </ol>
      )}
      {way === 'iphone' && (
        <>
          <ol className="steps">
            <li>Diese Seite in Safari öffnen und auf «Teilen» tippen.</li>
            <li>«Zum Home-Bildschirm» wählen und bestätigen.</li>
            <li>Die App über das neue Symbol öffnen und erst dort loslegen.</li>
          </ol>
          <p>Safari und die App speichern getrennt. Was du hier einträgst, fehlt sonst dort.</p>
        </>
      )}
    </section>
  );
}
