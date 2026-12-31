import { shopName } from '../domain/baking';
import { useHistory } from './useHistory';

const STAPLES = ['Milch', 'Brot', 'Hühnerei', 'Banane', 'Apfel', 'Joghurt', 'Karotte', 'Käse'];
/** Kommt aus dem Hahn oder steht ohnehin im Schrank. */
const NEVER = /^(?:Trinkwasser|Speisesalz|Kochsalz|Wasser)/;
const MAX = 10;
const MIN_TIMES = 2;

/** Was oft auf dem Teller liegt, geht wohl auch oft aus. Dazu ein paar übliche Dinge. */
export function useQuickAdds(): string[] {
  const history = useHistory();
  const counts = new Map<string, number>();
  for (const { foodId, name } of history?.meals.flatMap(({ items }) => items) ?? []) {
    // Marken und fertige Gerichte haben andere Kennungen und taugen nicht als Einkaufszettel.
    if (typeof foodId !== 'number' || NEVER.test(name)) continue;
    const label = shopName(name);
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  const frequent = [...counts]
    .filter(([, count]) => count >= MIN_TIMES)
    .sort((a, b) => b[1] - a[1])
    .map(([label]) => label);
  return [...new Set([...frequent, ...STAPLES])].slice(0, MAX);
}
