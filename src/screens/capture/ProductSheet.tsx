import { useState, type CSSProperties } from 'react';
import { addToPantry, createMeal } from '../../data/repository';
import { dayKey } from '../../domain/days';
import { shareOf, sumItems, type MealItem } from '../../domain/meals';
import { NUTRIENTS } from '../../domain/nutrients';
import { productToItem, type Product } from '../../domain/products';
import { usePerson } from '../../hooks/usePerson';
import { navigate, redirect } from '../../router';
import { GramsInput } from '../../ui/controls';
import { PETAL_COLORS } from '../../ui/bloomGeometry';
import { formatNumber, formatPercent } from '../../ui/format';
import { Sheet } from '../../ui/Sheet';
import { showToast } from '../../ui/toastStore';
import { EstimateNote } from '../meal/NutrientList';

const GLASSES = [
  [200, '2 dl'],
  [330, '33 cl'],
  [500, '5 dl'],
] as const;

/** Weniger als 2 % sagt niemandem etwas. */
const WORTH_SHOWING = 0.02;
const MAX_SHOWN = 6;

interface ProductSheetProps {
  product: Product;
  onEdit: () => void;
  onClose: () => void;
}

export function ProductSheet({ product, onEdit, onClose }: ProductSheetProps) {
  const [item, setItem] = useState<MealItem>(() => productToItem(product));
  const { targets } = usePerson();
  const totals = sumItems([item]);
  const hasMicronutrients = NUTRIENTS.some(({ key }) => product.per100[key] !== null);
  const delivers = NUTRIENTS.map(({ key, label }) => ({
    key,
    label,
    share: shareOf(totals, targets, key),
  }))
    .filter(({ share }) => share >= WORTH_SHOWING)
    .sort((a, b) => b.share - a.share)
    .slice(0, MAX_SHOWN);
  const save = async () => {
    const meal = await createMeal({ title: product.name, items: [item], status: 'ready' });
    redirect('mahlzeit', meal.id);
  };
  const store = async () => {
    await addToPantry([product.name], dayKey(new Date()));
    showToast({
      text: `${product.name}: im Vorrat`,
      action: { label: 'Ansehen', run: () => navigate('vorrat') },
    });
    onClose();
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
        <b>{formatNumber(totals.kcal)} kcal</b>, {Math.round(totals.protein)} g Eiweiss,{' '}
        {Math.round(totals.carbs)} g Kohlenhydrate, {Math.round(totals.fat)} g Fett
        {product.estimated && '. Geschätzt nach ähnlichen Produkten, die genauen Werte fehlen.'}
      </p>
      {delivers.length > 0 && (
        <ul className="delivers" aria-label="Deckt vom Tagesbedarf">
          {delivers.map(({ key, label, share }) => (
            <li key={key} style={{ '--dot': PETAL_COLORS[key][1] } as CSSProperties}>
              {label} <b>{formatPercent(share)}</b>
            </li>
          ))}
        </ul>
      )}
      {!hasMicronutrients && !item.drink && (
        <p className="hint">Vitamine und Mineralstoffe sind bei diesem Produkt nicht bekannt.</p>
      )}
      <EstimateNote items={[item]} />
      <button type="button" className="button" onClick={() => void save()}>
        Eintragen
      </button>
      <button type="button" className="button quiet" onClick={() => void store()}>
        In den Vorrat
      </button>
      <button type="button" className="text-button" onClick={onEdit}>
        Werte anpassen
      </button>
    </Sheet>
  );
}
