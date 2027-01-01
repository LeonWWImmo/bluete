import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  addToShopping,
  allPantry,
  allShopping,
  removeShopping,
  restoreShopping,
  storeShopping,
  tickShopping,
} from '../data/repository';
import { groupByAisle, placeOf } from '../domain/aisles';
import { dayKey } from '../domain/days';
import { bestFoods } from '../domain/foodGroups';
import { VALUE_INFO } from '../domain/nutrients';
import { sortShopping, type ShoppingItem } from '../domain/shopping';
import { usePerson } from '../hooks/usePerson';
import { useQuickAdds } from '../hooks/useQuickAdds';
import { useShortages } from '../hooks/useShortages';
import { hrefFor } from '../router';
import { Loading } from '../ui/Loading';
import { BackButton } from '../ui/controls';
import { formatList } from '../ui/format';
import { Icon } from '../ui/Icon';
import { MoreInfo } from '../ui/MoreInfo';
import { ProgressBloom } from '../ui/ProgressBloom';
import { showToast } from '../ui/toastStore';

const MAX_IDEAS = 6;
const SHORT_LIST = 9;
/** So lange bleibt ein Eintrag nach dem Antippen noch an seinem Platz, damit man den Haken sieht. */
const SETTLE_MS = 450;

interface Idea {
  label: string;
  note: string;
}

