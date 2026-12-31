import { useState } from 'react';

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
  const [have, setHave] = useState<ReadonlySet<string>>(new Set());
  const missing = lines.filter(({ key }) => !have.has(key));
  const toggle = (key: string) =>
    setHave((now) => {
      const next = new Set(now);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  return (
    <>
      <p className="hint">Tippe an, was du schon hast.</p>
      <ul className="sheet-items ticks">
        {lines.map(({ key, name, amount }) => (
          <li key={key}>
            <label>
              <input type="checkbox" checked={have.has(key)} onChange={() => toggle(key)} />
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
        {have.size === 0 ? 'Auf die Einkaufsliste' : 'Rest auf die Einkaufsliste'}
      </button>
    </>
  );
}
