import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseProduct, searchProducts } from './products';

describe('parseProduct', () => {
  it('rechnet Gramm in Milli- und Mikrogramm um', () => {
    const product = parseProduct('7610000000000', {
      product_name: 'Haferdrink',
      brands: 'Beispiel, Andere',
      serving_quantity: '200',
      nutriments: { 'energy-kcal_100g': 45, calcium_100g: 0.12, 'vitamin-d_100g': 0.00000075 },
    });
    expect(product).toMatchObject({ name: 'Haferdrink, Beispiel', grams: 200 });
    expect(product?.per100).toMatchObject({ kcal: 45, Ca: 120, D: 0.75, Fe: null });
  });

  it('lehnt Produkte ohne Namen oder Kalorien ab', () => {
    expect(parseProduct('1', { product_name: 'Leer' })).toBeNull();
    expect(parseProduct('1', { nutriments: { 'energy-kcal_100g': 1 } })).toBeNull();
  });
});

describe('searchProducts', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('liest Marke und Portion aus der Suche und lässt Doppelte weg', async () => {
    const nutriments = { 'energy-kcal_100g': 37 };
    const hits = [
      { code: '1', product_name: 'Rivella Rot', brands: ['xx:rivella'], nutriments },
      { code: '2', product_name: 'Rivella Rot', brands: ['xx:rivella'], nutriments },
      {
        code: '3',
        product_name: 'Limo',
        brands: ['xx:Beispiel'],
        serving_quantity: 1500,
        nutriments,
      },
      { code: '4', product_name: 'Ohne Nährwerte' },
    ];
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ hits })));
    const products = await searchProducts('rivella');
    expect(products?.map(({ name, grams }) => [name, grams])).toEqual([
      ['Rivella Rot', 100],
      ['Limo, Beispiel', 100],
    ]);
  });

  it('meldet, wenn kein Netz da ist', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('offline');
    });
    expect(await searchProducts('rivella')).toBeNull();
  });
});