/** Lebensmittel, die füllen, was in den letzten Wochen oft gefehlt hat. */
function useIdeas(): { missing: string[]; ideas: Idea[] } {
  const { profile, targets, rules } = usePerson();
  const short = useShortages();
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

const Sign = ({ label }: { label: string }) => (
  <span className="tile-sign" aria-hidden="true">
    {placeOf(label).sign}
  </span>
);

/** Kurzer Weg zum Vorrat, damit man nichts doppelt kauft. */
function PantryLink() {
  const count = useLiveQuery(() => allPantry())?.length ?? 0;
  return (
    <a className="pantry-link" href={hrefFor('vorrat')}>
      <Icon name="jar" size={20} /> Vorrat{count > 0 && ` (${count})`}
    </a>
  );
}

interface TileProps {
  item: ShoppingItem;
  onTick: (item: ShoppingItem, done: boolean) => void;
}

function Tile({ item, onTick }: TileProps) {
  const { label, note, done } = item;
  return (
    <li>
      <label className="tile" data-done={done || undefined}>
        <input
          type="checkbox"
          checked={done}
          onChange={(event) => onTick(item, event.target.checked)}
        />
        <Sign label={label} />
        <b>{label}</b>
        {note && <small>{note}</small>}
      </label>
    </li>
  );
}

/** Tippen heisst: liegt im Korb. Die Einträge stehen in der Reihenfolge der Abteilungen. */
export function ShoppingScreen() {
  const [text, setText] = useState('');
  const [settling, setSettling] = useState<ReadonlySet<string>>(new Set());
  const timers = useRef(new Set<number>());
  const items = useLiveQuery(allShopping);
  const { missing, ideas } = useIdeas();
  const quickAdds = useQuickAdds();

  useEffect(() => {
    const running = timers.current;
    return () => running.forEach((timer) => window.clearTimeout(timer));
  }, []);

  if (!items) return <Loading className="screen shopping detail" />;

  const labels = new Set(items.filter(({ done }) => !done).map(({ label }) => label.toLowerCase()));
  const isListed = (label: string) => labels.has(label.toLowerCase());
  const openIdeas = ideas.filter(({ label }) => !isListed(label));
  const openQuickAdds = quickAdds.filter((label) => !isListed(label));
  const done = items.filter((item) => item.done);
  const open = items.filter((item) => !item.done || settling.has(item.id));
  const aisles = groupByAisle(open);
  // Eine kurze Liste bleibt beisammen, sortiert ist sie trotzdem.
  const groups =
    open.length > 0 && open.length <= SHORT_LIST
      ? [{ id: 'kurz', label: '', items: aisles.flatMap((aisle) => aisle.items) }]
      : aisles;
  const basket = sortShopping(done.filter(({ id }) => !settling.has(id)));

  const add = (event: FormEvent) => {
    event.preventDefault();
    const entries = text.split(',').map((label) => ({ label: label.trim() }));
    void addToShopping(entries.filter(({ label }) => label));
    setText('');
  };
  const tick = ({ id }: ShoppingItem, isDone: boolean) => {
    // Gespeichert wird sofort, nur das Verschieben wartet kurz.
    void tickShopping(id, isDone);
    if (!isDone) return;
    setSettling((now) => new Set(now).add(id));
    const timer = window.setTimeout(() => {
      timers.current.delete(timer);
      setSettling((now) => new Set([...now].filter((other) => other !== id)));
    }, SETTLE_MS);
    timers.current.add(timer);
  };
  const store = async () => {
    const undo = await storeShopping(done, dayKey(new Date()));
    showToast({
      text: 'Im Vorrat verstaut',
      action: { label: 'Rückgängig', run: () => void undo() },
    });
  };
  const empty = async () => {
    await removeShopping(done.map(({ id }) => id));
    showToast({
      text: `${done.length} aus dem Korb entfernt`,
      action: { label: 'Rückgängig', run: () => void restoreShopping(done) },
    });
  };

  return (
    <main className="screen shopping detail">
      <header className="toolbar">
        <BackButton />
        <PantryLink />
      </header>
      <div className="shopping-head">
        <div>
          <h1>Einkaufsliste</h1>
          <p role="status">
            {items.length === 0
              ? 'Noch leer'
              : done.length === items.length
                ? 'Alles im Korb'
                : `${done.length} von ${items.length} im Korb`}
          </p>
        </div>
        <ProgressBloom done={done.length} total={items.length} size={92} />
      </div>
      <form className="add-line" onSubmit={add}>
        <input
          type="text"
          aria-label="Was brauchst du?"
          placeholder="Was brauchst du?"
          enterKeyHint="done"
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <button type="submit" className="round-button" aria-label="Hinzufügen">
          <Icon name="plus" />
        </button>
      </form>
      {openQuickAdds.length > 0 && (
        <div className="chips filter-row" role="group" aria-label="Schnell dazu">
          {openQuickAdds.map((label) => (
            <button
              key={label}
              type="button"
              aria-label={`${label} auf die Liste`}
              onClick={() => void addToShopping([{ label }])}
            >
              <Sign label={label} /> {label}
            </button>
          ))}
        </div>
      )}

      {groups.map((group) => (
        <section key={group.id} className="aisle">
          {group.label && <h2>{group.label}</h2>}
          <ul className="tiles shopping-list">
            {group.items.map((item) => (
              <Tile key={item.id} item={item} onTick={tick} />
            ))}
          </ul>
        </section>
      ))}

      {basket.length > 0 && (
        <section className="aisle basket">
          <h2>Im Korb</h2>
          <ul className="tiles">
            {basket.map((item) => (
              <Tile key={item.id} item={item} onTick={tick} />
            ))}
          </ul>
          <button type="button" className="button" onClick={() => void store()}>
            Zu Hause, in den Vorrat
          </button>
          <button type="button" className="text-button" onClick={() => void empty()}>
            Nur leeren
          </button>
        </section>
      )}

      {openIdeas.length > 0 && (
        <section className="aisle">
          <h2>Füllt deine Lücken</h2>
          <ul className="tiles">
            {openIdeas.map((idea) => (
              <li key={idea.label}>
                <button
                  type="button"
                  className="tile tile-idea"
                  aria-label={`${idea.label} auf die Liste`}
                  onClick={() => void addToShopping([idea])}
                >
                  <Sign label={idea.label} />
                  <b>{idea.label}</b>
                  <small>{idea.note}</small>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {missing.length > 0 && (
        <MoreInfo
          notes={[
            {
              title: 'Woher die Ideen kommen',
              text: `Zuletzt oft zu kurz: ${formatList(missing)}. Diese Lebensmittel liefern viel davon.`,
            },
          ]}
        />
      )}
    </main>
  );
}
