/** Liest data/catalog.txt und prüft jede Zeile gegen die Nährwertdatenbank. */
import { readFileSync } from 'node:fs';

const foods = new Map(
  JSON.parse(readFileSync('src/data/foods.json', 'utf8')).map(([id, name]) => [id, name]),
);

const lines = readFileSync('data/catalog.txt', 'utf8')
  .split('\n')
  .map((line) => line.trim())
  .filter((line) => line && !line.startsWith('#'));

export const CATALOG = lines
  .filter((line) => !line.startsWith('~'))
  .map((line) => {
    const [name, itemText, labelText] = line.split('|').map((part) => part.trim());
    const items = itemText.split(',').map((item) => item.split(':').map(Number));
    for (const [id, grams] of items) {
      if (!foods.has(id) || !(grams > 0))
        throw new Error(`${name}: ungültige Zutat ${id}:${grams}`);
    }
    return { name, items, labels: labelText.split(/\s+/) };
  });

/** Pro Begriff die Nummer seiner Familie, sonst -1. */
export const FAMILY = CATALOG.map(() => -1);
lines
  .filter((line) => line.startsWith('~'))
  .forEach((line, family) => {
    for (const name of line.slice(1).split(',')) {
      const index = CATALOG.findIndex((entry) => entry.name === name.trim());
      if (index < 0 || FAMILY[index] >= 0)
        throw new Error(`Familie: ${name} fehlt oder ist doppelt`);
      FAMILY[index] = family;
    }
  });

export const foodName = (id) => foods.get(id);
