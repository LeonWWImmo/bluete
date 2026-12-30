import { useDeferredValue, useState } from 'react';
import { db } from '../data/db';
import { createMeal, updateMeal } from '../data/repository';
import { timeOnDay } from '../domain/days';
import { searchFoods, splitName, toMealItem, type Food } from '../domain/foods';
import { sumItems, titleFromItems, type MealItem } from '../domain/meals';
import { goBack, redirect } from '../router';
import { BackButton, GramsInput } from '../ui/controls';
import { formatNumber } from '../ui/format';
import { Icon } from '../ui/Icon';
import { Sheet } from '../ui/Sheet';

async function addToMeal(mealId: string, item: MealItem) {
  const meal = await db.meals.get(mealId);
  if (!meal) return;
  const items = [...meal.items, item];
  // Wer selbst ausfüllt, hat das letzte Wort. Eine spätere Auswertung ändert nichts mehr.
  const isUntitled = meal.items.length === 0 && meal.status !== 'ready';
  await updateMeal(mealId, {
    items,
    status: 'ready',
    ...(isUntitled && { title: titleFromItems(items) }),
  });
}

function Result({ food, onChoose }: { food: Food; onChoose: () => void }) {
  const { name, details } = splitName(food.name);
  return (
    <button type="button" onClick={onChoose}>
      <b>
        {name}
        {details && <small>{details}</small>}
      </b>
      <span>{formatNumber(food.per100.kcal ?? 0)} kcal pro 100 g</span>
    </button>
  );
}

interface SearchScreenProps {
  /** Ergänzt eine Zutat. Ohne Angabe entsteht eine neue Mahlzeit. */
  mealId?: string;
  /** Tag der neuen Mahlzeit. */
  day: string;
}

export function SearchScreen({ mealId, day }: SearchScreenProps) {
  const [query, setQuery] = useState('');
  const [chosen, setChosen] = useState<MealItem | null>(null);
  const deferredQuery = useDeferredValue(query);
  const results = searchFoods(deferredQuery);

  const save = async (item: MealItem) => {
    if (mealId) {
      await addToMeal(mealId, item);
      goBack();
      return;
    }
    const meal = await createMeal({
      title: titleFromItems([item]),
      items: [item],
      status: 'ready',
      eatenAt: timeOnDay(day),
    });
    redirect('mahlzeit', meal.id);
  };

  return (
    <main className="screen search">
      <h1 className="visually-hidden">Lebensmittel suchen</h1>
      <header className="toolbar">
        <BackButton />
        <label className="search-field">
          <Icon name="search" size={20} />
          <input
            type="search"
            autoFocus
            placeholder="Lebensmittel suchen"
            aria-label="Lebensmittel suchen"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
      </header>

      {!deferredQuery.trim() && (
        <p className="empty">Über 1200 Lebensmittel und Gerichte, auch ohne Netz.</p>
      )}
      {deferredQuery.trim() && results.length === 0 && (
        <p className="empty">Nichts gefunden. Versuch es mit einem allgemeineren Wort.</p>
      )}
      <ul className="results">
        {results.map((food) => (
          <li key={food.id}>
            <Result food={food} onChoose={() => setChosen(toMealItem(food))} />
          </li>
        ))}
      </ul>

      {chosen && (
        <Sheet label={chosen.name} onClose={() => setChosen(null)}>
          <h2>{chosen.name}</h2>
          <GramsInput grams={chosen.grams} onChange={(grams) => setChosen({ ...chosen, grams })} />
          <p className="hint">{formatNumber(sumItems([chosen]).kcal)} kcal</p>
          <button type="button" className="button" onClick={() => void save(chosen)}>
            {mealId ? 'Ergänzen' : 'Eintragen'}
          </button>
        </Sheet>
      )}
    </main>
  );
}
