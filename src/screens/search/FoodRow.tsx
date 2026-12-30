import { splitName } from '../../domain/foods';
import { formatNumber } from '../../ui/format';

interface FoodRowProps {
  name: string;
  kcal: number | null;
  onChoose: () => void;
}

export function FoodRow({ name, kcal, onChoose }: FoodRowProps) {
  const parts = splitName(name);
  return (
    <button type="button" onClick={onChoose}>
      <b>
        {parts.name}
        {parts.details && <small>{parts.details}</small>}
      </b>
      <span>{formatNumber(kcal ?? 0)} kcal pro 100 g</span>
    </button>
  );
}
