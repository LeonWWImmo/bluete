import { useLiveQuery } from 'dexie-react-hooks';
import { useState, type FormEvent } from 'react';
import {
  addToPantry,
  addToShopping,
  allPantry,
  allRecipes,
  changePantry,
  removePantry,
  restorePantry,
} from '../data/repository';
import { groupByAisle, placeOf } from '../domain/aisles';
import { isSuitable } from '../domain/avoid';
import { ingredientsOf, shopName } from '../domain/baking';
import { formatAmount } from '../domain/amounts';
import { dayKey, isDayKey } from '../domain/days';
import { itemsFromIds, splitName } from '../domain/foods';
import { fitsDiet } from '../domain/foodGroups';
import { IDEAS } from '../domain/ideas';
import type { MealItem } from '../domain/meals';
import {
  cookable,
  describePantry,
  describeUntil,
  isSoon,
  type PantryItem,
  type PantryMatch,
} from '../domain/pantry';
import { useBakeOffers } from '../hooks/useBakeOffers';
import { usePerson } from '../hooks/usePerson';
import { hrefFor, navigate, type Route } from '../router';
import { logMeal } from '../services/logMeal';
import { BackButton } from '../ui/controls';
import { formatList } from '../ui/format';
import { Icon } from '../ui/Icon';
import { IngredientList } from '../ui/IngredientList';
import { Loading } from '../ui/Loading';
import { MoreInfo } from '../ui/MoreInfo';
import { Sheet } from '../ui/Sheet';
import { showToast } from '../ui/toastStore';

const MAX_DISHES = 5;

interface Dish {
  id: string;
  title: string;
  items: MealItem[];
  /** Eigener Bildschirm. Kleine Ideen öffnen sich stattdessen gleich hier. */
  route?: Route;
}
type Cookable = PantryMatch & { dish: Dish };

/** Eigene Rezepte, Backideen und Alltagsküche, die zum Vorrat passen. */
function useCookable(pantry: readonly PantryItem[], today: string): Cookable[] {
  const { profile } = usePerson();
  const recipes = useLiveQuery(allRecipes) ?? [];
  const bakes = useBakeOffers();
  if (pantry.length === 0) return [];
  const dishes: Dish[] = [
    ...recipes.map(({ id, title, items }) => ({
      id,
      title,
      items,
      route: { screen: 'rezept', param: id } as const,
    })),
    ...bakes.map(({ bake }) => ({
      id: bake.id,
      title: bake.title,
      items: ingredientsOf(bake),
      route: { screen: 'backen', param: bake.id } as const,
    })),
    ...IDEAS.filter(
      ({ id, origin }) => fitsDiet(origin, profile.diet) && !profile.hiddenIdeas?.includes(id),
    )
      .map(({ id, title, items }) => ({
        id,
        title,
        items: itemsFromIds(items.map(([foodId, grams]) => ({ foodId, grams }))),
      }))
      .filter(({ items }) =>
        isSuitable(
          items.map(({ name }) => name),
          profile,
        ),
      ),
  ];
  return cookable(dishes, ({ items }) => items.map(({ name }) => name), pantry, today).slice(
    0,
    MAX_DISHES,
  );
}

function describeMatch({ have, missing, saves }: PantryMatch): string {
  const count =
    missing.length === 0 ? 'Alles da' : `${have.length} von ${have.length + missing.length} da`;
  const names = [...new Set(saves.map(({ label }) => label))].slice(0, 2);
  return names.length > 0 ? `${count}, braucht ${formatList(names)} auf` : count;
}

function DishRow({ match, onOpen }: { match: Cookable; onOpen: () => void }) {
  const { dish, have, missing, saves } = match;
  const share = have.length / (have.length + missing.length);
  const content = (
    <>
      <span className="dish-signs" aria-hidden="true">
        {placeOf(saves[0]?.label ?? have[0]).sign}
      </span>
      <span>
        <b>{dish.title}</b>
        {describeMatch(match)}
        <progress value={share} aria-hidden="true" />
      </span>
      <Icon name="forward" size={18} />
    </>
  );
  return (
    <li>
      {dish.route ? (
        <a className="dish" href={hrefFor(dish.route.screen, dish.route.param)}>
          {content}
        </a>
      ) : (
        <button type="button" className="dish" onClick={onOpen}>
          {content}
        </button>
      )}
    </li>
  );
}

function DishSheet({ dish, onClose }: { dish: Dish; onClose: () => void }) {
  const eat = async () => {
    await logMeal(dish.title, dish.items);
    onClose();
  };
  const shop = async (missing: ReadonlySet<string>) => {
    await addToShopping(
      dish.items
        .filter(({ foodId }) => missing.has(String(foodId)))
        .map((item) => ({
          label: shopName(item.name),
          note: `${formatAmount(item)}, ${dish.title}`,
        })),
    );
    showToast({
      text: 'Auf der Einkaufsliste',
      action: { label: 'Ansehen', run: () => navigate('einkauf') },
    });
    onClose();
  };
  return (
    <Sheet label={dish.title} onClose={onClose}>
      <h2>{dish.title}</h2>
      <IngredientList
        lines={dish.items.map((item) => ({
          key: String(item.foodId),
          name: splitName(item.name).name,
          amount: formatAmount(item),
        }))}
        onShop={(missing) => void shop(missing)}
      />
      <button type="button" className="button" onClick={() => void eat()}>
        Gegessen, eintragen
      </button>
    </Sheet>
  );
}

