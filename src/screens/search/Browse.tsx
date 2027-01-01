import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { recentItems } from '../../data/repository';
import { unitOf } from '../../domain/amounts';
import { toMealItem, type Food } from '../../domain/foods';
import { foodsInSection, SECTIONS, type FoodSection } from '../../domain/foodSearch';
import type { MealItem } from '../../domain/meals';
import { formatNumber } from '../../ui/format';
import { Icon } from '../../ui/Icon';
import { FoodRow } from './FoodRow';

const PAGE = 60;

interface BrowseProps {
  foods: readonly Food[];
  onChoose: (item: MealItem) => void;
}

function Section({ section, foods, onChoose }: BrowseProps & { section: FoodSection }) {
  const [count, setCount] = useState(PAGE);
  const entries = foodsInSection(section, foods);
  return (
    <>
      <ul className="results">
        {entries.slice(0, count).map((food) => (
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
      {count < entries.length && (
        <button type="button" className="button quiet" onClick={() => setCount(count + PAGE)}>
          Mehr anzeigen
        </button>
      )}
    </>
  );
}

/** Solange nichts eingetippt ist: zuletzt Gegessenes und Bereiche zum Stöbern. */
export function Browse({ foods, onChoose }: BrowseProps) {
  const [section, setSection] = useState<FoodSection | null>(null);
  const recent = useLiveQuery(() => recentItems()) ?? [];

  if (section) {
    return (
      <section>
        <button type="button" className="browse-back" onClick={() => setSection(null)}>
          <Icon name="back" size={20} />
          <h2>{section.label}</h2>
        </button>
        <Section section={section} foods={foods} onChoose={onChoose} />
      </section>
    );
  }
  return (
    <>
      {recent.length > 0 && (
        <section className="browse">
          <h2>Zuletzt gegessen</h2>
          <div className="chips">
            {recent.map((item) => (
              <button key={`${item.foodId}`} type="button" onClick={() => onChoose(item)}>
                {item.name}
              </button>
            ))}
          </div>
        </section>
      )}
      <section className="browse">
        <h2>Stöbern</h2>
        <ul className="browse-sections">
          {SECTIONS.map((entry) => (
            <li key={entry.label}>
              <button type="button" onClick={() => setSection(entry)}>
                {entry.label}
              </button>
            </li>
          ))}
        </ul>
        <p className="hint">{formatNumber(foods.length)} Lebensmittel und Gerichte, ohne Netz.</p>
      </section>
    </>
  );
}
