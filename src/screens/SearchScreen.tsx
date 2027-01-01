import { unitOf } from '../domain/amounts';
import { useDeferredValue, useState } from 'react';
import { db } from '../data/db';
import { allRecipes, createMeal, updateMeal } from '../data/repository';
import { timeOnDay } from '../domain/days';
import { toMealItem } from '../domain/foods';
import { sumItems, titleFromItems, type MealItem } from '../domain/meals';
import { useLiveQuery } from 'dexie-react-hooks';
import { reasonToAvoid } from '../domain/avoid';
import { normalizeText } from '../domain/foods';
import { usePerson } from '../hooks/usePerson';
import { HandPortions } from '../ui/HandPortions';
import { RecipeRow } from './recipes/RecipesScreen';
import { useFoodCatalog } from '../hooks/useFoodCatalog';
import { goBack, redirect } from '../router';
import { BackButton, GramsInput } from '../ui/controls';
import { formatNumber } from '../ui/format';
import { Icon } from '../ui/Icon';
import { Sheet } from '../ui/Sheet';
import { BrandSearch } from './search/BrandSearch';
import { Browse } from './search/Browse';
import { FoodRow } from './search/FoodRow';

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
  const { foods, search } = useFoodCatalog();
  const text = deferredQuery.trim();
  const results = search(text);
  const { profile } = usePerson();
  const recipes = useLiveQuery(allRecipes) ?? [];
  // Ein Rezept ist eine ganze Mahlzeit, als einzelne Zutat ergibt es keinen Sinn.
  const ownRecipes =
    text && !mealId
      ? recipes.filter(({ title }) => normalizeText(title).includes(normalizeText(text)))
      : [];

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

      {text ? (
        <>
          {ownRecipes.map((recipe) => (
            <RecipeRow key={recipe.id} recipe={recipe} />
          ))}
          {results.length === 0 && ownRecipes.length === 0 && (
            <p className="empty">Nichts gefunden. Versuch es mit einem allgemeineren Wort.</p>
          )}
          <ul className="results">
            {results.map((food) => (
              <li key={food.id}>
                <FoodRow
                  name={food.name}
                  kcal={food.per100.kcal}
                  unit={unitOf({ foodId: food.id, name: food.name })}
                  warning={reasonToAvoid(food.name, profile)}
                  onChoose={() => setChosen(toMealItem(food))}
                />
              </li>
            ))}
          </ul>
          <BrandSearch key={text} query={text} onChoose={setChosen} />
        </>
      ) : (
        <Browse foods={foods} onChoose={setChosen} />
      )}

      {chosen && (
        <Sheet label={chosen.name} onClose={() => setChosen(null)}>
          <h2>{chosen.name}</h2>
          <GramsInput
            grams={chosen.grams}
            unit={unitOf(chosen)}
            onChange={(grams) => setChosen({ ...chosen, grams })}
          />
          <HandPortions item={chosen} onChange={(grams) => setChosen({ ...chosen, grams })} />
          <p className="hint">{formatNumber(sumItems([chosen]).kcal)} kcal</p>
          <button type="button" className="button" onClick={() => void save(chosen)}>
            {mealId ? 'Ergänzen' : 'Eintragen'}
          </button>
        </Sheet>
      )}
    </main>
  );
}
