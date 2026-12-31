import { App } from './App';
import { useStorageState } from './services/storageRecovery';
import { ErrorBoundary } from './ui/ErrorBoundary';

/** Beginnt nach einer neuen Verbindung zur Datenbank von vorne, ohne die Seite neu zu laden. */
export function Root() {
  const { epoch } = useStorageState();
  return (
    <ErrorBoundary key={epoch}>
      <App />
    </ErrorBoundary>
  );
}
