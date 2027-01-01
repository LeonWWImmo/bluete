import { useEffect, useState } from 'react';
import { db } from '../../data/db';
import type { MealItem } from '../../domain/meals';
import { productToItem, type Product } from '../../domain/products';
import { searchKnownProducts, searchProducts } from '../../services/products';
import { FoodRow } from './FoodRow';

type State = { step: 'idle' | 'loading' | 'offline' } | { step: 'done'; products: Product[] };

interface BrandSearchProps {
  query: string;
  onChoose: (item: MealItem) => void;
}

/**
 * Markenprodukte. Was die App selbst kennt, steht sofort da. Erst beim Antippen des Knopfs verlässt
 * das Suchwort das Handy.
 */
export function BrandSearch({ query, onChoose }: BrandSearchProps) {
  const [known, setKnown] = useState<Product[]>([]);
  const [state, setState] = useState<State>({ step: 'idle' });

  useEffect(() => {
    let isActive = true;
    void searchKnownProducts(query).then((products) => {
      if (isActive) setKnown(products);
    });
    return () => {
      isActive = false;
    };
  }, [query]);

  const search = async () => {
    setState({ step: 'loading' });
    const products = await searchProducts(query);
    setState(products ? { step: 'done', products } : { step: 'offline' });
  };
  const choose = async (product: Product) => {
    if (!(await db.products.get(product.code))) await db.products.put(product);
    onChoose(productToItem(product));
  };

  const listed = new Set(known.map(({ code }) => code));
  const products =
    state.step === 'done'
      ? [...known, ...state.products.filter(({ code }) => !listed.has(code))]
      : known;

  return (
    <section className="brand-results">
      {(products.length > 0 || state.step === 'done') && <h2>Marken</h2>}
      <ul className="results">
        {products.map((product) => (
          <li key={product.code}>
            <FoodRow
              name={product.name}
              kcal={product.per100.kcal}
              unit={product.drink ? 'ml' : 'g'}
              onChoose={() => void choose(product)}
            />
          </li>
        ))}
      </ul>
      {state.step === 'done' ? (
        <p className="hint">
          {products.length === 0 && 'Dazu gibt es kein Markenprodukt mit Nährwerten. '}
          Quelle: Open Food Facts, von Freiwilligen erfasst.
        </p>
      ) : (
        <>
          <button
            type="button"
            className="button quiet"
            disabled={state.step === 'loading'}
            onClick={() => void search()}
          >
            {state.step === 'loading' ? 'Wird gesucht …' : 'Mehr Marken im Netz suchen'}
          </button>
          <p className="hint" role="status">
            {state.step === 'offline'
              ? 'Diese Suche braucht Netz. Versuch es später nochmals.'
              : 'Dein Suchwort geht dafür an Open Food Facts.'}
          </p>
        </>
      )}
    </section>
  );
}
