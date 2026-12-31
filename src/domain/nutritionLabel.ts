import type { ValueKey } from './nutrients';
import type { TextLine } from './recipeText';

/** Was auf jeder Packung stehen muss, pro 100 g oder 100 ml. */
export const LABEL_KEYS = [
  'kcal',
  'fat',
  'satFat',
  'carbs',
  'sugar',
  'fiber',
  'protein',
  'salt',
] as const satisfies readonly ValueKey[];
export type LabelKey = (typeof LABEL_KEYS)[number];
export type LabelValues = Partial<Record<LabelKey, number>>;

/** Auf Schweizer Packungen steht alles deutsch, französisch und italienisch nebeneinander. */
const LABELS: readonly (readonly [Exclude<LabelKey, 'kcal'>, RegExp])[] = [
  [
    'satFat',
    /ges[äa]e?ttigte?r?(?:\s+fetts[äa]e?uren?)?|(?:acides\s+gras\s+)?satur[ée]e?s|(?:acidi\s+grassi\s+)?saturi|(?:of which\s+)?saturate[sd](?:\s+fat)?/gi,
  ],
  ['fat', /(?<!tigte\s*)fett(?!s)|mati[èe]res?\s+grasses?|lipides|(?<!acidi\s*)grassi|\bfat\b/gi],
  ['sugar', /zucker(?!art)|sucres?\b|zuccheri|sugars?\b/gi],
  ['carbs', /k[o0]hlenhydrate?|glucides|carboidrati|carbohydrates?/gi],
  ['fiber', /ballaststoffe?|fibres?(?:\s+alimentaires)?|fibre(?:\s+alimentari)?/gi],
  ['protein', /eiwei(?:ss|ß|b|8)|prot[ée]ines?|proteine|protein/gi],
  ['salt', /\bsalz|\bsel\b|\bsale\b|\bsalt\b/gi],
];

const KJ_PER_KCAL = 4.184;
const MAX_KCAL = 900;

/** Verwechslungen der Texterkennung: O statt 0 und 9 statt g. */
const repair = (text: string) =>
  text
    .replace(/(?<![\p{L}\d])[Oo](?=\s*[.,]\s*\d|\s*g\b)/gu, '0')
    .replace(/(\d)\s*[.,]\s+(?=\d)/g, '$1.')
    .replace(/(\d[.,]\d{1,2})9(?![\d.,]|\s*(?:g|mg|k)\b)/g, '$1 g')
    .replace(/(?<![\d.,])09(?![\d.,])/g, '0 g');

const NUMBER = /(<\s*)?(\d+(?:[.,]\d+)?)(?!\d*\s*%|[.,]?\d)/g;

const toNumber = (text: string) => Number(text.replace(',', '.'));

function numbersIn(text: string): number[] {
  return [...text.matchAll(NUMBER)].map(([, less, digits]) => (less ? 0 : toNumber(digits)));
}

/** Manche Tabellen nennen zuerst die Portion. Ergibt die Spalte, in der "100 g" steht. */
function columnOf100(lines: readonly string[]): number {
  for (const line of lines) {
    const amounts = [...line.matchAll(/(\d+)\s*(?:g|ml|cl|dl)\b/gi)].map(([, digits]) => digits);
    const column = amounts.indexOf('100');
    if (column > 0 && amounts.length === 2 && !LABELS.some(([, label]) => line.search(label) >= 0))
      return column;
  }
  return 0;
}

const pick = (values: readonly number[], column: number) => values[column] ?? values[0];

function readEnergy(lines: readonly string[], column: number): number | undefined {
  const read = (unit: RegExp) => {
    for (const line of lines) {
      const values = [...line.matchAll(unit)].map(([, digits]) =>
        toNumber(digits.replace(/['’\s]/g, '')),
      );
      if (values.length > 0) return pick(values, column);
    }
  };
  const kcal = read(/(\d+(?:[.,]\d+)?)\s*k?cal\b/gi);
  if (kcal !== undefined && kcal <= MAX_KCAL) return kcal;
  const kj = read(/(\d+(?:['’\s]\d{3})*(?:[.,]\d+)?)\s*kj\b/gi);
  return kj === undefined ? undefined : Math.round(kj / KJ_PER_KCAL);
}

/** Liest eine Nährwerttabelle aus erkanntem Text. Was unsicher ist, bleibt leer. */
export function parseNutritionLabel(input: readonly TextLine[]): LabelValues {
  const lines = input.map(({ text }) => repair(text));
  const column = columnOf100(lines);
  const values: LabelValues = {};
  const kcal = readEnergy(lines, column);
  if (kcal !== undefined) values.kcal = kcal;

  lines.forEach((line, index) => {
    const found = LABELS.flatMap(([key, label]) =>
      [...line.matchAll(label)].map((match) => ({
        key,
        start: match.index,
        end: match.index + match[0].length,
      })),
    ).sort((a, b) => a.start - b.start);
    found.forEach(({ key, end }, position) => {
      const next = found.at(position + 1);
      if (next?.key === key || values[key] !== undefined) return;
      let numbers = numbersIn(line.slice(end, next?.start));
      // Bei schmalen Tabellen steht die Zahl auf der nächsten Zeile.
      if (numbers.length === 0 && !next && /^[\s<\d]/.test(lines[index + 1] ?? '')) {
        numbers = numbersIn(lines[index + 1]);
      }
      const value = pick(numbers, column);
      if (value !== undefined && value <= 100) values[key] = value;
    });
  });
  if ((values.sugar ?? 0) > (values.carbs ?? 100)) delete values.sugar;
  if ((values.satFat ?? 0) > (values.fat ?? 100)) delete values.satFat;
  return values;
}
