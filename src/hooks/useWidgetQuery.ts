import { allSupplements, mealsOfDay } from '../data/repository';
import { dayKey } from '../domain/days';
import { addTotals, sumMeals } from '../domain/meals';
import { supplementTotals } from '../domain/supplements';
import { widgetQuery } from '../domain/widget';
import { usePerson } from './usePerson';
import { useRemembered } from './useRemembered';

/** Die heutigen Werte fürs Widget. `undefined`, solange geladen wird. */
export function useWidgetQuery(): string | undefined {
  const { profile, targets } = usePerson();
  const day = dayKey(new Date());
  const meals = useRemembered(`tag ${day}`, () => mealsOfDay(day));
  const supplements = useRemembered('präparate', allSupplements);
  if (!meals || !supplements) return undefined;
  return widgetQuery({
    day,
    totals: addTotals(sumMeals(meals), supplementTotals(supplements, day)),
    targets,
    showsProtein: profile.training !== undefined,
  });
}
