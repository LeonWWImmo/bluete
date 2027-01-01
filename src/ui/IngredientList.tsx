import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { allPantry } from '../data/repository';
import { isSameFood } from '../domain/pantry';

export interface IngredientLine {
  key: string;
  name: string;
  amount?: string;
}

interface IngredientListProps {
  lines: readonly IngredientLine[];
  /** Was noch fehlt, also nicht abgehakt ist. */
  onShop: (missing: ReadonlySet<string>) => void;
}

/** Zutaten zum Abhaken. Auf die Einkaufsliste kommt nur, was noch nicht da ist. */
export function IngredientList({ lines, onShop }: IngredientListProps) {
  const pantry = useLiveQuery(allPantry) ?? [];
  const [changed, setChanged] = useState<ReadonlyMap<string, boolean>>(new Map());
  const atHome = new Set(
    lines
      .filter(({ name }) => pantry.some(({ label }) => isSameFood(label, name)))
      .map(({ key }) => key),
  );
  // Was von Hand angetippt wurde, geht dem Vorrat vor.
  const isThere = (key: string) => changed.get(key) ?? atHome.has(key);
  const missing = lines.filter(({ key }) => !isThere(key));
  const toggle = (key: string) => setChanged((now) => new Map(now).set(key, !isThere(key)));
  return (
    <>
      <p className="hint">
        {atHome.size > 0
          ? 'Was in deinem Vorrat liegt, ist schon abgehakt.'
          : 'Tippe an, was du schon hast.'}
      </p>
      <ul className="sheet-items ticks">
        {lines.map(({ key, name, amount }) => (
          <li key={key}>
            <label>
              <input type="checkbox" checked={isThere(key)} onChange={() => toggle(key)} />
              {name}
              {amount && <span>{amount}</span>}
            </label>
          </li>
        ))}
      </ul>
      <button
        type="button"
        className="button quiet"
        disabled={missing.length === 0}
        onClick={() => onShop(new Set(missing.map(({ key }) => key)))}
      >
        {missing.length === lines.length ? 'Auf die Einkaufsliste' : 'Rest auf die Einkaufsliste'}
      </button>
    </>
  );
}
