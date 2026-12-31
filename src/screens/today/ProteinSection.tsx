import type { Meal } from '../../domain/meals';
import { isTrainingDay, proteinDay, proteinPerMeal } from '../../domain/training';
import { usePerson } from '../../hooks/usePerson';
import { hrefFor } from '../../router';
import { Icon } from '../../ui/Icon';

export const describeOpen = (open: number, mealsLeft: number) =>
  open < 1
    ? 'Eiweissziel erreicht'
    : mealsLeft <= 1
      ? `Noch ${Math.ceil(open)} g Eiweiss`
      : `Noch ${Math.ceil(open)} g Eiweiss, etwa ${Math.ceil(open / mealsLeft)} g pro Mahlzeit`;

/** Kurzfassung auf "Heute", nur für Leute, die trainieren. */
export function ProteinSection({ meals, eaten }: { meals: readonly Meal[]; eaten: number }) {
  const { profile, targets } = usePerson();
  const { training, weightKg } = profile;
  if (!training) return null;
  const perMeal = proteinPerMeal(weightKg, targets.protein);
  const { open, mealsLeft } = proteinDay(meals, targets.protein, perMeal);
  const left = Math.max(0, Math.min(open, targets.protein - eaten));
  return (
    <a className="notice" href={hrefFor('training')}>
      <Icon name="strength" size={24} />
      <span>
        <b>{describeOpen(left, mealsLeft)}</b>
        {isTrainingDay(training, new Date())
          ? 'Heute ist Training, danach eine Portion essen'
          : `${Math.round(eaten)} von ${targets.protein} g`}
      </span>
      <Icon name="forward" size={18} />
    </a>
  );
}
