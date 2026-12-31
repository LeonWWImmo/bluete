import { useState } from 'react';
import { createMeal } from '../../data/repository';
import { sumItems, type MealItem } from '../../domain/meals';
import { NUTRIENTS } from '../../domain/nutrients';
import { productToItem, type Product } from '../../domain/products';
import { redirect } from '../../router';
import { GramsInput } from '../../ui/controls';
import { formatNumber } from '../../ui/format';
import { Sheet } from '../../ui/Sheet';

const GLASSES = [
  [200, '2 dl'],
  [330, '33 cl'],
  [500, '5 dl'],
] as const;

interface ProductSheetProps {
  product: Product;
  onEdit: () => void;
  onClose: () => void;
}

export function ProductSheet({ product, onEdit, onClose }: ProductSheetProps) {
  const [item, setItem] = useState<MealItem>(() => productToItem(product));
  const hasMicronutrients = NUTRIENTS.some(({ key }) => product.per100[key] !== null);
  const save = async () => {
    const meal = await createMeal({ title: product.name, items: [item], status: 'ready' });
    redirect('mahlzeit', meal.id);
  };
  return (
    <Sheet label={product.name} onClose={onClose}>
      <h2>{product.name}</h2>
      <GramsInput
        grams={item.grams}
        unit={item.drink ? 'ml' : 'g'}
        onChange={(grams) => setItem({ ...item, grams })}
      />
      {item.drink && (
        <div className="chips hand-portions">
          {GLASSES.map(([ml, label]) => (
            <button
              key={ml}
              type="button"
              aria-pressed={item.grams === ml}
              onClick={() => setItem({ ...item, grams: ml })}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      <p className="hint">
        {formatNumber(sumItems([item]).kcal)} kcal
        {product.estimated
          ? '. Geschätzt nach ähnlichen Produkten, die genauen Werte fehlen.'
          : !hasMicronutrients &&
            !item.drink &&
            '. Vitamine und Mineralstoffe sind bei diesem Produkt nicht erfasst.'}
      </p>
      <button type="button" className="button" onClick={() => void save()}>
        Eintragen
      </button>
      <button type="button" className="text-button" onClick={onEdit}>
        Werte anpassen
      </button>
    </Sheet>
  );
}
