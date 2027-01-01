import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../data/db';
import { allPantry, createMeal, mealsOfDay, recentMeals } from '../data/repository';
import {
  dayKey,
  formatDate,
  formatTime,
  formatWeekday,
  parseDay,
  shiftDay,
  timeOnDay,
} from '../domain/days';
import { sumItems, type Meal } from '../domain/meals';
import { describePantry } from '../domain/pantry';
import { useRemembered } from '../hooks/useRemembered';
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

const STATUS_TEXT = { waiting: 'wartet auf Netz', review: 'kurz prüfen', ready: '' };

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

export function MealsScreen({ day }: { day: string }) {
  const meals = useRemembered(`tag ${day}`, () => mealsOfDay(day));
  const recent = useRemembered('letzte', () => recentMeals());
  const recipeCount = useLiveQuery(() => db.recipes.count());
  const pantry = useLiveQuery(allPantry);
  const today = dayKey(new Date());
  const isToday = day === today;

  const eatAgain = ({ title, items }: Meal) =>
    createMeal({ title, items, status: 'ready', eatenAt: timeOnDay(day) });

  return (
    <main className="screen meals">
      <header className="screen-header">
        <h1>Essen</h1>
        <a href={hrefFor('einkauf')} className="round-button" aria-label="Einkaufsliste">
          <Icon name="basket" />
        </a>
        <a
          href={hrefFor('suchen', isToday ? undefined : day)}
          className="round-button"
          aria-label="Lebensmittel suchen"
        >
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

      <a className="notice recipes-link" href={hrefFor('rezepte')}>
        <Icon name="book" size={24} />
        <span>
          <b>Deine Rezepte</b>
          {recipeCount ? `${recipeCount} gespeichert` : 'Screenshot von Pinterest genügt'}
        </span>
        <Icon name="forward" size={18} />
      </a>

      <a className="notice recipes-link" href={hrefFor('vorrat')}>
        <Icon name="jar" size={24} />
        <span>
          <b>Vorrat</b>
          {pantry?.length
            ? describePantry(pantry, today)
            : 'Was zu Hause ist und was sich daraus kochen lässt'}
        </span>
        <Icon name="forward" size={18} />
      </a>

      <a className="notice recipes-link" href={hrefFor('backen')}>
        <Icon name="oven" size={24} />
        <span>
          <b>Backideen</b>
          Passend zu dem, was dir fehlt
        </span>
        <Icon name="forward" size={18} />
      </a>

      {recent && recent.length > 0 && (
        <section>
          <h2>{isToday ? 'Nochmals essen' : 'Nachtragen'}</h2>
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
