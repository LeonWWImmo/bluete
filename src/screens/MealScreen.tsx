import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db } from '../data/db';
import { changeMeal, deleteMeal, updateMeal } from '../data/repository';
import { formatAmount, unitOf } from '../domain/amounts';
import { scaleItems, shareOf, sumItems, type Meal, type MealItem } from '../domain/meals';
import { dayKey } from '../domain/days';
import { mapValues } from '../domain/nutrients';
import { usePerson } from '../hooks/usePerson';
import { goBack, hrefFor } from '../router';
import { Loading } from '../ui/Loading';
import { PhotoImage } from '../ui/PhotoImage';
import { Bloom } from '../ui/Bloom';
import { BackButton, GramsInput } from '../ui/controls';
import { formatNumber } from '../ui/format';
import { HandPortions } from '../ui/HandPortions';
import { Icon } from '../ui/Icon';
import { Sheet } from '../ui/Sheet';
import { productToItem } from '../domain/products';
import { ProductForm } from './capture/ProductForm';
import { NutrientList } from './meal/NutrientList';
import { PhotoPanel } from './meal/PhotoPanel';

/** Eine Mahlzeit deckt selten alles: Hier füllt schon ein Drittel des Tagesbedarfs das Blatt. */
const FULL_PETAL_SHARE = 1 / 3;
const PORTION_STEP = 1.1;

/** Ein Produkt vom Strichcode, das noch nachgeschlagen oder geprüft werden muss. */
function ProductState({ meal }: { meal: Meal }) {
  const [isAdding, setIsAdding] = useState(false);
  if (meal.status === 'waiting') {
    return (
      <section className="open-state">
        <b>Produkt wird nachgeschlagen</b>
        <p>Sobald du wieder Netz hast.</p>
      </section>
    );
  }
  if (meal.items.length === 0) {
    return (
      <section className="open-state">
        <b>Produkt nicht gefunden</b>
        <p>Erfass es einmal selbst, danach kennt es die App.</p>
        {meal.pendingCode && (
          <button type="button" className="button" onClick={() => setIsAdding(true)}>
            Selbst erfassen
          </button>
        )}
        {isAdding && meal.pendingCode && (
          <ProductForm
            start={{ code: meal.pendingCode }}
            onSaved={(product) =>
              void updateMeal(meal.id, {
                title: product.name,
                items: [productToItem(product)],
                status: 'ready',
              })
            }
            onClose={() => setIsAdding(false)}
          />
        )}
      </section>
    );
  }
  return (
    <section className="open-state">
      <b>Stimmt das so?</b>
      <p>Tippe auf das Produkt, um die Menge anzupassen.</p>
      <button
        type="button"
        className="button"
        onClick={() => void updateMeal(meal.id, { status: 'ready' })}
      >
        Passt
      </button>
    </section>
  );
}

function TitleInput({ meal: { id, title } }: { meal: Meal }) {
  // Speichert bei jedem Zeichen, sonst fehlt der Name, wenn die App mitten im Tippen zugeht.
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      aria-label="Name der Mahlzeit"
      value={draft ?? title}
      onChange={(event) => {
        const next = event.target.value;
        setDraft(next);
        if (next.trim()) void updateMeal(id, { title: next.trim() });
      }}
      onBlur={() => setDraft(null)}
    />
  );
}

interface ItemSheetProps {
  item: MealItem;
  onChange: (grams: number) => void;
  onRemove: () => void;
  onClose: () => void;
}

function ItemSheet({ item: saved, onChange, onRemove, onClose }: ItemSheetProps) {
  // Eigener Stand: Beim schnellen Tippen auf Plus zählt sonst nicht jeder Tipp.
  const [grams, setGrams] = useState(saved.grams);
  const item = { ...saved, grams };
  const change = (next: number) => {
    setGrams(next);
    onChange(next);
  };
  return (
    <Sheet label={item.name} onClose={onClose}>
      <h2>{item.name}</h2>
      <GramsInput grams={grams} unit={unitOf(item)} onChange={change} />
      <HandPortions item={item} onChange={change} />
      <p className="hint">{formatNumber(sumItems([item]).kcal)} kcal</p>
      <button type="button" className="button" onClick={onClose}>
        Fertig
      </button>
      <button type="button" className="text-button danger" onClick={onRemove}>
        <Icon name="trash" size={20} />
        Zutat entfernen
      </button>
    </Sheet>
  );
}

