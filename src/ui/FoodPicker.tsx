import { useDeferredValue, useState } from 'react';
import { toMealItem } from '../domain/foods';
import type { MealItem } from '../domain/meals';
import { useFoodCatalog } from '../hooks/useFoodCatalog';
import { unitOf } from '../domain/amounts';
import { FoodRow } from '../screens/search/FoodRow';
import { Icon } from './Icon';
import { Sheet } from './Sheet';

const LIMIT = 25;

interface FoodPickerProps {
  title: string;
  initialQuery?: string;
  onChoose: (item: MealItem) => void;
  onClose: () => void;
}

/** Sucht ein Lebensmittel, ohne den Bildschirm zu verlassen. */
export function FoodPicker({ title, initialQuery = '', onChoose, onClose }: FoodPickerProps) {
  const [query, setQuery] = useState(initialQuery);
  const text = useDeferredValue(query).trim();
  const { search } = useFoodCatalog();
  const results = search(text, LIMIT);
  return (
    <Sheet label={title} onClose={onClose}>
      <h2>{title}</h2>
      <label className="search-field">
        <Icon name="search" size={20} />
        <input
          type="search"
          aria-label="Lebensmittel suchen"
          placeholder="Lebensmittel suchen"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>
      <ul className="results">
        {results.map((food) => (
          <li key={food.id}>
            <FoodRow
              name={food.name}
              kcal={food.per100.kcal}
              unit={unitOf({ foodId: food.id, name: food.name })}
              onChoose={() => onChoose(toMealItem(food))}
            />
          </li>
        ))}
      </ul>
      {text && results.length === 0 && <p className="hint">Nichts gefunden.</p>}
    </Sheet>
  );
}
