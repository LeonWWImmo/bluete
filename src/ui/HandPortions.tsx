import { formatAmount } from '../domain/amounts';
import { handPortions } from '../domain/portions';
import type { MealItem } from '../domain/meals';

interface HandPortionsProps {
  item: MealItem;
  onChange: (grams: number) => void;
}

/** Mengen ohne Waage, passend zum Lebensmittel. */
export function HandPortions({ item, onChange }: HandPortionsProps) {
  const portions = handPortions(item);
  if (portions.length === 0) return null;
  return (
    <div className="chips hand-portions" role="group" aria-label="Menge schätzen">
      {portions.map(({ label, grams }) => (
        <button
          key={label}
          type="button"
          aria-pressed={item.grams === grams}
          onClick={() => onChange(grams)}
        >
          {label} <small>{formatAmount({ ...item, grams })}</small>
        </button>
      ))}
    </div>
  );
}