const pad = (value: number) => String(value).padStart(2, '0');
const toInputValue = (time: number) => {
  const date = new Date(time);
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}`
  );
};

export function MealScreen({ id }: { id: string }) {
  const { targets } = usePerson();
  const [editing, setEditing] = useState<number | null>(null);
  const [showPhoto, setShowPhoto] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const data = useLiveQuery(async () => {
    const meal = await db.meals.get(id);
    return { meal, photo: meal?.photoId ? await db.photos.get(meal.photoId) : undefined };
  }, [id]);

  if (!data) return <Loading className="screen meal" />;
  const { meal, photo } = data;
  if (!meal) {
    return (
      <main className="screen meal">
        <header className="toolbar">
          <BackButton />
        </header>
        <p className="empty">Diese Mahlzeit gibt es nicht mehr.</p>
      </main>
    );
  }

  const { items } = meal;
  const today = dayKey(new Date());
  const totals = sumItems(items);
  const changeItems = (change: (items: MealItem[]) => MealItem[]) =>
    void changeMeal(id, (current) => ({ items: change(current.items) }));
  const editedItem = editing === null ? undefined : items[editing];
  const isEmptyPlate = items.length === 0;
  const isOpen = meal.status !== 'ready';

  const remove = async () => {
    await deleteMeal(id);
    goBack();
  };

  return (
    <main className="screen meal">
      <header className="toolbar">
        <BackButton />
        <input
          type="datetime-local"
          aria-label="Zeitpunkt"
          value={toInputValue(meal.eatenAt)}
          max={`${today}T23:59`}
          onChange={(event) => {
            const eatenAt = new Date(event.target.value).getTime();
            // Auf manchen Handys lässt sich trotz "max" ein späterer Tag wählen.
            const isPossible = Number.isFinite(eatenAt) && dayKey(new Date(eatenAt)) <= today;
            if (isPossible) void updateMeal(id, { eatenAt });
          }}
        />
        <button
          type="button"
          className="round-button"
          aria-label="Mahlzeit löschen"
          onClick={() => setConfirmDelete(true)}
        >
          <Icon name="trash" />
        </button>
      </header>

      <h1 className="visually-hidden">{meal.title}</h1>
      <div className="meal-plate" data-empty={isEmptyPlate || undefined}>
        <svg viewBox="0 0 390 372" aria-hidden="true">
          <g transform="translate(195 186)">
            <Bloom
              shares={mapValues((key) => shareOf(totals, targets, key) / FULL_PETAL_SHARE)}
              radius={166}
              innerRadius={isEmptyPlate ? 110 : 72}
              widthFactor={isEmptyPlate ? 0.27 : 0.31}
              animate
              labels={isEmptyPlate ? undefined : { distance: (length) => length + 13 }}
            />
          </g>
        </svg>
        {photo ? (
          <button
            type="button"
            className="meal-photo"
            aria-label="Foto gross zeigen"
            onClick={() => setShowPhoto(true)}
          >
            <PhotoImage photo={photo} alt="" />
          </button>
        ) : (
          <span className="meal-initial">{meal.title.slice(0, 1).toUpperCase()}</span>
        )}
      </div>

      <div className="meal-title">
        <TitleInput meal={meal} />
        {!isEmptyPlate && (
          <span>
            <b>{formatNumber(totals.kcal)}</b> kcal
          </span>
        )}
      </div>
      {!isEmptyPlate && (
        <p className="meal-summary">
          {Math.round(totals.protein)}&nbsp;g Eiweiss, {Math.round(totals.carbs)}&nbsp;g
          Kohlenhydrate, {Math.round(totals.fat)}&nbsp;g Fett
        </p>
      )}

      {isOpen && meal.photoId && <PhotoPanel meal={meal} />}
      {isOpen && !meal.photoId && <ProductState meal={meal} />}

      {!isEmptyPlate && (
        <>
          <NutrientList items={items} totals={totals} targets={targets} />
          <ul className="ingredients">
            {items.map((item, index) => (
              <li key={`${item.foodId}-${index}`}>
                <button type="button" onClick={() => setEditing(index)}>
                  {item.name}
                  <span>{formatAmount(item)}</span>
                </button>
              </li>
            ))}
          </ul>
          <div className="portion">
            Portion
            <button
              type="button"
              aria-label="Ganze Portion kleiner"
              onClick={() => changeItems((now) => scaleItems(now, 1 / PORTION_STEP))}
            >
              <Icon name="minus" size={20} />
            </button>
            <button
              type="button"
              aria-label="Ganze Portion grösser"
              onClick={() => changeItems((now) => scaleItems(now, PORTION_STEP))}
            >
              <Icon name="plus" size={20} />
            </button>
          </div>
        </>
      )}
      <a className="text-button" href={hrefFor('suchen', id)}>
        <Icon name="plus" size={20} />
        Zutat ergänzen
      </a>

      {showPhoto && photo && (
        <Sheet label={meal.title} onClose={() => setShowPhoto(false)}>
          <div className="photo-large">
            <PhotoImage photo={photo} alt={meal.title} />
          </div>
          <button type="button" className="button" onClick={() => setShowPhoto(false)}>
            Schliessen
          </button>
        </Sheet>
      )}

      {editedItem && (
        <ItemSheet
          item={editedItem}
          onChange={(grams) =>
            changeItems((now) =>
              now.map((item, index) => (index === editing ? { ...item, grams } : item)),
            )
          }
          onRemove={() => {
            changeItems((now) => now.filter((_, index) => index !== editing));
            setEditing(null);
          }}
          onClose={() => setEditing(null)}
        />
      )}
      {confirmDelete && (
        <Sheet label="Mahlzeit löschen" onClose={() => setConfirmDelete(false)}>
          <h2>{meal.title} löschen?</h2>
          <p className="hint">Das Foto und alle Zutaten werden entfernt.</p>
          <button type="button" className="button" onClick={() => void remove()}>
            Löschen
          </button>
          <button type="button" className="text-button" onClick={() => setConfirmDelete(false)}>
            Behalten
          </button>
        </Sheet>
      )}
    </main>
  );
}
