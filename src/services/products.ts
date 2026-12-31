import { db } from '../data/db';
import { normalizeText } from '../domain/foods';
import { parseProduct, type ApiProduct, type Product, type ProductDraft } from '../domain/products';
import { findInPack, searchPack } from './productPack';

const API_URL = 'https://world.openfoodfacts.org/api/v2/product';
const TIMEOUT_MS = 10_000;
const SEARCH_URL = 'https://search.openfoodfacts.org/search';
const SEARCH_LIMIT = 20;
const LOCAL_LIMIT = 12;
const FIELDS = [
  'product_name',
  'product_name_de',
  'product_name_fr',
  'product_name_it',
  'product_name_en',
  'generic_name',
  'generic_name_de',
  'brands',
  'serving_quantity',
  'categories_tags',
  'nutriments',
].join(',');

export type ProductLookup =
  | { state: 'found'; product: Product }
  /** Das Produkt ist bekannt, aber niemand hat die Nährwerte abgeschrieben. */
  | { state: 'incomplete'; draft: ProductDraft }
  | { state: 'unknown' }
  | { state: 'offline' };

async function askDatabase(code: string): Promise<ProductLookup> {
  let body: { product?: ApiProduct };
  try {
    const response = await fetch(`${API_URL}/${code}?fields=${FIELDS}`, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.status === 404) return { state: 'unknown' };
    if (!response.ok) return { state: 'offline' };
    // Auch die Antwort selbst kann bei schlechtem Netz abbrechen.
    body = (await response.json()) as { product?: ApiProduct };
  } catch {
    return { state: 'offline' };
  }
  return (body.product && parseProduct(code, body.product)) || { state: 'unknown' };
}

/**
 * Sucht ein Produkt: zuerst, was auf dem Handy schon bekannt ist, dann im Netz. Geschätzte Werte
 * gelten nur, solange es keine besseren gibt.
 */
export async function lookupProduct(code: string): Promise<ProductLookup> {
  const known = (await db.products.get(code)) ?? (await findInPack(code));
  if (known && !known.estimated) return remember({ ...known, code });

  const answer = await askDatabase(code);
  if (answer.state === 'found') return remember(answer.product);
  // Fällt die Datenbank aus, liegt derselbe Eintrag meist auch bei der App.
  const spare = known ?? (await findInPack(code, true));
  return spare ? remember({ ...spare, code }) : answer;
}

async function remember(product: Product): Promise<ProductLookup> {
  await db.products.put(product);
  return { state: 'found', product };
}

/** Eigene, gescannte und bekannte Marken. Geht ohne Netz, nichts verlässt das Handy. */
export async function searchKnownProducts(query: string): Promise<Product[]> {
  const terms = normalizeText(query).split(' ').filter(Boolean);
  if (terms.length === 0) return [];
  const [mine, others] = await Promise.all([
    db.products
      .filter(({ name }) => terms.every((term) => normalizeText(name).includes(term)))
      .limit(LOCAL_LIMIT)
      .toArray(),
    searchPack(query, LOCAL_LIMIT),
  ]);
  const listed = new Set(mine.map(({ code }) => code));
  return [...mine, ...others.filter(({ code }) => !listed.has(code))].slice(0, LOCAL_LIMIT);
}

/** Sucht Markenprodukte nach Namen im Netz. `null`, wenn der Dienst nicht erreichbar ist. */
export async function searchProducts(query: string): Promise<Product[] | null> {
  const parameters = new URLSearchParams({
    q: query,
    langs: 'de',
    page_size: String(SEARCH_LIMIT * 2),
    fields: `code,${FIELDS}`,
  });
  try {
    const response = await fetch(`${SEARCH_URL}?${parameters}`, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) return null;
    const { hits = [] } = (await response.json()) as { hits?: (ApiProduct & { code: string })[] };
    const products = hits.flatMap((hit) => {
      const parsed = parseProduct(hit.code, hit);
      return parsed?.state === 'found' ? parsed.product : [];
    });
    // Dasselbe Produkt steht dort oft in mehreren Packungsgrössen.
    const byName = new Map(products.map((product) => [product.name.toLowerCase(), product]));
    return [...byName.values()].slice(0, SEARCH_LIMIT);
  } catch {
    return null;
  }
}
