import type { Unit } from '../../domain/amounts';
import { splitName } from '../../domain/foods';
import { formatNumber } from '../../ui/format';

interface FoodRowProps {
  name: string;
  kcal: number | null;
  unit?: Unit;
  /** Was die Person nicht verträgt oder mag, etwa "Laktose". */
  warning?: string | null;
  onChoose: () => void;
}

export function FoodRow({ name, kcal, unit = 'g', warning, onChoose }: FoodRowProps) {
  const parts = splitName(name);
  return (
    <button type="button" onClick={onChoose}>
      <b>
        {parts.name}
        {parts.details && <small>{parts.details}</small>}
        {warning && <small className="warning">Passt nicht: {warning}</small>}
      </b>
      <span>
        {formatNumber(kcal ?? 0)} kcal pro 100 {unit}
      </span>
    </button>
  );
}
