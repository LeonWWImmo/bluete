import { Component, type ReactNode } from 'react';

/** Fängt unerwartete Fehler ab, damit nie eine leere Seite stehen bleibt. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="screen body detail">
        <h1>Da ging etwas schief</h1>
        <p>Deine Einträge sind sicher gespeichert.</p>
        <section className="body-section">
          <button
            type="button"
            className="button"
            onClick={() => {
              window.location.hash = '#/heute';
              window.location.reload();
            }}
          >
            Neu starten
          </button>
        </section>
      </main>
    );
  }
}
