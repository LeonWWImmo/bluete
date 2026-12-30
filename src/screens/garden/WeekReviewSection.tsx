import { useLiveQuery } from 'dexie-react-hooks';
import { allWeights, drinksBetween } from '../../data/repository';
import { shiftDay } from '../../domain/days';
import { drinksInMeals, formatLitres } from '../../domain/drinks';
import { reviewWeek, type Change } from '../../domain/review';
import { lastWeek, WEEK_DAYS, weekHabits, type WeekHabit } from '../../domain/week';
import { useHistory } from '../../hooks/useHistory';
import { usePerson } from '../../hooks/usePerson';
import { hrefFor } from '../../router';
import { formatList, formatPercent } from '../../ui/format';
import { WeekDots } from '../../ui/WeekDots';

function describeHabit({ days, goal, isLimit }: WeekHabit): string {
  const count = days.size;
  if (isLimit) return count > goal ? 'zu oft' : 'im Rahmen';
  return count >= goal ? 'erreicht' : 'noch offen';
}

const describeChanges = (changes: readonly Change[]) =>
  formatList(
    changes.map(
      ({ label, from, to }) => `${label} (${formatPercent(from)} auf ${formatPercent(to)})`,
    ),
  );

/** Getrunkenes pro Tag, nur an Tagen, an denen etwas eingetragen ist. */
function useDrinkAverage(from: string, to: string): number | null {
  const drinks = useLiveQuery(() => drinksBetween(from, to), [from, to]);
  const history = useHistory();
  if (!drinks || drinks.length === 0 || !history) return null;
  const inMeals = drinksInMeals(
    history.meals.filter(({ day }) => drinks.some((entry) => entry.day === day)),
  );
  return (drinks.reduce((sum, { ml }) => sum + ml, 0) + inMeals) / drinks.length;
}

/** Rückblick unter dem Kalender: was gut lief, was fehlte und was sich verändert hat. */
export function WeekReviewSection() {
  const { profile, targets, rules } = usePerson();
  const history = useHistory();
  const weights = useLiveQuery(allWeights);
  const today = history?.today ?? '';
  const drinkAverage = useDrinkAverage(
    today && shiftDay(today, -WEEK_DAYS),
    today && shiftDay(today, -1),
  );
  if (!history || !weights) return null;

  const { meals, supplements } = history;
  const review = reviewWeek(meals, supplements, targets, today, rules.neutral);
  const recent = weights.filter(({ day }) => day >= shiftDay(today, -WEEK_DAYS));
  const before = weights.filter(({ day }) => day < shiftDay(today, -WEEK_DAYS)).at(-1);
  const latest = recent.at(-1);
  const kgChange = latest && before ? latest.kg - before.kg : null;

  return (
    <section className="week-review">
      <h2>Deine Woche</h2>
      {review ? (
        <ul className="facts">
          <li>
            <b>{formatPercent(review.energy)}</b> deiner Kalorien im Schnitt, {review.days} von 7
            Tagen vollständig
          </li>
          {drinkAverage !== null && (
            <li>
              <b>{formatLitres(drinkAverage)}</b> getrunken pro Tag, Ziel{' '}
              {formatLitres(rules.drinkMl)}
            </li>
          )}
          {kgChange !== null && (
            <li>
              <b>
                {kgChange > 0 ? '+' : kgChange < 0 ? '−' : '±'}
                {Math.abs(kgChange).toLocaleString('de-CH', { maximumFractionDigits: 1 })} kg
              </b>{' '}
              seit der letzten Messung davor
            </li>
          )}
          {review.better.length > 0 && <li>Besser als davor: {describeChanges(review.better)}</li>}
          {review.worse.length > 0 && <li>Weniger als davor: {describeChanges(review.worse)}</li>}
          {review.shortages.length > 0 && (
            <li>Oft zu kurz: {formatList(review.shortages.map(({ label }) => label))}</li>
          )}
        </ul>
      ) : (
        <p>Sobald ein ganzer Tag eingetragen ist, steht hier dein Rückblick.</p>
      )}
      <ul>
        {weekHabits(meals, today, profile.diet).map((habit) => (
          <li key={habit.id} className="habit-row">
            <b>{habit.label}</b>
            <strong>{describeHabit(habit)}</strong>
            <span>{habit.goalText}</span>
            <WeekDots week={lastWeek(today)} days={habit.days} />
          </li>
        ))}
      </ul>
      {review && review.shortages.length > 0 && (
        <a className="button quiet" href={hrefFor('einkauf')}>
          Passendes einkaufen
        </a>
      )}
    </section>
  );
}
