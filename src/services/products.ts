import { db, type Product } from '../data/db';
import type { MealItem } from '../domain/meals';
import { mapValues, type ValueKey } from '../domain/nutrients';

const API_URL = 'https://world.openfoodfacts.org/api/v2/product';
const TIMEOUT_MS = 10_000;
const DEFAULT_GRAMS = 100;
/** Mehr ist keine Portion, sondern die ganze Packung. */
const MAX_SERVING = 600;
const SEARCH_URL = 'https://search.openfoodfacts.org/search';
const SEARCH_LIMIT = 20;

/** Open Food Facts liefert Vitamine und Mineralstoffe in Gramm pro 100 g. */
const FIELDS: Record<ValueKey, [names: string[], factor: number]> = {
  kcal: [['energy-kcal'], 1],
  protein: [['proteins'], 1],
  carbs: [['carbohydrates'], 1],
  fat: [['fat'], 1],
  fiber: [['fiber'], 1],
  C: [['vitamin-c'], 1e3],
  D: [['vitamin-d'], 1e6],
  B12: [['vitamin-b12'], 1e6],
  B9: [['vitamin-b9', 'folates'], 1e6],
  A: [['vitamin-a'], 1e6],
  B6: [['vitamin-b6'], 1e3],
  Ca: [['calcium'], 1e3],
  Mg: [['magnesium'], 1e3],
  Fe: [['iron'], 1e3],
  Zn: [['zinc'], 1e3],
  K: [['potassium'], 1e3],
  I: [['iodine'], 1e6],
  E: [['vitamin-e'], 1e3],
  B1: [['vitamin-b1'], 1e3],
  B2: [['vitamin-b2'], 1e3],
  B3: [['vitamin-pp'], 1e3],
  B5: [['pantothenic-acid'], 1e3],
  Se: [['selenium'], 1e6],
  ala: [['alpha-linolenic-acid'], 1],
  // EPA und DHA stehen dort nur einzeln und fast nie vollständig.
  omega3: [[], 1],
  satFat: [['saturated-fat'], 1],
  sugar: [['sugars'], 1],
  salt: [['salt'], 1],
  // Angabe in Volumenprozent, ein Milliliter Alkohol wiegt 0,789 g.
  alcohol: [['alcohol'], 0.789],
};

interface ApiProduct {
  product_name_de?: string;
  product_name?: string;
  /** Die Suche liefert eine Liste wie ["xx:rivella"]. */
  brands?: string | string[];
  serving_quantity?: number | string;
  nutriments?: Record<string, number | string | undefined>;
}

export type ProductLookup =
  { state: 'found'; product: Product } | { state: 'unknown' } | { state: 'offline' };

export function parseProduct(code: string, data: ApiProduct): Product | null {
  const nutriments = data.nutriments ?? {};
  const per100 = mapValues((key) => {
    const [names, factor] = FIELDS[key];
    const raw = names.map((name) => nutriments[`${name}_100g`]).find((value) => value != null);
    const value = Number(raw);
    return raw == null || !Number.isFinite(value) ? null : Math.round(value * factor * 1000) / 1000;
  });
  const title = data.product_name_de || data.product_name;
  if (!title || per100.kcal === null) return null;
  const [brand = ''] = [data.brands ?? []].flat().join(',').split(',');
  const maker = brand.replace(/^\w\w:/, '').trim();
  const isNamed = title.toLowerCase().includes(maker.toLowerCase());
  const serving = Math.round(Number(data.serving_quantity));
  return {
    code,
    foodId: `ean:${code}`,
    name: isNamed ? title : `${title}, ${maker}`,
    grams: serving > 0 && serving <= MAX_SERVING ? serving : DEFAULT_GRAMS,
    per100,
  };
}

export async function lookupProduct(code: string): Promise<ProductLookup> {
  const cached = await db.products.get(code);
  if (cached) return { state: 'found', product: cached };

  const fields = 'product_name,product_name_de,brands,serving_quantity,nutriments';
  let body: { product?: ApiProduct };
  try {
    const response = await fetch(`${API_URL}/${code}?fields=${fields}`, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.status === 404) return { state: 'unknown' };
    if (!response.ok) return { state: 'offline' };
    // Auch die Antwort selbst kann bei schlechtem Netz abbrechen.
    body = (await response.json()) as { product?: ApiProduct };
  } catch {
    return { state: 'offline' };
  }
  const product = body.product ? parseProduct(code, body.product) : null;
  if (!product) return { state: 'unknown' };
  await db.products.put(product);
  return { state: 'found', product };
}

/** Sucht Markenprodukte nach Namen. `null`, wenn der Dienst nicht erreichbar ist. */
export async function searchProducts(query: string): Promise<Product[] | null> {
  const parameters = new URLSearchParams({
    q: query,
    langs: 'de',
    page_size: String(SEARCH_LIMIT * 2),
    fields: 'code,product_name,product_name_de,brands,serving_quantity,nutriments',
  });
  try {
    const response = await fetch(`${SEARCH_URL}?${parameters}`, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) return null;
    const { hits = [] } = (await response.json()) as { hits?: (ApiProduct & { code: string })[] };
    const products = hits.flatMap((hit) => parseProduct(hit.code, hit) ?? []);
    // Dasselbe Produkt steht dort oft in mehreren Packungsgrössen.
    const byName = new Map(products.map((product) => [product.name.toLowerCase(), product]));
    return [...byName.values()].slice(0, SEARCH_LIMIT);
  } catch {
    return null;
  }
}

export const productToItem = ({ foodId, name, grams, per100 }: Product): MealItem => ({
  foodId,
  name,
  grams,
  per100,
});