function ItemSheet({
  item,
  today,
  onClose,
}: {
  item: PantryItem;
  today: string;
  onClose: () => void;
}) {
  const remove = async (buyAgain: boolean) => {
    await removePantry(item.id);
    if (buyAgain) await addToShopping([{ label: item.label }]);
    showToast({
      text: buyAgain
        ? `${item.label}: auf der Einkaufsliste`
        : `${item.label}: aus dem Vorrat genommen`,
      action: { label: 'Rückgängig', run: () => void restorePantry(item) },
    });
    onClose();
  };
  return (
    <Sheet label={item.label} onClose={onClose}>
      <span className="pantry-sign" aria-hidden="true">
        {placeOf(item.label).sign}
      </span>
      <h2>{item.label}</h2>
      <label className="pantry-date">
        Haltbar bis
        <input
          type="date"
          value={item.until}
          onChange={({ target }) =>
            isDayKey(target.value) && void changePantry(item.id, target.value)
          }
        />
      </label>
      {item.until < today && <p className="hint">Datum vorbei. Gut anschauen und riechen.</p>}
      <button type="button" className="button" onClick={() => void remove(false)}>
        Aufgebraucht
      </button>
      <button type="button" className="button quiet" onClick={() => void remove(true)}>
        Aufgebraucht, neu kaufen
      </button>
    </Sheet>
  );
}

function PantryTiles({
  items,
  today,
  onOpen,
}: {
  items: readonly PantryItem[];
  today: string;
  onOpen: (id: string) => void;
}) {
  return (
    <ul className="tiles">
      {items.map((item) => {
        const note = describeUntil(item.until, today);
        return (
          <li key={item.id}>
            <button
              type="button"
              className="tile"
              data-soon={isSoon(item, today) || undefined}
              onClick={() => onOpen(item.id)}
            >
              <span className="tile-sign" aria-hidden="true">
                {placeOf(item.label).sign}
              </span>
              <b>{item.label}</b>
              {note && <small>{note}</small>}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** Was zu Hause liegt. Zuerst das, was bald weg muss, dann was sich daraus kochen lässt. */
export function PantryScreen() {
  const today = dayKey(new Date());
  const pantry = useLiveQuery(allPantry);
  const dishes = useCookable(pantry ?? [], today);
  const [text, setText] = useState('');
  const [itemId, setItemId] = useState<string | null>(null);
  const [dish, setDish] = useState<Dish | null>(null);
  if (!pantry) return <Loading className="screen shopping pantry detail" />;

  const soon = pantry.filter((item) => isSoon(item, today));
  const others = groupByAisle(pantry.filter((item) => !isSoon(item, today)));
  const item = pantry.find(({ id }) => id === itemId);
  const add = (event: FormEvent) => {
    event.preventDefault();
    const labels = text.split(',').map((label) => label.trim());
    void addToPantry(labels.filter(Boolean), today);
    setText('');
  };

  return (
    <main className="screen shopping pantry detail">
      <header className="toolbar">
        <BackButton />
      </header>
      <h1>Vorrat</h1>
      <p role="status">{pantry.length === 0 ? 'Noch leer' : describePantry(pantry, today)}</p>
      <form className="add-line" onSubmit={add}>
        <input
          type="text"
          aria-label="Was ist zu Hause?"
          placeholder="Was ist zu Hause?"
          enterKeyHint="done"
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <button type="submit" className="round-button" aria-label="Hinzufügen">
          <Icon name="plus" />
        </button>
      </form>

      {pantry.length === 0 && (
        <section className="pantry-empty">
          <span aria-hidden="true">🥕🥛🍞</span>
          <p>Hak im Laden ab, was im Korb liegt. Zu Hause kommt alles mit einem Tipp hierher.</p>
          <a className="button" href={hrefFor('einkauf')}>
            Zur Einkaufsliste
          </a>
        </section>
      )}
      {soon.length > 0 && (
        <section className="aisle">
          <h2>Bald aufbrauchen</h2>
          <PantryTiles items={soon} today={today} onOpen={setItemId} />
        </section>
      )}
      {dishes.length > 0 && (
        <section className="aisle">
          <h2>Daraus wird etwas</h2>
          <ul className="dishes">
            {dishes.map((match) => (
              <DishRow key={match.dish.id} match={match} onOpen={() => setDish(match.dish)} />
            ))}
          </ul>
        </section>
      )}
      {others.map(({ id, label, items }) => (
        <section key={id} className="aisle">
          <h2>{label}</h2>
          <PantryTiles items={items} today={today} onOpen={setItemId} />
        </section>
      ))}
      {pantry.length > 0 && (
        <MoreInfo
          notes={[
            {
              title: 'Woher die Tage kommen',
              text: 'Es sind vorsichtige Richtwerte für Gekauftes, Gekühltes im Kühlschrank. Das Datum auf der Packung geht vor: Tippe etwas an, um es zu ändern.',
            },
          ]}
        />
      )}
      {item && <ItemSheet item={item} today={today} onClose={() => setItemId(null)} />}
      {dish && <DishSheet dish={dish} onClose={() => setDish(null)} />}
    </main>
  );
}
