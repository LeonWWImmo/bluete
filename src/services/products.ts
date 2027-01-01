import { db } from '../data/db';
import pack from '../data/productPack.json';
import { normalizeText } from '../domain/foods';
import type { FoodId, MealItem } from '../domain/meals';
import {
  complete,
  parseProduct,
  type ApiProduct,
  type Product,
  type ProductDraft,
} from '../domain/products';
import { fillHidden, needsValues, similarFood } from '../domain/similarFoods';
import { findInPack, isReady, searchPack } from './productPack';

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
  const parsed = body.product && parseProduct(code, body.product);
  if (!parsed) return { state: 'unknown' };
  return parsed.state === 'found' ? { ...parsed, product: complete(parsed.product) } : parsed;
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

const isOpen = ({ similar, per100 }: Pick<MealItem, 'similar' | 'per100'>) =>
  similar === undefined && needsValues(per100);

/** Das ähnlichste Lebensmittel eines Produkts, das schon vor der Schätzung bekannt war. */
const findSimilar = async (code: string, { name, per100 }: Pick<MealItem, 'name' | 'per100'>) =>
  (await findInPack(code))?.similar ?? similarFood(name, [], per100);

async function remember(known: Product): Promise<ProductLookup> {
  const similar = isOpen(known) ? await findSimilar(known.code, known) : undefined;
  const product = similar === undefined ? known : complete({ ...known, similar });
  await db.products.put(product);
  return { state: 'found', product };
}

/**
 * Holt Vitamine und Mineralstoffe für alles nach, was früher gescannt und gegessen wurde. Einmal pro
 * Produktpaket genügt.
 */
export async function enrichHistory(): Promise<void> {
  if ((await db.state.get('ergaenzt'))?.version === pack.version) return;

  const [products, meals, recipes] = await Promise.all([
    db.products.toArray(),
    db.meals.toArray(),
    db.recipes.toArray(),
  ]);
  const open = new Map<FoodId, Pick<MealItem, 'name' | 'per100'>>(
    [...products, ...meals.flatMap(({ items }) => items), ...recipes.flatMap(({ items }) => items)]
      .filter((item) => String(item.foodId).startsWith('ean:') && isOpen(item))
      .map((item) => [item.foodId, item]),
  );
  const similarOf = new Map<FoodId, number>();
  for (const [foodId, item] of open) {
    const similar = await findSimilar(String(foodId).slice('ean:'.length), item);
    if (similar !== undefined) similarOf.set(foodId, similar);
  }
  const fill = <T extends Pick<MealItem, 'foodId' | 'similar' | 'per100'>>(item: T): T => {
    const similar = similarOf.get(item.foodId);
    return similar === undefined || !isOpen(item)
      ? item
      : { ...item, similar, per100: fillHidden(item.per100, similar) };
  };
  const hasOpen = ({ items }: { items: MealItem[] }) =>
    items.some((item) => similarOf.has(item.foodId) && isOpen(item));
  const fillAll = (entry: { items: MealItem[] }) => {
    entry.items = entry.items.map(fill);
  };
  await db.transaction('rw', db.products, db.meals, db.recipes, db.state, async () => {
    await db.products
      .filter((product) => similarOf.has(product.foodId) && isOpen(product))
      .modify((product) => void Object.assign(product, fill(product)));
    await db.meals.filter(hasOpen).modify(fillAll);
    await db.recipes.filter(hasOpen).modify(fillAll);
    await db.state.put({ id: 'ergaenzt', at: Date.now(), version: pack.version });
  });
}

/** Nach dem Einspielen einer alten Sicherung. Fehlt das Paket noch, geht es nach dem Laden weiter. */
export async function enrichHistoryAgain(): Promise<void> {
  await db.state.delete('ergaenzt');
  if (isReady()) await enrichHistory();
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
      return parsed?.state === 'found' ? complete(parsed.product) : [];
    });
    // Dasselbe Produkt steht dort oft in mehreren Packungsgrössen.
    const byName = new Map(products.map((product) => [product.name.toLowerCase(), product]));
    return [...byName.values()].slice(0, SEARCH_LIMIT);
  } catch {
    return null;
  }
}
