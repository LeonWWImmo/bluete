export interface ShoppingItem {
  id: string;
  label: string;
  /** Wofür es gut ist oder aus welchem Rezept es stammt. */
  note?: string;
  done: boolean;
  addedAt: number;
}

/** Offenes zuerst, Erledigtes ans Ende. */
export const sortShopping = (items: readonly ShoppingItem[]) =>
  [...items].sort((a, b) => Number(a.done) - Number(b.done) || a.addedAt - b.addedAt);
