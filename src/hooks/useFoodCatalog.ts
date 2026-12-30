import { useEffect, useState } from 'react';
import { FOODS, loadAllFoods, type Food } from '../domain/foods';
import { createFoodSearch, searchSwissFoods, type FoodSearch } from '../domain/foodSearch';

export interface FoodCatalog {
  foods: readonly Food[];
  search: FoodSearch;
}

const SWISS: FoodCatalog = { foods: FOODS, search: searchSwissFoods };
let full: Promise<FoodCatalog> | undefined;

function loadCatalog(): Promise<FoodCatalog> {
  full ??= loadAllFoods().then((foods) => ({ foods, search: createFoodSearch(foods) }));
  full.catch(() => (full = undefined));
  return full;
}

/** Zuerst die Schweizer Datenbank, kurz darauf die ganze Liste. */
export function useFoodCatalog(): FoodCatalog {
  const [catalog, setCatalog] = useState(SWISS);
  useEffect(() => {
    let active = true;
    loadCatalog()
      .then((loaded) => active && setCatalog(loaded))
      // Ohne die grosse Liste bleibt die Schweizer Datenbank, damit lässt sich weiterarbeiten.
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);
  return catalog;
}
