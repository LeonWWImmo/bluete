/**
 * Baut das Produktpaket aus dem Gesamtauszug von Open Food Facts (ODbL).
 *
 *   curl -LO https://static.openfoodfacts.org/data/en.openfoodfacts.org.products.csv.gz
 *   npm run data:produkte -- en.openfoodfacts.org.products.csv.gz
 */
import { createReadStream, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { createGunzip } from 'node:zlib';
import { packProduct, parseProduct, shardOf, SHARDS } from '../src/domain/products.ts';
import { isProductCode } from '../src/domain/productCode.ts';

const [source] = process.argv.slice(2);
if (!source) throw new Error('Welche Datei? Siehe Kopf dieses Skripts.');

const OUT = 'public/produkte';
/** Daraus kommt alles, was brauchbar ist. */
const HOME = /en:(?:switzerland|liechtenstein|germany|austria)/;
/** Aus anderen Ländern nur, was oft gescannt wird: Ferien, Importe, internationale Marken. */
const MIN_SCANS_ABROAD = 12;
/** Bekannte Produkte für die Suche nach Namen. */
const SEARCHABLE = 24_000;
const HOME_BONUS = 4;
const SWISS_BONUS = 12;

interface Entry {
  row: string;
  name: string;
  score: number;
}

/** Ein Ausschnitt hält sonst die ganze Zeile im Speicher fest, bei 4 Millionen Zeilen zu viel. */
const copy = (text: string) => Buffer.from(text).toString();

const lines = createInterface({
  input: createReadStream(source).pipe(createGunzip({ chunkSize: 1 << 20 })),
  crlfDelay: Infinity,
});
let columns: string[] | undefined;
let nutrientColumns: [name: string, index: number][] = [];
const at: Record<string, number> = {};
const entries = new Map<string, Entry>();
const stats = { read: 0, home: 0, incomplete: 0 };

for await (const line of lines) {
  const cells = line.split('\t');
  if (!columns) {
    columns = cells;
    columns.forEach((name, index) => (at[name] = index));
    nutrientColumns = columns.flatMap((name, index) =>
      name.endsWith('_100g') ? [[name, index] as [string, number]] : [],
    );
    continue;
  }
  stats.read += 1;
  const countries = cells[at.countries_tags] ?? '';
  const scans = Number(cells[at.unique_scans_n]) || 0;
  const isHome = HOME.test(countries);
  if (!isHome && scans < MIN_SCANS_ABROAD) continue;
  const code = cells[0];
  if (!isProductCode(code)) continue;
  stats.home += 1;
  const parsed = parseProduct(code, {
    product_name: cells[at.product_name],
    generic_name: cells[at.generic_name],
    brands: cells[at.brands],
    serving_quantity: cells[at.serving_quantity],
    categories_tags: cells[at.categories_tags]?.split(','),
    nutriments: Object.fromEntries(nutrientColumns.map(([name, index]) => [name, cells[index]])),
  });
  if (parsed?.state !== 'found') {
    stats.incomplete += 1;
    continue;
  }
  const isSwiss = countries.includes('en:switzerland');
  entries.set(copy(code), {
    row: copy(packProduct(parsed.product)),
    name: copy(parsed.product.name),
    score: (scans + 1) * (isSwiss ? SWISS_BONUS : isHome ? HOME_BONUS : 1),
  });
}

const all = [...entries].sort(([, a], [, b]) => b.score - a.score);
const shards: string[][] = Array.from({ length: SHARDS }, () => []);
for (const [code, { row }] of all) shards[shardOf(code)].push(row);

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
let bytes = 0;
const save = (name: string, rows: readonly string[]) => {
  // Mit Umbruch vor und nach jeder Zeile findet `indexOf` eine Nummer ohne Zerlegen.
  const text = `\n${rows.join('\n')}\n`;
  bytes += Buffer.byteLength(text);
  writeFileSync(`${OUT}/${name}.txt`, text);
};
shards.forEach((rows, index) => save(String(index), rows));

/** Dasselbe Getränk gibt es in vielen Packungen. Zum Suchen reicht die bekannteste. */
const seen = new Set<string>();
const known = all.filter(([, { name }]) => {
  const key = name.toLowerCase().replace(/[^\p{L}\d]+/gu, ' ');
  return !seen.has(key) && seen.add(key);
});
save(
  'suche',
  known.slice(0, SEARCHABLE).map(([, { row }]) => row),
);
writeFileSync(
  'src/data/productPack.json',
  `${JSON.stringify({ version: new Date().toISOString().slice(0, 10), count: all.length })}\n`,
);
console.log(stats, `${all.length} Produkte, ${(bytes / 1e6).toFixed(1)} MB`);
