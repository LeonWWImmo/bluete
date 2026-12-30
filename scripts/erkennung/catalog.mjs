/** Liest data/catalog.txt und prüft jede Zeile gegen die Nährwertdatenbank. */
import { readFileSync } from 'node:fs';

const read = (file) => JSON.parse(readFileSync(`src/data/${file}`, 'utf8'));
const foods = new Map([
  ...read('foods.json').map(([id, name]) => [id, name]),
  ...read('foods-bls.json').foods.map(([id, name]) => [`bls:${id}`, name]),
  ...read('recipes.json').map(([id, name]) => [`rez:${id}`, name]),
]);

/** "378:150" oder "bls:G450132:200": Die Menge steht hinter dem letzten Doppelpunkt. */
function parseItem(text) {
  const [, id, grams] = text.trim().match(/^(.+):(\d+)$/) ?? [];
  return [/^\d+$/.test(id) ? Number(id) : id, Number(grams)];
}

const lines = readFileSync('data/catalog.txt', 'utf8')
  .split('\n')
  .map((line) => line.trim())
  .filter((line) => line && !line.startsWith('#'));

export const CATALOG = lines
  .filter((line) => !/^[~+]/.test(line))
  .map((line) => {
    const [name, itemText, labelText, description] = line.split('|').map((part) => part.trim());
    const items = itemText.split(',').map(parseItem);
    for (const [id, grams] of items) {
      if (!foods.has(id) || !(grams > 0))
        throw new Error(`${name}: ungültige Zutat ${id}:${grams}`);
    }
    const labels = labelText.split(/\s+/).filter((label) => label !== '-');
    if (labels.length === 0 && !description) {
      throw new Error(`${name}: weder Fotos noch Beschreibung`);
    }
    return { name, items, labels, description };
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
      // Ihre Werte sind nicht mit denen aus Fotos vergleichbar und dürfen nicht mitzählen.
      if (CATALOG[index].labels.length === 0) throw new Error(`Familie: ${name} hat keine Fotos`);
      FAMILY[index] = family;
    }
  });

/** Name eines Gerichts → Begriffe, die es schon enthält. */
export const COVERS = new Map(
  lines
    .filter((line) => line.startsWith('+'))
    .map((line) => {
      const [dish, list] = line.slice(1).split(':');
      const names = [dish, ...list.split(',')].map((name) => name.trim());
      for (const name of names) {
        if (!CATALOG.some((entry) => entry.name === name))
          throw new Error(`Gericht: ${name} fehlt`);
      }
      return [names[0], names.slice(1)];
    }),
);

export const foodName = (id) => foods.get(id);
