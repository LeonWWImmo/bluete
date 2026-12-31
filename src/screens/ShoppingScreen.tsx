import { useLiveQuery } from 'dexie-react-hooks';
import { useState, type FormEvent } from 'react';
import { addToShopping, allShopping, removeShopping, tickShopping } from '../data/repository';
import { bestFoods } from '../domain/foodGroups';
import { isComplete, sharesByDay, shortages } from '../domain/garden';
import { VALUE_INFO } from '../domain/nutrients';
import { sortShopping, type ShoppingItem } from '../domain/shopping';
import { useHistory } from '../hooks/useHistory';
import { usePerson } from '../hooks/usePerson';
import { Loading } from '../ui/Loading';
import { BackButton } from '../ui/controls';
import { formatList } from '../ui/format';
import { Icon } from '../ui/Icon';
import { MoreInfo } from '../ui/MoreInfo';

const MAX_IDEAS = 6;
/** Vitamin D kommt vor allem von der Sonne, dafür lohnt sich kein Einkauf. */
const NOT_FROM_FOOD = 'D';

interface Idea {
  label: string;
  note: string;
}

/** Lebensmittel, die füllen, was in den letzten Wochen oft gefehlt hat. */
function useIdeas(): { missing: string[]; ideas: Idea[] } {
  const { profile, targets, rules } = usePerson();
  const history = useHistory();
  if (!history) return { missing: [], ideas: [] };
  const days = [...sharesByDay(history.meals, targets, history.supplements)]
    .filter(([day, shares]) => day < history.today && isComplete(shares))
    .map(([, shares]) => shares);
  const short = shortages(days, [...rules.neutral, NOT_FROM_FOOD]);
  if (short.length === 0) return { missing: [], ideas: [] };
  const offers = bestFoods(
    short.map(({ key }) => key),
    targets,
    { diet: profile.diet, avoided: profile, neutral: rules.neutral, limit: MAX_IDEAS },
  );
  return {
    missing: short.map(({ label }) => label),
    ideas: offers.map(({ group, delivers }) => ({
      label: group.label,
      note: `für ${formatList(delivers.slice(0, 2).map(({ key }) => VALUE_INFO[key].label))}`,
    })),
  };
}

function Entry({ item: { id, label, note, done } }: { item: ShoppingItem }) {
  return (
    <li>
      <label data-done={done || undefined}>
        <input
          type="checkbox"
          checked={done}
          onChange={(event) => void tickShopping(id, event.target.checked)}
        />
        <span>
          <b>{label}</b>
          {note}
        </span>
      </label>
      <button
        type="button"
        className="entry-delete"
        aria-label={`${label} entfernen`}
        onClick={() => void removeShopping([id])}
      >
        <Icon name="trash" size={20} />
      </button>
    </li>
  );
}

export function ShoppingScreen() {
  const [text, setText] = useState('');
  const items = useLiveQuery(allShopping);
  const { missing, ideas } = useIdeas();
  if (!items) return <Loading className="screen shopping detail" />;

  const labels = new Set(items.filter(({ done }) => !done).map(({ label }) => label));
  const open = ideas.filter(({ label }) => !labels.has(label));
  const done = items.filter((item) => item.done);
  const add = (event: FormEvent) => {
    event.preventDefault();
    if (text.trim()) void addToShopping([{ label: text.trim() }]);
    setText('');
  };

  return (
    <main className="screen shopping detail">
      <header className="toolbar">
        <BackButton />
      </header>
      <h1>Einkaufsliste</h1>
      <form className="add-line" onSubmit={add}>
        <input
          type="text"
          aria-label="Was brauchst du?"
          placeholder="Was brauchst du?"
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <button type="submit" className="round-button" aria-label="Hinzufügen">
          <Icon name="plus" />
        </button>
      </form>

      {items.length === 0 && <p className="empty">Die Liste ist leer.</p>}
      <ul className="shopping-list">
        {sortShopping(items).map((item) => (
          <Entry key={item.id} item={item} />
        ))}
      </ul>
      {done.length > 0 && (
        <button
          type="button"
          className="button quiet"
          onClick={() => void removeShopping(done.map(({ id }) => id))}
        >
          Erledigte entfernen
        </button>
      )}

      <section className="body-section">
        <h2>Füllt deine Lücken</h2>
        {missing.length === 0 ? (
          <p>Sobald ein ganzer Tag eingetragen ist, stehen hier passende Lebensmittel.</p>
        ) : (
          <>
            <ul className="ideas">
              {open.map((idea) => (
                <li key={idea.label}>
                  <span>
                    <b>{idea.label}</b>
                    {idea.note}
                  </span>
                  <button
                    type="button"
                    className="round-button"
                    aria-label={`${idea.label} auf die Liste`}
                    onClick={() => void addToShopping([idea])}
                  >
                    <Icon name="plus" />
                  </button>
                </li>
              ))}
            </ul>
            {open.length === 0 && <p>Alles Passende steht schon auf der Liste.</p>}
          </>
        )}
      </section>
      {missing.length > 0 && (
        <MoreInfo
          notes={[
            {
              title: 'Woher diese Ideen kommen',
              text: `Zuletzt oft zu kurz: ${formatList(missing)}. Diese Lebensmittel liefern viel davon.`,
            },
          ]}
        />
      )}
    </main>
  );
}
