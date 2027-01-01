import { describe, expect, it } from 'vitest';
import type { Meal } from './meals';
import { drinksInMeals } from './drinks';
import { findFood } from './foods';
import { VALUE_KEYS } from './nutrients';
import {
  complete,
  fullCode,
  packProduct,
  parseProduct,
  productToItem,
  shardOf,
  unpackProduct,
  type ApiProduct,
} from './products';

const found = (data: ApiProduct) => {
  const parsed = parseProduct('7610000000000', data);
  if (parsed?.state !== 'found') throw new Error(`Nicht gefunden: ${JSON.stringify(parsed)}`);
  return parsed.product;
};

describe('parseProduct', () => {
  it('rechnet Gramm in Milli- und Mikrogramm um', () => {
    const product = found({
      product_name: 'Haferdrink',
      brands: 'Beispiel, Andere',
      serving_quantity: '200',
      nutriments: { 'energy-kcal_100g': 45, calcium_100g: 0.12, 'vitamin-d_100g': 0.00000075 },
    });
    expect(product).toMatchObject({ name: 'Haferdrink, Beispiel', grams: 200 });
    expect(product.per100).toMatchObject({ kcal: 45, Ca: 120, D: 0.75, Fe: null });
  });

  it('nimmt die Werte des zubereiteten Getränks, wenn es nur die gibt', () => {
    const product = found({
      product_name: 'Coca-Cola Zero',
      categories_tags: ['en:beverages', 'en:sodas', 'en:diet-cola-soft-drink'],
      nutriments: { 'energy-kcal_prepared_100g': 0.4, carbohydrates_prepared_100g: 0 },
    });
    expect(product).toMatchObject({ drink: true, grams: 330 });
    expect(product.per100).toMatchObject({ kcal: 0.4, carbs: 0 });
  });

  it('rechnet Kilojoule um, auch wenn sie im falschen Feld stehen', () => {
    expect(found({ product_name: 'A', nutriments: { 'energy-kj_100g': 418.4 } }).per100.kcal).toBe(
      100,
    );
    expect(found({ product_name: 'A', nutriments: { 'energy-kcal_100g': 2092 } }).per100.kcal).toBe(
      500,
    );
  });

  it('kennt Wasser und ungesüssten Tee ohne Nährwerte', () => {
    for (const categories_tags of [
      ['en:beverages', 'en:waters', 'en:mineral-waters'],
      ['en:beverages', 'en:teas', 'en:unsweetened-beverages'],
    ]) {
      const product = found({ product_name: 'Still', categories_tags });
      expect(product.per100).toMatchObject({ kcal: 0, sugar: 0 });
      expect(product.estimated).toBeUndefined();
    }
  });

  it('rechnet Kalorien aus den Nährstoffen, wenn sie fehlen', () => {
    const nutriments = { carbohydrates_100g: 50, proteins_100g: 10, fat_100g: 10 };
    expect(found({ product_name: 'Riegel', nutriments }).per100.kcal).toBe(330);
  });

  it('schätzt nach der Sorte und sagt es dazu', () => {
    const product = found({
      brands: 'Beispiel',
      categories_tags: ['en:beverages', 'en:iced-teas'],
      nutriments: { sugars_100g: 7 },
    });
    expect(product).toMatchObject({ name: 'Beispiel', drink: true });
    const energy = found({
      product_name: 'Wach',
      categories_tags: ['en:beverages', 'en:energy-drinks'],
    });
    expect(energy.estimated).toBe(true);
    expect(energy.per100.kcal).toBeGreaterThan(30);
    // Vitamine unterscheiden sich von Marke zu Marke, die werden nicht erfunden.
    expect(energy.per100.B6).toBeNull();
  });

  it('macht aus Pulver kein Getränk ohne Kalorien', () => {
    const parsed = parseProduct('1', {
      product_name: 'Eisteepulver',
      categories_tags: ['en:beverages', 'en:teas', 'en:instant-teas', 'en:beverage-powders'],
    });
    expect(parsed).toMatchObject({ state: 'incomplete', draft: { name: 'Eisteepulver' } });
  });

  it('sagt, was fehlt', () => {
    expect(parseProduct('1', {})).toBeNull();
    expect(parseProduct('1', { product_name: 'Leer' })?.state).toBe('incomplete');
  });
});

