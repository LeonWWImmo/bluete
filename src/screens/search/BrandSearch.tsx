import { useState } from 'react';
import { db, type Product } from '../../data/db';
import type { MealItem } from '../../domain/meals';
import { productToItem, searchProducts } from '../../services/products';
import { FoodRow } from './FoodRow';

type State = { step: 'idle' | 'loading' | 'offline' } | { step: 'done'; products: Product[] };

interface BrandSearchProps {
  query: string;
  onChoose: (item: MealItem) => void;
}

/** Markenprodukte aus Open Food Facts. Erst beim Antippen verlässt das Suchwort das Handy. */
export function BrandSearch({ query, onChoose }: BrandSearchProps) {
  const [state, setState] = useState<State>({ step: 'idle' });

  const search = async () => {
    setState({ step: 'loading' });
    const products = await searchProducts(query);
    setState(products ? { step: 'done', products } : { step: 'offline' });
  };
  const choose = async (product: Product) => {
    await db.products.put(product);
    onChoose(productToItem(product));
  };

  if (state.step === 'done') {
    return (
      <section className="brand-results">
        <h2>Markenprodukte</h2>
        {state.products.length === 0 && (
          <p className="hint">Dazu gibt es kein Markenprodukt mit Nährwerten.</p>
        )}
        <ul className="results">
          {state.products.map((product) => (
            <li key={product.code}>
              <FoodRow
                name={product.name}
                kcal={product.per100.kcal}
                onChoose={() => void choose(product)}
              />
            </li>
          ))}
        </ul>
        <p className="hint">Quelle: Open Food Facts, von Freiwilligen erfasst.</p>
      </section>
    );
  }
  return (
    <div className="brand-results">
      <button
        type="button"
        className="button quiet"
        disabled={state.step === 'loading'}
        onClick={() => void search()}
      >
        {state.step === 'loading' ? 'Wird gesucht …' : 'Markenprodukte suchen'}
      </button>
      <p className="hint" role="status">
        {state.step === 'offline'
          ? 'Die Suche nach Marken braucht Netz. Versuch es später nochmals.'
          : 'Braucht Netz. Dein Suchwort geht dafür an Open Food Facts.'}
      </p>
    </div>
  );
}
