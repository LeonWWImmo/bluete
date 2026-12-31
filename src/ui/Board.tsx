import type { ReactNode } from 'react';

interface BoardProps<T> {
  label: string;
  items: readonly T[];
  keyOf: (item: T) => string;
  /** Höhe der Karte im Verhältnis zur Breite. */
  heightOf: (item: T) => number;
  children: (item: T) => ReactNode;
}

/** Pinnwand mit zwei Spalten. Jede Karte kommt dorthin, wo gerade mehr Platz ist. */
export function Board<T>({ label, items, keyOf, heightOf, children }: BoardProps<T>) {
  const columns = [
    { height: 0, items: [] as T[] },
    { height: 0, items: [] as T[] },
  ];
  for (const item of items) {
    const column = columns[0].height <= columns[1].height ? columns[0] : columns[1];
    column.items.push(item);
    column.height += heightOf(item);
  }
  return (
    <div className="board" role="group" aria-label={label}>
      {columns.map((column, index) => (
        <ul key={index}>
          {column.items.map((item) => (
            <li key={keyOf(item)}>{children(item)}</li>
          ))}
        </ul>
      ))}
    </div>
  );
}
