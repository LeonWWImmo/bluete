import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { addDrink, drinkOfDay } from '../../data/repository';
import { describeDrinking, DRINK_SIZES, drinksInMeals, formatLitres } from '../../domain/drinks';
import type { Meal } from '../../domain/meals';
import { usePerson } from '../../hooks/usePerson';
import { showToast } from '../../ui/toastStore';
import { DrinkVase } from './DrinkVase';

const [, [GLASS_ML]] = DRINK_SIZES;
const TAP_BUZZ_MS = 12;
const GOAL_BUZZ_MS = [18, 60, 18, 60, 40];

/** Trinken mit einem Tipp: Die Blume in der Vase lebt davon. Getränke aus Mahlzeiten zählen mit. */
export function DrinkSection({ day, meals }: { day: string; meals: readonly Meal[] }) {
  const { drinkMl } = usePerson().rules;
  const [pours, setPours] = useState(0);
  const noted = useLiveQuery(() => drinkOfDay(day), [day]) ?? 0;
  const total = noted + drinksInMeals(meals);

  const add = async (ml: number) => {
    setPours((count) => count + 1);
    const reachesGoal = total < drinkMl && total + ml >= drinkMl;
    navigator.vibrate?.(reachesGoal ? GOAL_BUZZ_MS : TAP_BUZZ_MS);
    await addDrink(day, ml);
    showToast({
      text: reachesGoal ? 'Trinkziel erreicht, sie blüht!' : `${formatLitres(ml)} getrunken`,
      action: { label: 'Rückgängig', run: () => void addDrink(day, -ml) },
    });
  };

  return (
    <section className="drinks" aria-label="Trinken">
      <button
        type="button"
        className="vase-button"
        aria-label="Blume giessen: ein Glas getrunken"
        onClick={() => void add(GLASS_ML)}
      >
        <DrinkVase share={total / drinkMl} pours={pours} />
      </button>
      <div className="drinks-text">
        <h2>
          {formatLitres(total)} <span>von {formatLitres(drinkMl)}</span>
        </h2>
        <p aria-live="polite">{describeDrinking(total, drinkMl, GLASS_ML)}</p>
        <div className="drink-sizes">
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
      </div>
    </section>
  );
}
