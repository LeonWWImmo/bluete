import { useState } from 'react';
import type { Product } from '../../data/db';
import { createMeal } from '../../data/repository';
import { sumItems, type MealItem } from '../../domain/meals';
import { NUTRIENTS } from '../../domain/nutrients';
import { redirect } from '../../router';
import { productToItem } from '../../services/products';
import { GramsInput } from '../../ui/controls';
import { formatNumber } from '../../ui/format';
import { Sheet } from '../../ui/Sheet';

export function ProductSheet({ product, onClose }: { product: Product; onClose: () => void }) {
  const [item, setItem] = useState<MealItem>(() => productToItem(product));
  const hasMicronutrients = NUTRIENTS.some(({ key }) => product.per100[key] !== null);
  const save = async () => {
    const meal = await createMeal({ title: product.name, items: [item], status: 'ready' });
    redirect('mahlzeit', meal.id);
  };
  return (
    <Sheet label={product.name} onClose={onClose}>
      <h2>{product.name}</h2>
      <GramsInput grams={item.grams} onChange={(grams) => setItem({ ...item, grams })} />
      <p className="hint">
        {formatNumber(sumItems([item]).kcal)} kcal
        {!hasMicronutrients &&
          '. Vitamine und Mineralstoffe sind bei diesem Produkt nicht erfasst.'}
      </p>
      <button type="button" className="button" onClick={() => void save()}>
        Eintragen
      </button>
    </Sheet>
  );
}
