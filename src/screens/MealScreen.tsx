import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db } from '../data/db';
import { deleteMeal, updateMeal } from '../data/repository';
import { scaleItems, shareOf, sumItems, type Meal, type MealItem } from '../domain/meals';
import { dayKey } from '../domain/days';
import { mapValues, NUTRIENTS, type NutrientTotals } from '../domain/nutrients';
import { useCloudState } from '../hooks/useCloudState';
import { useSuggestions } from '../hooks/useSuggestions';
import { goBack, hrefFor } from '../router';
import type { CloudState } from '../services/cloudRecognition';
import { processQueue } from '../services/queue';
import { PhotoImage } from '../ui/PhotoImage';
import { Bloom } from '../ui/Bloom';
import { GramsInput } from '../ui/controls';
import { formatList, formatNumber, formatPercent } from '../ui/format';
import { Icon } from '../ui/Icon';
import { Sheet } from '../ui/Sheet';

/** Eine Mahlzeit deckt selten alles: Hier füllt schon ein Drittel des Tagesbedarfs das Blatt. */
const FULL_PETAL_SHARE = 1 / 3;
const PORTION_STEP = 1.1;

const WAITING_TEXT: Record<CloudState, readonly [title: string, text: string]> = {
  ready: ['Wird ausgewertet', 'Das dauert meist ein paar Sekunden.'],
  offline: ['Wartet auf Netz', 'Das Foto ist gespeichert und wird später ausgewertet.'],
  'not-configured': [
    'KI-Erkennung nicht eingerichtet',
    'Nimm einen Vorschlag oder ergänze die Zutaten selbst.',
  ],
};

function Suggestions({ meal }: { meal: Meal }) {
  const result = useSuggestions(meal.photoId);
  if (result.state === 'working') return <p className="hint">Vorschläge werden gesucht …</p>;
  if (result.state === 'failed') return <p className="hint">Gerade keine Vorschläge möglich.</p>;
  if (result.state === 'not-installed') {
    return (
      <a className="text-button" href={hrefFor('bedarf')}>
        Vorschläge ohne Netz einrichten
        <Icon name="forward" size={18} />
      </a>
    );
  }
  return (
    <div className="chips" role="group" aria-label="Vorschläge">
      {result.suggestions.map(({ title, items, known }) => (
        <button
          key={title}
          type="button"
          onClick={() => void updateMeal(meal.id, { title, items, status: 'ready' })}
        >
          {title}
          {known && <small>wie letztes Mal</small>}
        </button>
      ))}
    </div>
  );
}