describe('Vitamine und Mineralstoffe, die nicht auf der Packung stehen', () => {
  const pasta = { 'energy-kcal_100g': 359, proteins_100g: 13, carbohydrates_100g: 71, fat_100g: 2 };

  it('kommen vom ähnlichsten Lebensmittel, die Packung geht vor', () => {
    const product = found({
      product_name: 'Spaghetti N.5',
      categories_tags: ['en:pastas', 'en:spaghetti'],
      nutriments: { ...pasta, iron_100g: 0.005 },
    });
    expect(product.per100.Mg).toBeNull();
    const { per100, similar } = complete(product);
    expect(similar).toBe(800);
    expect(per100.Mg).toBe(findFood(800)?.per100.Mg);
    expect(per100.Fe).toBe(5);
    expect(per100.protein).toBe(13);
  });

  it('trockene und gekochte Ware werden unterschieden', () => {
    const cooked = {
      'energy-kcal_100g': 110,
      proteins_100g: 8,
      carbohydrates_100g: 16,
      fat_100g: 1,
    };
    const dry = { 'energy-kcal_100g': 340, proteins_100g: 25, carbohydrates_100g: 50, fat_100g: 2 };
    const name = { product_name: 'Linsen' };
    expect(found({ ...name, nutriments: cooked }).similar).toBe(1060);
    expect(found({ ...name, nutriments: dry }).similar).toBe(370);
  });

  it('bleiben offen, wenn die Werte nicht passen oder es ein Präparat ist', () => {
    const wrong = { 'energy-kcal_100g': 20, proteins_100g: 1, carbohydrates_100g: 3, fat_100g: 0 };
    expect(found({ product_name: 'Spaghetti', nutriments: wrong }).similar).toBeUndefined();
    expect(found({ product_name: 'Whey Isolat Pasta', nutriments: pasta }).similar).toBeUndefined();
  });

  it('der Name verrät ein Getränk, wenn die Kategorie fehlt', () => {
    const nutriments = { 'energy-kcal_100g': 42, sugars_100g: 10.6, carbohydrates_100g: 10.6 };
    expect(found({ product_name: 'Cola', nutriments }).drink).toBe(true);
  });
});

describe('Produktpaket', () => {
  it('gibt zurück, was hineinging', () => {
    const product = found({
      product_name: 'Eistee\tPfirsich',
      categories_tags: ['en:beverages'],
      nutriments: { 'energy-kcal_100g': 30, sugars_100g: 7.2, salt_100g: 0 },
    });
    const copy = unpackProduct(packProduct(product));
    expect(copy).toEqual(complete({ ...product, name: 'Eistee Pfirsich' }));
    expect(Object.keys(copy.per100)).toHaveLength(VALUE_KEYS.length);
  });

  it('findet UPC-Codes mit der Null davor', () => {
    expect(fullCode('012345678905')).toBe('0012345678905');
    expect(fullCode('7610097111072')).toBe('7610097111072');
    expect(shardOf('7610097111072')).toBe(1107 % 128);
  });
});

it('Gescannte Getränke zählen beim Trinken, solange kein Alkohol drin ist', () => {
  const drink = { product_name: 'X', categories_tags: ['en:beverages'] };
  const cola = productToItem(found({ ...drink, nutriments: { 'energy-kcal_100g': 42 } }));
  const beer = productToItem(
    found({ ...drink, nutriments: { 'energy-kcal_100g': 42, alcohol_100g: 5 } }),
  );
  const meal = { items: [cola, beer] } as Meal;
  expect(drinksInMeals([meal])).toBe(330);
});
