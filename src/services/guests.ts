import { addGuests, allDrinks, allGuests, allMeals } from '../data/repository';
import { earnedGuests, gardenStats, type GardenStats } from '../domain/guests';
import type { PersonInfo } from '../hooks/usePerson';

/** Zählt nach und lässt einziehen, wer neu dazukommt. */
export async function updateGuests({ targets, rules }: PersonInfo): Promise<GardenStats> {
  const [meals, drinks, guests] = await Promise.all([allMeals(), allDrinks(), allGuests()]);
  const stats = gardenStats(meals, drinks, {
    targets,
    drinkMl: rules.drinkMl,
    neutral: rules.neutral,
  });
  const here = new Set(guests.map(({ id }) => id));
  await addGuests(earnedGuests(stats).filter((id) => !here.has(id)));
  return stats;
}
