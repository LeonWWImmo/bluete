import { isComplete, sharesByDay, shortages, type Shortage } from '../domain/garden';
import { useHistory } from './useHistory';
import { usePerson } from './usePerson';

/** Vitamin D kommt vor allem von der Sonne, dafür lohnt sich kein Einkauf. */
const NOT_FROM_FOOD = 'D';

/** Was in den letzten Wochen oft gefehlt hat. Leer, solange kein ganzer Tag eingetragen ist. */
export function useShortages(): Shortage[] {
  const { targets, rules } = usePerson();
  const history = useHistory();
  if (!history) return [];
  const days = [...sharesByDay(history.meals, targets, history.supplements)]
    .filter(([day, shares]) => day < history.today && isComplete(shares))
    .map(([, shares]) => shares);
  return shortages(days, [...rules.neutral, NOT_FROM_FOOD]);
}
