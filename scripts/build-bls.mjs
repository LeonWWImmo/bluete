/**
 * Ergänzt die Schweizer Datenbank um den Bundeslebensmittelschlüssel (BLS).
 * Quelle: Max Rubner-Institut (2025), BLS 4.0, CC BY 4.0, https://blsdb.de
 *         DOI 10.25826/Data20251217-134202-0
 *
 * Die Excel-Datei zuerst auf blsdb.de herunterladen und in SOURCE_FILE ablegen.
 * Ergebnis: src/data/foods-bls.json.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import ExcelJS from 'exceljs';
import { toLocalName } from './bls-names.mjs';

const SOURCE_FILE = 'data/source/bls/x/BLS_4_0_2025_DE/BLS_4_0_Daten_2025_DE.xlsx';
/** Das Lesen der Excel-Datei dauert, darum bleibt der Rohinhalt liegen. */
const ROWS_FILE = 'data/source/bls/rows.json';
const TARGET_FILE = 'src/data/foods-bls.json';

/** Reihenfolge muss zu VALUE_KEYS in src/domain/nutrients.ts passen. Selen fehlt in der Quelle. */
const COLUMNS = [
  ['ENERCC'],
  ['PROT625'],
  ['CHO'],
  ['FAT'],
  ['FIBT'],
  ['VITC'],
  ['VITD'],
  ['VITB12'],
  ['FOL'],
  ['VITAA'],
  ['VITB6', 1 / 1000],
  ['CA'],
  ['MG'],
  ['FE'],
  ['ZN'],
  ['K'],
  ['ID'],
  ['VITE'],
  ['THIA'],
  ['RIBF'],
  ['NIAEQ'],
  ['PANTAC'],
  [null],
  ['F18:3CN3'],
  [['F20:5CN3', 'F22:6CN3'], 1000],
  ['FASAT'],
  ['SUGAR'],
  ['NACL'],
  ['ALC'],
];

/** Zutaten für die Industrie, Teilstücke und Rohmassen, die niemand als Mahlzeit einträgt. */
const SKIP =
  /[Bb]rät|für Gebäck|Fettwamme|intermuskulär|wie gewachsen|Schwartenzug|Schwarte|Innereien|\b(?:Magen|Milz|Lunge|Hirn|Euter|Blut|Bries|Pansen)\b|Hammel|Rentier|Pferd|geeignet für Beikost|Säuglings|\(E \d+\)|Milchsäure|Glutamat|Aspartam|Cyclamat|Saccharin|Fischleberöl|Butterfett|Talg|talg|ungezuckert, Pulver|Puddingpulver|Backmargarine|Siedefett|\bRohmasse\b|Teig roh|teig roh|teig eifrei, roh|\(Hefeteig\) roh|Schaf (?!milch|käse|Kotelett|Keule|Rücken|Hackfleisch|Filet|Haxe|Lende)/;

