/**
 * Rechnet die Gerichte aus data/rezepte.txt zu Nährwerten pro 100 g zusammen.
 * Zuerst build-foods.mjs und build-bls.mjs laufen lassen.
 */
import { readFileSync, writeFileSync } from 'node:fs';

const TARGET_FILE = 'src/data/recipes.json';
/** Fehlt ein Wert bei mehr als diesem Gewichtsanteil der Zutaten, gilt er als unbekannt. */
const MAX_UNKNOWN = 0.3;

const read = (file) => JSON.parse(readFileSync(file, 'utf8'));
const foods = new Map(
  [...read('src/data/foods.json'), ...read('src/data/foods-bls.json').foods].map((food) => [
    String(food[0]),
    { name: food[1], values: food.at(-1) },
  ]),
);

/** Bleibt gleich, auch wenn Zeilen dazukommen. Der Name darf sich danach nicht mehr ändern. */
const idOf = (name) =>
  name
    .toLowerCase()
    .replace(/[äöü]/g, (umlaut) => ({ ä: 'ae', ö: 'oe', ü: 'ue' })[umlaut])
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^a-z0-9]+/g, '-');

function parse(line) {
  const [name, synonyms, category, list, water] = line.split('|').map((part) => part.trim());
  const parts = list.split(',').map((part) => {
    const [id, grams] = part.trim().split(':');
    const food = foods.get(id);
    if (!food || !(Number(grams) > 0)) throw new Error(`${name}: unbekannte Zutat "${part}"`);
    return { ...food, grams: Number(grams) };
  });
  const solid = parts.reduce((sum, { grams }) => sum + grams, 0);
  const total = solid + Number(water);
  const values = parts[0].values.map((_, key) => {
    const unknown = parts.filter(({ values }) => values[key] === null);
    if (unknown.reduce((sum, { grams }) => sum + grams, 0) > solid * MAX_UNKNOWN) return null;
    const amount = parts.reduce((sum, { values, grams }) => sum + (values[key] ?? 0) * grams, 0);
    return Number((amount / total).toPrecision(3));
  });
  if (process.argv.includes('--zeigen')) {
    console.log(`${name}: ${total} g, ${Math.round((values[0] * total) / 100)} kcal`);
    console.log(
      `   ${parts.map(({ name, grams }) => `${grams} ${name.slice(0, 32)}`).join(' · ')}`,
    );
  }
  return [idOf(name), name, synonyms, category, values, total];
}

const recipes = readFileSync('data/rezepte.txt', 'utf8')
  .split('\n')
  .filter((line) => line.trim() && !line.startsWith('#'))
  .map(parse);
if (new Set(recipes.map(([id]) => id)).size !== recipes.length) throw new Error('Doppelter Name');
writeFileSync(
  TARGET_FILE,
  `[\n${recipes.map((recipe) => JSON.stringify(recipe)).join(',\n')}\n]\n`,
);
console.log(`${recipes.length} Gerichte nach ${TARGET_FILE} geschrieben.`);
