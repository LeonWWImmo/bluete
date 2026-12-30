/**
 * Wandelt die Schweizer Nährwertdatenbank (Excel) in eine kompakte JSON-Datei um.
 * Quelle: https://naehrwertdaten.ch (BLV), Nutzung mit Quellenangabe erlaubt.
 *
 * Ergebnis: src/data/foods.json, Werte pro 100 g in der Reihenfolge von COLUMNS.
 */
import { createWriteStream, existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import ExcelJS from 'exceljs';

const SOURCE_URL =
  'https://naehrwertdaten.ch/wp-content/uploads/2026/07/Schweizer_Nahrwertdatenbank.xlsx';
const SOURCE_FILE = 'data/source/naehrwertdatenbank.xlsx';
const TARGET_FILE = 'src/data/foods.json';
const HEADER_ROW = 3;

/** Reihenfolge muss zu VALUE_KEYS in src/domain/nutrients.ts passen. */
const COLUMNS = {
  kcal: 'Energie, Kilokalorien (kcal)',
  protein: 'Protein (g)',
  carbs: 'Kohlenhydrate, verfügbar (g)',
  fat: 'Fett, total (g)',
  fiber: 'Nahrungsfasern (g)',
  C: 'Vitamin C (Ascorbinsäure) (mg)',
  D: 'Vitamin D (Calciferol) (µg)',
  B12: 'Vitamin B12 (Cobalamin) (µg)',
  B9: 'Folat (µg)',
  A: 'Vitamin A-Aktivität, RAE (µg)',
  B6: 'Vitamin B6 (Pyridoxin) (mg)',
  Ca: 'Calcium (Ca) (mg)',
  Mg: 'Magnesium (Mg) (mg)',
  Fe: 'Eisen (Fe) (mg)',
  Zn: 'Zink (Zn) (mg)',
  K: 'Kalium (K) (mg)',
  I: 'Jod (I) (µg)',
  E: 'Vitamin E (α-Tocopherol) (mg)',
  B1: 'Vitamin B1 (Thiamin) (mg)',
  B2: 'Vitamin B2 (Riboflavin) (mg)',
  B3: 'Niacin equivalent (mg)',
  B5: 'Pantothensäure (mg)',
  Se: 'Selen (Se) (µg)',
  ala: 'Alpha-Linolensäure (g)',
  omega3: ['Eicosapentaensäure (EPA) (g)', 'Docosahexaensäure (DHA) (g)'],
  satFat: 'Fettsäuren, gesättigt (g)',
  sugar: 'Zucker (g)',
  salt: 'Salz (NaCl) (g)',
  alcohol: 'Alkohol (g)',
};
/** Langkettige Omega-3-Fettsäuren stehen in Gramm in der Quelle, die App rechnet in Milligramm. */
const FACTORS = { omega3: 1000 };

const normalize = (text) =>
  String(text ?? '')
    .replace(/\s+/g, ' ')
    .trim();

/** Zahl, "Sp." (Spuren), "<0.5" (unter Nachweisgrenze) oder "k.A." (unbekannt). */
function parseValue(raw) {
  if (typeof raw === 'number') return Math.round(raw * 1000) / 1000;
  const text = normalize(raw);
  if (text === 'Sp.') return 0;
  if (text.startsWith('<')) return Number(text.slice(1)) / 2;
  return null;
}

async function ensureSource() {
  if (existsSync(SOURCE_FILE)) return;
  console.log('Lade Nährwertdatenbank …');
  await mkdir('data/source', { recursive: true });
  const response = await fetch(SOURCE_URL);
  if (!response.ok) throw new Error(`Download fehlgeschlagen: HTTP ${response.status}`);
  await pipeline(Readable.fromWeb(response.body), createWriteStream(SOURCE_FILE));
}

await ensureSource();
const workbook = new ExcelJS.Workbook();
await workbook.xlsx.readFile(SOURCE_FILE);
const sheet = workbook.getWorksheet('Generische Lebensmittel');
const header = sheet.getRow(HEADER_ROW).values.map(normalize);

const columnOf = (title) => {
  const index = header.indexOf(title);
  if (index < 0) throw new Error(`Spalte fehlt in der Quelle: ${title}`);
  return index;
};
const valueColumns = Object.entries(COLUMNS).map(([key, titles]) => ({
  columns: [titles].flat().map(columnOf),
  factor: FACTORS[key] ?? 1,
}));

/** Summe der Spalten. Fehlt eine davon, ist auch die Summe unbekannt. */
function readValue(row, { columns, factor }) {
  const values = columns.map((column) => parseValue(row.getCell(column).value));
  if (values.includes(null)) return null;
  return Math.round(values.reduce((sum, value) => sum + value, 0) * factor * 1000) / 1000;
}

const foods = [];
sheet.eachRow((row, number) => {
  const id = row.getCell(columnOf('ID')).value;
  if (number <= HEADER_ROW || !id) return;
  foods.push([
    Number(id),
    normalize(row.getCell(columnOf('Name')).value),
    normalize(row.getCell(columnOf('Synonyme')).value),
    normalize(row.getCell(columnOf('Kategorie')).value).split(';')[0],
    valueColumns.map((source) => readValue(row, source)),
  ]);
});

if (new Set(foods.map(([id]) => id)).size !== foods.length) throw new Error('Doppelte IDs');
await writeFile(TARGET_FILE, `[\n${foods.map((food) => JSON.stringify(food)).join(',\n')}\n]\n`);
console.log(`${foods.length} Lebensmittel nach ${TARGET_FILE} geschrieben.`);
