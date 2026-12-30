import { useLiveQuery } from 'dexie-react-hooks';
import { addDrink, drinkOfDay } from '../../data/repository';
import { DRINK_SIZES, drinksInMeals, formatLitres } from '../../domain/drinks';
import type { Meal } from '../../domain/meals';
import { usePerson } from '../../hooks/usePerson';
import { showToast } from '../../ui/toastStore';

/** Trinken mit einem Tipp. Getränke aus Mahlzeiten zählen mit. */
export function DrinkSection({ day, meals }: { day: string; meals: readonly Meal[] }) {
  const { drinkMl } = usePerson().rules;
  const noted = useLiveQuery(() => drinkOfDay(day), [day]) ?? 0;
  const inMeals = drinksInMeals(meals);
  const total = noted + inMeals;

  const add = async (ml: number) => {
    await addDrink(day, ml);
    showToast({
      text: `${formatLitres(ml)} getrunken`,
      action: { label: 'Rückgängig', run: () => void addDrink(day, -ml) },
    });
  };

  return (
    <section className="drinks" aria-label="Trinken">
      <h2>
        Getrunken
        <span>
          <b>{formatLitres(total)}</b> von {formatLitres(drinkMl)}
        </span>
      </h2>
      <progress value={Math.min(1, total / drinkMl)} aria-label="Getrunken" />
      <div>
        {DRINK_SIZES.map(([ml, label]) => (
          <button
            key={ml}
            type="button"
            aria-label={`${label}, ${formatLitres(ml)} getrunken`}
            onClick={() => void add(ml)}
          >
            {label} <small>{ml / 100} dl</small>
          </button>
        ))}
      </div>
    </section>
  );
}
