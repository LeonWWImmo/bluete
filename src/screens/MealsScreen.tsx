import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../data/db';
import { createMeal, mealsOfDay, recentMeals } from '../data/repository';
import { dayKey, formatDate, formatTime, formatWeekday, parseDay } from '../domain/days';
import { sumItems, type Meal } from '../domain/meals';
import { hrefFor, redirect } from '../router';
import { PhotoImage } from '../ui/PhotoImage';
import { formatNumber } from '../ui/format';
import { Icon } from '../ui/Icon';

export function MealThumbnail({ meal }: { meal: Meal }) {
  const photo = useLiveQuery(
    async () => (meal.photoId ? await db.photos.get(meal.photoId) : undefined),
    [meal.photoId],
  );
  return (
    <span className="thumbnail">
      {photo ? <PhotoImage photo={photo} alt="" /> : meal.title.slice(0, 1).toUpperCase()}
    </span>
  );
}

const STATUS_TEXT = { waiting: 'wartet auf Auswertung', review: 'kurz prüfen', ready: '' };

function MealRow({ meal }: { meal: Meal }) {
  const status = STATUS_TEXT[meal.status];
  return (
    <a className="meal-row" href={hrefFor('mahlzeit', meal.id)}>
      <MealThumbnail meal={meal} />
      <span>
        <b>{meal.title}</b>
        {formatTime(meal.eatenAt)}
        {status && `, ${status}`}
      </span>
      {meal.items.length > 0 && <strong>{formatNumber(sumItems(meal.items).kcal)} kcal</strong>}
    </a>
  );
}

const shiftDay = (day: string, offset: number) => {
  const date = parseDay(day);
  date.setDate(date.getDate() + offset);
  return dayKey(date);
};

export function MealsScreen({ day }: { day: string }) {
  const meals = useLiveQuery(() => mealsOfDay(day), [day]);
  const recent = useLiveQuery(() => recentMeals(), []);
  const today = dayKey(new Date());
  const isToday = day === today;

  const eatAgain = ({ title, items }: Meal) => createMeal({ title, items, status: 'ready' });

  return (
    <main className="screen meals">
      <header className="screen-header">
        <h1>Essen</h1>
        <a href={hrefFor('suchen')} className="round-button" aria-label="Lebensmittel suchen">
          <Icon name="search" />
        </a>
      </header>
      <div className="day-switch">
        <button
          type="button"
          aria-label="Tag davor"
          onClick={() => redirect('essen', shiftDay(day, -1))}
        >
          <Icon name="back" size={20} />
        </button>
        <span>
          {isToday ? 'Heute' : `${formatWeekday(parseDay(day))}, ${formatDate(parseDay(day))}`}
        </span>
        <button
          type="button"
          aria-label="Tag danach"
          disabled={isToday}
          onClick={() => redirect('essen', shiftDay(day, 1))}
        >
          <Icon name="forward" size={20} />
        </button>
      </div>

      {meals?.length === 0 && (
        <p className="empty">
          {isToday ? 'Heute ist noch nichts eingetragen.' : 'An diesem Tag ist nichts eingetragen.'}
        </p>
      )}
      {meals?.map((meal) => (
        <MealRow key={meal.id} meal={meal} />
      ))}

      {isToday && recent && recent.length > 0 && (
        <section>
          <h2>Nochmals essen</h2>
          <div className="again">
            {recent.map((meal) => (
              <button
                key={meal.id}
                type="button"
                aria-label={`${meal.title} nochmals eintragen`}
                onClick={() => void eatAgain(meal)}
              >
                <MealThumbnail meal={meal} />
                <span>{meal.title}</span>
                <Icon name="plus" size={18} />
              </button>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
