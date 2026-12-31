import { suggestBakes, type BakeOffer } from '../domain/baking';
import { usePerson } from './usePerson';
import { useShortages } from './useShortages';

/** Alle passenden Backideen, die passendste zuerst. */
export function useBakeOffers(): BakeOffer[] {
  const { profile, targets, rules } = usePerson();
  const short = useShortages();
  return suggestBakes(
    short.map(({ key }) => key),
    targets,
    { diet: profile.diet, avoided: profile, neutral: rules.neutral },
  );
}