function OpenState({ meal }: { meal: Meal }) {
  const cloud = useCloudState();
  const retry = async () => {
    await updateMeal(meal.id, { status: 'waiting', failedAttempts: 0 });
    void processQueue();
  };

  if (meal.status === 'waiting') {
    const [title, text] = meal.pendingCode
      ? ['Produkt wird nachgeschlagen', 'Sobald du wieder Netz hast.']
      : WAITING_TEXT[cloud ?? 'ready'];
    return (
      <section className="open-state">
        <b>{title}</b>
        <p>{text}</p>
        {meal.photoId && <Suggestions meal={meal} />}
      </section>
    );
  }
  if (meal.items.length > 0) {
    return (
      <section className="open-state">
        <b>Stimmt das so?</b>
        <p>Die Mengen sind geschätzt. Tippe auf eine Zutat, um sie anzupassen.</p>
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
  return (
    <section className="open-state">
      <b>Nicht erkannt</b>
      <p>Ergänze die Zutaten selbst.</p>
      {meal.photoId && <Suggestions meal={meal} />}
      {meal.photoId && cloud === 'ready' && (
        <button type="button" className="text-button" onClick={() => void retry()}>
          Nochmals auswerten
        </button>
      )}
    </section>
  );
}

interface ItemSheetProps {
  item: MealItem;
  onChange: (grams: number) => void;
  onRemove: () => void;
  onClose: () => void;
}

function ItemSheet({ item, onChange, onRemove, onClose }: ItemSheetProps) {
  return (
    <Sheet label={item.name} onClose={onClose}>
      <h2>{item.name}</h2>
      <GramsInput grams={item.grams} onChange={onChange} />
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

function describeShares(totals: NutrientTotals, targets: NutrientTotals) {
  const best = NUTRIENTS.map(({ key, label }) => ({ label, share: shareOf(totals, targets, key) }))
    .sort((a, b) => b.share - a.share)
    .slice(0, 2)
    .map(({ label, share }) => `${formatPercent(share)} ${label}`);
  return `Deckt ${formatList(best)}.`;
}

export function MealScreen({ id, targets }: { id: string; targets: NutrientTotals }) {
  const [editing, setEditing] = useState<number | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const data = useLiveQuery(async () => {
    const meal = await db.meals.get(id);
    return { meal, photo: meal?.photoId ? await db.photos.get(meal.photoId) : undefined };
  }, [id]);

  if (!data) return <main className="screen meal" />;
  const { meal, photo } = data;
  if (!meal) {
    return (
      <main className="screen meal">
        <header className="toolbar">
          <button type="button" className="round-button" aria-label="Zurück" onClick={goBack}>
            <Icon name="back" />
          </button>
        </header>
        <p className="empty">Diese Mahlzeit gibt es nicht mehr.</p>
      </main>
    );
  }

  const { items } = meal;
  const totals = sumItems(items);
  const setItems = (next: MealItem[]) => void updateMeal(id, { items: next });
  const editedItem = editing === null ? undefined : items[editing];
  const isEmptyPlate = items.length === 0;

  const remove = async () => {
    await deleteMeal(id);
    goBack();
  };

  return (
    <main className="screen meal">
      <header className="toolbar">
        <button type="button" className="round-button" aria-label="Zurück" onClick={goBack}>
          <Icon name="back" />
        </button>
        <input
          type="datetime-local"
          aria-label="Zeitpunkt"
          value={toInputValue(meal.eatenAt)}
          max={`${dayKey(new Date())}T23:59`}
          onChange={(event) => {
            const eatenAt = new Date(event.target.value).getTime();
            if (Number.isFinite(eatenAt)) void updateMeal(id, { eatenAt });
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

      <div className="meal-plate">
        <svg viewBox="0 0 390 372" aria-hidden="true">
          <g transform="translate(195 186)">
            <Bloom
              key={meal.status}
              shares={mapValues((key) => shareOf(totals, targets, key) / FULL_PETAL_SHARE)}
              radius={166}
              innerRadius={isEmptyPlate ? 96 : 110}
              widthFactor={0.27}
              animate
              labels={isEmptyPlate ? undefined : { size: 13, distance: (length) => length + 11 }}
            />
          </g>
        </svg>
        {photo ? (
          <PhotoImage photo={photo} alt={meal.title} />
        ) : (
          <span className="meal-initial">{meal.title.slice(0, 1).toUpperCase()}</span>
        )}
      </div>

      <div className="meal-title">
        <input
          key={meal.title}
          aria-label="Name der Mahlzeit"
          defaultValue={meal.title}
          onBlur={(event) => {
            const title = event.target.value.trim();
            if (title && title !== meal.title) void updateMeal(id, { title });
          }}
        />
        {!isEmptyPlate && (
          <span>
            <b>{formatNumber(totals.kcal)}</b> kcal
          </span>
        )}
      </div>
      {!isEmptyPlate && (
        <p className="meal-summary">
          {describeShares(totals, targets)} {Math.round(totals.protein)}&nbsp;g Eiweiss.
        </p>
      )}

      {meal.status !== 'ready' && <OpenState meal={meal} />}

      {!isEmptyPlate && (
        <>
          <ul className="ingredients">
            {items.map((item, index) => (
              <li key={`${item.foodId}-${index}`}>
                <button type="button" onClick={() => setEditing(index)}>
                  {item.name}
                  <span>{item.grams} g</span>
                </button>
              </li>
            ))}
          </ul>
          <div className="portion">
            Portion
            <button
              type="button"
              aria-label="Ganze Portion kleiner"
              onClick={() => setItems(scaleItems(items, 1 / PORTION_STEP))}
            >
              <Icon name="minus" size={20} />
            </button>
            <button
              type="button"
              aria-label="Ganze Portion grösser"
              onClick={() => setItems(scaleItems(items, PORTION_STEP))}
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

      {editedItem && (
        <ItemSheet
          item={editedItem}
          onChange={(grams) =>
            setItems(items.map((item) => (item === editedItem ? { ...item, grams } : item)))
          }
          onRemove={() => {
            setItems(items.filter((item) => item !== editedItem));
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
