import { Component, type ReactNode } from 'react';
import Dexie from 'dexie';
import { recoverStorage } from '../services/storageRecovery';
import { restartApp } from '../services/updates';

/** Fängt unerwartete Fehler ab, damit nie eine leere Seite stehen bleibt. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  /** Eine getrennte Datenbank behebt die App selbst und beginnt danach von vorne. */
  override componentDidCatch(error: unknown) {
    if (error instanceof Dexie.DexieError || error instanceof DOMException) void recoverStorage();
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="screen body detail" data-crashed>
        <h1>Da ging etwas schief</h1>
        <p>Deine Einträge sind sicher gespeichert.</p>
        <section className="body-section">
          <button type="button" className="button" onClick={restartApp}>
            Neu starten
          </button>
        </section>
      </main>
    );
  }
}