const CATEGORY = {
  C: 'Brote, Flocken und Frühstückscerealien/Getreide',
  B: 'Brote, Flocken und Frühstückscerealien/Brote',
  E: 'Getreideprodukte, Hülsenfrüchte und Kartoffeln/Teigwaren',
  F: 'Früchte',
  G: 'Gemüse',
  H: 'Nüsse, Samen und Hülsenfrüchte',
  K: 'Getreideprodukte, Hülsenfrüchte und Kartoffeln',
  M: 'Milch und Milchprodukte',
  N: 'Alkoholfreie Getränke',
  P: 'Alkoholhaltige Getränke',
  D: 'Süssigkeiten/Kuchen',
  S: 'Süssigkeiten',
  Q: 'Fette und Öle',
  R: 'Verschiedenes',
  T: 'Fisch',
  U: 'Fleisch und Innereien',
  V: 'Fleisch und Innereien',
  W: 'Fleisch- und Wurstwaren',
  X: 'Gerichte',
  Y: 'Gerichte',
};
/** Genauer eingeordnet, weil Portion und Auswahl davon abhängen. Die erste Regel gilt. */
const RULES = [
  [/^E1/, /./, 'Eier'],
  [/^S2/, /./, 'Süssigkeiten/Glacen'],
  [/^N/, /pulver(?!.*(?:Milch|Wasser))/i, 'Verschiedenes'],
  [/^M/, /Joghurt|Kefir|Quark|Dickmilch|Skyr/i, 'Milch und Milchprodukte/Joghurt'],
  [/^M/, /käse|Käse/, 'Milch und Milchprodukte/Käse'],
  [/^M/, /milch|Milch|Molke|shake|drink/i, 'Milch und Milchprodukte/Milch'],
  [/^H/, /drink|Drink/, 'Milch und Milchprodukte/Milchalternativen'],
  [/^H/, /Joghurtalternative/, 'Milch und Milchprodukte/Joghurtalternativen'],
  [
    /^H/,
    /Linse|[Bb]ohne|[Ee]rbse|Tofu|Tempeh|Vegan|vegan|Bratling|Sprossen|sprossen|Kichererb|Lupine|Seitan/,
    'Pflanzliche Proteinlieferanten',
  ],
  [/^K7/, /./, 'Gemüse/Pilze'],
  [/^K28/, /chips/, 'Salzige Snacks/Chips'],
  [/^C/, /Popcorn|chips|Reiswaffel/, 'Salzige Snacks'],
  [/^[XY]/, /^[^,(]*(?:suppe|brühe|eintopf|Bouillon)/i, 'Gerichte/Eintöpfe und Suppen'],
  [
    /^[XY]/,
    /^[^,( ]*(?:sauce|dressing|marinade|mayonnaise|remoulade|butter|dip|pesto|ketchup)\b/i,
    'Verschiedenes/Saucen',
  ],
  [/^[XY]/, /^[^,(]*salat\b/i, 'Gerichte/Salate'],
  [
    /^[XY]/,
    /^[^,(]*(?:Sandwich|burger|Burger(?! National)|Döner|Hot ?dog|Toast)/,
    'Gerichte/Sandwiches',
  ],
  [
    /^[XY]/,
    /^(?!Leber|Blut|Fisch|Fleisch)[^,(]*(?:pudding|flammeri|creme\b|kompott|grütze|gelee|glace|mousse|tiramisu|quarkspeise)/i,
    'Süssigkeiten/Cremen und Pudding',
  ],
];

async function readRows() {
  if (existsSync(ROWS_FILE)) return JSON.parse(readFileSync(ROWS_FILE, 'utf8'));
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(SOURCE_FILE);
  const rows = [];
  workbook.worksheets[0].eachRow((row) => {
    rows.push(row.values.map((cell) => cell?.richText?.map(({ text }) => text).join('') ?? cell));
  });
  writeFileSync(ROWS_FILE, JSON.stringify(rows));
  return rows;
}

const round = (value) => Number(value.toPrecision(3));

/** Spuren und nicht nachweisbare Mengen zählen als null, ein Strich heisst unbekannt. */
function parseValue(raw) {
  if (typeof raw === 'number') return raw;
  return /^(?:TR|<LO[DQ])/.test(String(raw)) ? 0 : null;
}

const [header, ...rows] = await readRows();
const columnOf = (code) => {
  const index = header.findIndex((title) => String(title ?? '').startsWith(`${code} `));
  if (index < 0) throw new Error(`Spalte fehlt in der Quelle: ${code}`);
  return index;
};
const sources = COLUMNS.map(([codes, factor = 1]) => ({
  columns: codes === null ? null : [codes].flat().map(columnOf),
  factor,
}));

function readValue(row, { columns, factor }) {
  const values = columns?.map((column) => parseValue(row[column])) ?? [null];
  if (values.includes(null)) return null;
  return round(values.reduce((sum, value) => sum + value, 0) * factor);
}

const withoutFrozen = (name) => name.replace(/,? tiefgefroren/, '').replace(/ ,/g, ',');
const sourceNames = new Set(rows.map((row) => row[2].replace(/,/g, '')));
const isFrozenTwin = (name) =>
  name.includes('tiefgefroren') &&
  [withoutFrozen(name), `${withoutFrozen(name)} roh`].some((twin) =>
    sourceNames.has(twin.replace(/,/g, '').replace(/ {2,}/g, ' ').trim()),
  );

const swiss = JSON.parse(readFileSync('src/data/foods.json', 'utf8'));
const taken = new Set(swiss.map(([, name]) => name.toLowerCase()));
const categories = [];
const indexOf = (category) => {
  if (!categories.includes(category)) categories.push(category);
  return categories.indexOf(category);
};

const foods = [];
for (const row of rows) {
  const [, code, source] = row;
  if (SKIP.test(source) || isFrozenTwin(source)) continue;
  const { name, synonyms } = toLocalName(source);
  if (taken.has(name.toLowerCase())) continue;
  const values = sources.map((column) => readValue(row, column));
  if (values[0] === null) continue;
  taken.add(name.toLowerCase());
  const category =
    RULES.find(([codes, names]) => codes.test(code) && names.test(name))?.[2] ?? CATEGORY[code[0]];
  if (!category) throw new Error(`Keine Kategorie für ${code} ${name}`);
  foods.push([code, name, synonyms, indexOf(category), values]);
}

const lines = foods.map((food) => JSON.stringify(food)).join(',\n');
writeFileSync(TARGET_FILE, `{"categories":${JSON.stringify(categories)},"foods":[\n${lines}\n]}\n`);
console.log(`${foods.length} von ${rows.length} Einträgen nach ${TARGET_FILE} geschrieben.`);
