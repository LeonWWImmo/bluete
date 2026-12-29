import { describe, expect, it } from 'vitest';
import { extractProductCode } from './barcode';
import { parseProduct } from './products';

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

describe('extractProductCode', () => {
  it.each([
    ['7610000000000', '7610000000000'],
    ['https://id.gs1.org/01/07610000000000/10/ABC', '7610000000000'],
    ['https://example.com/menu', null],
  ])('%s', (text, expected) => {
    expect(extractProductCode(text)).toBe(expected);
  });
});
