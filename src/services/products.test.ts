import { afterEach, describe, expect, it, vi } from 'vitest';
import { searchProducts } from './products';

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
      ['Rivella Rot', 330],
      ['Limo, Beispiel', 330],
    ]);
  });

  it('meldet, wenn kein Netz da ist', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('offline');
    });
    expect(await searchProducts('rivella')).toBeNull();
  });
});
