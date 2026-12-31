import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect } from 'react';

const lastResults = new Map<string, unknown>();

/**
 * Wie `useLiveQuery`, zeigt beim Zurückkommen aber sofort das letzte Ergebnis statt einer leeren
 * Seite. Der `name` muss alles enthalten, wovon die Abfrage abhängt.
 */
export function useRemembered<T>(name: string, query: () => Promise<T>): T | undefined {
  const result = useLiveQuery(query, [name]);
  useEffect(() => {
    if (result !== undefined) lastResults.set(name, result);
  }, [name, result]);
  return result ?? (lastResults.get(name) as T | undefined);
}
