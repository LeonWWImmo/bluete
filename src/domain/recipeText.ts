import { normalizeText } from './foods';
import { INGREDIENT_WORDS, type IngredientWord } from './ingredientWords';
import type { FoodId } from './meals';

/** Eine erkannte Textzeile. Die Höhe hilft, den Titel zu finden. */
export interface TextLine {
  text: string;
  height?: number;
}

export interface ParsedIngredient {
  /** Zeile, wie sie im Rezept steht. */
  text: string;
  foodId?: FoodId;
  grams?: number;
  /** Ohne nennenswerte Nährwerte, wird nur angezeigt. */
  isExtra: boolean;
}

export interface ParsedRecipe {
  title: string;
  servings: number | null;
  ingredients: ParsedIngredient[];
  steps: string;
}

const FRACTIONS: Record<string, string> = {
  '½': '1/2',
  '⅓': '1/3',
  '⅔': '2/3',
  '¼': '1/4',
  '¾': '3/4',
  '⅛': '1/8',
  '⅕': '1/5',
};

/** Listenzeichen und was die Texterkennung daraus macht. */
const BULLET =
  /^\s*(?:[•·▪▢□◦○●*+»«>~|\-–—_©®¢=.:,;'"“”()[\]{}]+\s*|[eoOQ°]{1,2}\s+(?=[\d½⅓⅔¼¾⅛%]|[YV][24a]))+/;
/** Kleine Brüche vor einem Löffel liest die Texterkennung oft als Prozentzeichen oder Buchstaben. */
const SPOON = String.raw`(?=\s*(?:TL|EL|KL|tsp|tbsp|cups?|Tassen?)\b)`;
const MISREAD_FRACTIONS: readonly (readonly [RegExp, string])[] = [
  [new RegExp(`^(\\d )?(?:%|[YV]2)${SPOON}`), '$11/2 '],
  [new RegExp(`^(\\d )?[YV][4a]${SPOON}`), '$11/4 '],
];

const clean = (line: string) =>
  MISREAD_FRACTIONS.reduce(
    (text, [pattern, fraction]) => text.replace(pattern, fraction),
    tidy(line),
  );

const tidy = (line: string) =>
  line
    .replace(/[⁄∕]/g, '/')
    .replace(/(\d)\s*([½⅓⅔¼¾⅛⅕])/g, '$1 $2')
    .replace(/[½⅓⅔¼¾⅛⅕]/g, (sign) => FRACTIONS[sign])
    .replace(BULLET, '')
    .replace(/\s+/g, ' ')
    .trim();

type Unit =
  | { kind: 'mass'; grams: number }
  | { kind: 'volume'; ml: number }
  | { kind: 'count'; size: 'piece' | 'can' | 'pack' | 'bunch' | 'slice' }
  | { kind: 'fixed'; grams: number };

const UNITS: readonly (readonly [pattern: string, unit: Unit])[] = [
  ['kg|kilo|kilogramm', { kind: 'mass', grams: 1000 }],
  ['mg', { kind: 'mass', grams: 0.001 }],
  ['g|gr|gramm|grams?', { kind: 'mass', grams: 1 }],
  ['fl\\.? ?oz', { kind: 'volume', ml: 30 }],
  ['oz|ounces?', { kind: 'mass', grams: 28.35 }],
  ['lbs?|pounds?', { kind: 'mass', grams: 453.6 }],
  ['pfund', { kind: 'mass', grams: 500 }],
  ['ml|milliliter', { kind: 'volume', ml: 1 }],
  ['cl', { kind: 'volume', ml: 10 }],
  ['dl|deziliter', { kind: 'volume', ml: 100 }],
  ['l|liter|litres?', { kind: 'volume', ml: 1000 }],
  ['el|essl(?:öffel|\\.)?|tbsps?|tbs|tablespoons?', { kind: 'volume', ml: 15 }],
  ['tl|teel(?:öffel|\\.)?|kl|kaffeel(?:öffel|\\.)?|tsps?|teaspoons?', { kind: 'volume', ml: 5 }],
  ['tassen?|cups?|c', { kind: 'volume', ml: 240 }],
  ['gläser|glas', { kind: 'volume', ml: 200 }],
  ['becher', { kind: 'volume', ml: 200 }],
  ['schuss|splash', { kind: 'volume', ml: 15 }],
  ['spritzer|dash(?:es)?', { kind: 'volume', ml: 2 }],
  ['msp|messerspitzen?|prisen?|pinch(?:es)?', { kind: 'fixed', grams: 0.5 }],
  ['handvoll|hand voll|handfuls?', { kind: 'fixed', grams: 30 }],
  ['sticks?', { kind: 'fixed', grams: 113 }],
  ['zweige?|zweiglein|sprigs?|blätter|blatt|leaf|leaves', { kind: 'fixed', grams: 2 }],
  ['dosen?|büchsen?|cans?|tins?', { kind: 'count', size: 'can' }],
  [
    'päckchen|pckg?|pkg|pack(?:ung(?:en)?|s|ages?|ets?)?|beutel|tüten?|kugeln?',
    { kind: 'count', size: 'pack' },
  ],
  ['bund|bünde|bunch(?:es)?', { kind: 'count', size: 'bunch' }],
  ['scheiben?|tranchen?|slices?', { kind: 'count', size: 'slice' }],
  [
    'stücke?|stk|zehen?|cloves?|stangen?|stängel|stalks?|köpfe|kopf|heads?|knollen?|würfel|cubes?|pieces?|filets?|fillets?|x',
    { kind: 'count', size: 'piece' },
  ],
];

const NUMBER = String.raw`\d+ \d\/\d|\d\/\d|\d+(?:[.,]\d+)?`;
const UNIT = UNITS.map(([pattern]) => pattern).join('|');
const RANGE = String.raw`(${NUMBER})(?:\s*(?:-|–|bis|to)\s*(${NUMBER}))?`;
const APPROX = String.raw`(?:ca\.?|circa|etwa|about|approx\.?|ungefähr|optional:?)\s*`;
const AMOUNT_FIRST = new RegExp(
  `^(?:${APPROX})?${RANGE}\\s*(?:(?:gehäufte?r?|gestrichene?r?|grosse?s?r?|große?s?r?|kleine?s?r?|heaping|large|small|medium|mittelgrosse?|mittelgroße?)\\s+)?(?:(${UNIT})(?=[\\s.,/)(]|$)\\.?)?\\s*(.*)$`,
  'i',
);
const AMOUNT_LAST = new RegExp(`^(.*?\\p{L}.*?)[\\s:,–-]+${RANGE}\\s*(${UNIT})\\.?$`, 'iu');
const WORD_AMOUNT = new RegExp(
  `^(einen?|eine?r?|a|an|one|half an?|eine halbe|ein halbe[rs]?|halbe[rs]?|zwei|two|drei|three)\\s+(?:(${UNIT})\\.?\\s+)?(.*)$`,
  'i',
);
const UNIT_ONLY = new RegExp(`^(${UNIT})\\.?\\s+(.*)$`, 'i');
/** "(400 g)" oder "/ 7 oz" nach der Menge. */
const IN_PARENS = new RegExp(
  String.raw`\(\s*(?:${APPROX}|à\s*|je\s*)?(${NUMBER})\s*-?\s*(g|gr|gramm|grams?|kg|ml|dl|l|oz)\b[^)]*\)`,
  'i',
);
const ALTERNATIVE = new RegExp(String.raw`^\s*\/\s*(?:${NUMBER})\s*(?:${UNIT})\b\.?`, 'i');

const unitFor = (text: string | undefined) =>
  text === undefined
    ? undefined
    : UNITS.find(([pattern]) => new RegExp(`^(?:${pattern})$`, 'i').test(text))?.[1];

function toNumber(text: string): number {
  const [whole, fraction] = text.includes(' ')
    ? text.split(' ')
    : text.includes('/')
      ? ['0', text]
      : [text];
  const [top, bottom] = fraction?.split('/').map(Number) ?? [0, 1];
  return Number(whole.replace(',', '.')) + top / bottom;
}

const WORD_NUMBERS: readonly (readonly [RegExp, number])[] = [
  [/hal[fb]/i, 0.5],
  [/zwei|two/i, 2],
  [/drei|three/i, 3],
];

interface Amount {
  count?: number;
  unit?: Unit;
  name: string;
}

function readAmount(line: string): Amount {
  const first = AMOUNT_FIRST.exec(line);
  if (first) {
    const [, from, to, unit, rest] = first;
    const count = to ? (toNumber(from) + toNumber(to)) / 2 : toNumber(from);
    return { count, unit: unitFor(unit), name: rest.replace(ALTERNATIVE, '') };
  }
  const last = AMOUNT_LAST.exec(line);
  if (last) {
    const [, name, from, to, unit] = last;
    const count = to ? (toNumber(from) + toNumber(to)) / 2 : toNumber(from);
    return { count, unit: unitFor(unit), name };
  }
  const word = WORD_AMOUNT.exec(line);
  if (word) {
    const [, number, unit, name] = word;
    const count = WORD_NUMBERS.find(([pattern]) => pattern.test(number))?.[1] ?? 1;
    return { count, unit: unitFor(unit), name };
  }
  const only = UNIT_ONLY.exec(line);
  return only ? { count: 1, unit: unitFor(only[1]), name: only[2] } : { name: line };
}

interface Alias {
  pattern: RegExp;
  length: number;
  word: IngredientWord;
}

const ALIASES: readonly Alias[] = INGREDIENT_WORDS.flatMap((word) =>
  word.names.map((name) => ({
    word,
    length: name.length,
    pattern: new RegExp(`\\b${name}(?:s|es|n|en|e)?\\b`),
  })),
).sort((a, b) => b.length - a.length);

/** Zusammengesetzte Wörter: "Urdinkelmehl" endet auf "mehl". Kürzere Endungen träfen Falsches. */
const COMPOUND = ['mehl', 'kase', 'essig', 'salat', 'tomate', 'nudeln', 'bouillon', 'schokolade'];
const COMPOUND_ALIASES = ALIASES.filter(({ word }) =>
  word.names.some((n) => COMPOUND.includes(n)),
).flatMap(({ word }) =>
  word.names.filter((name) => COMPOUND.includes(name)).map((name) => ({ word, name })),
);

/** Was hinter dem Komma steht, ist meist die Verarbeitung: "Zwiebel, fein gehackt". */
function findWord(name: string): IngredientWord | undefined {
  const text = normalizeText(name);
  const [head] = name.split(/[,(]/);
  const inHead = ALIASES.find(({ pattern }) => pattern.test(normalizeText(head)));
  if (inHead) return inHead.word;
  const direct = ALIASES.find(({ pattern }) => pattern.test(text));
  if (direct) return direct.word;
  return COMPOUND_ALIASES.find(({ name: end }) =>
    text.split(' ').some((part) => part.length > end.length && new RegExp(`${end}n?$`).test(part)),
  )?.word;
}

const JUICE: readonly (readonly [fruit: string, juice: string])[] = [
  ['zitrone', 'zitronensaft'],
  ['limette', 'limettensaft'],
  ['orange', 'orangensaft'],
];
const byName = (name: string) => INGREDIENT_WORDS.find(({ names }) => names.includes(name));

/** "Saft einer Zitrone" ist nicht die ganze Zitrone, und die Schale allein wiegt nichts. */
function refineFruit(word: IngredientWord, text: string): IngredientWord {
  const pair = JUICE.find(([fruit]) => word.names.includes(fruit));
  if (!pair) return word;
  if (/saft|juice|gepresst|squeezed/i.test(text)) return byName(pair[1]) ?? word;
  if (/schale|abrieb|zest/i.test(text)) return { names: ['schale'] };
  return word;
}

const IS_COOKED = /\bdosen?\b|büchse|\bcans?\b|canned|\btins?\b|gekocht|cooked|abgetropft|drained/i;
/** Beim Kochen und in der Dose wiegen Hülsenfrüchte und Getreide mehr. */
const GRAMS_WITHOUT_AMOUNT = 5;
const DEFAULT_SIZE = { piece: 100, can: 400, pack: 200, bunch: 30, slice: 25 };

function gramsOf({ count, unit }: Amount, word: IngredientWord, line: string): number {
  if (count === undefined) return GRAMS_WITHOUT_AMOUNT;
  const inParens = IN_PARENS.exec(line);
  if (inParens && unit?.kind !== 'mass') {
    const inner = unitFor(inParens[2]);
    const amount = toNumber(inParens[1]);
    const each =
      inner?.kind === 'mass'
        ? amount * inner.grams
        : inner?.kind === 'volume'
          ? amount * inner.ml * (word.density ?? 1)
          : 0;
    // "2 Dosen (400 g)" meint jede Dose, "2 Tassen (240 g)" beide zusammen.
    const isEach = unit?.kind === 'count' && ['can', 'pack'].includes(unit.size);
    if (each > 0) return isEach ? each * count : each;
  }
  if (!unit) return count * (word.piece ?? DEFAULT_SIZE.piece);
  switch (unit.kind) {
    case 'mass':
      return count * unit.grams;
    case 'volume':
      return count * unit.ml * (word.density ?? 1);
    case 'fixed':
      return count * unit.grams;
    case 'count':
      return count * (word[unit.size] ?? word.piece ?? DEFAULT_SIZE[unit.size]);
  }
}

/** Liest eine Zutatenzeile. `null`, wenn weder Menge noch bekannte Zutat drinsteht. */
export function parseIngredient(raw: string): ParsedIngredient | null {
  const line = clean(raw);
  if (!/\p{L}{2}/u.test(line)) return null;
  const amount = readAmount(line);
  const found = findWord(amount.name) ?? findWord(line);
  if (!found) {
    if (amount.count === undefined) return null;
    const grams =
      amount.unit?.kind === 'mass'
        ? Math.max(1, Math.round(amount.count * amount.unit.grams))
        : undefined;
    return { text: line, isExtra: false, ...(grams && { grams }) };
  }
  const word = refineFruit(found, line);
  if (word.foodId === undefined) return { text: line, isExtra: true };
  const foodId = word.cooked && IS_COOKED.test(line) ? word.cooked : word.foodId;
  return {
    text: line,
    foodId,
    grams: Math.max(1, Math.round(gramsOf(amount, word, line))),
    isExtra: false,
  };
}

const INGREDIENTS_HEADING =
  /^\W*(?:die |the )?(?:zutaten|ingredients|zutatenliste|einkaufsliste|du brauchst|das brauchst du|you(?:'|’)?ll need|what you need)\b/i;
const STEPS_HEADING =
  /^\W*(?:zubereitung|anleitung|so geht(?:'|’)?s|und so geht|schritte|arbeitsschritte|instructions?|directions?|method|preparation|steps|how to make)\b/i;
const NUTRITION =
  /\bkcal\b|kalorien|calories|\bcarbs?\b|kohlenhydrate|nährwert|nutrition|\bprotein\s*:?\s*\d|\d+\s*g\s+(?:protein|fett|fat|eiweiss|eiweiß)\s*$/i;
/** Leiste des Handys, Knöpfe von Pinterest, Zeiten und Adressen. */
const NOISE =
  /^\W*\d{1,2}:\d{2}\b|pinterest|^\W*(?:merken|save|saved|gemerkt|besuchen|visit|teilen|share|folgen|follow|following|mehr anzeigen|more to explore|mehr entdecken|weitere ideen|kommentare?|comments?|anzeige|ad|like|gefällt mir|speichern|drucken|print|pin|jump to recipe|zum rezept)\W*$|www\.|https?:|\.(?:com|ch|de|net|org)\b|@\w|\b(?:lte|5g|4g)\b|cookie/i;
const TIME = /\b\d+\s*(?:min(?:uten|utes|s)?|std|stunden?|hours?|hrs?)\b/i;
const SERVINGS: readonly RegExp[] = [
  /(?:für|for|serves|ergibt|makes|yields?|servings?|portionen|personen|portions?)\s*:?\s*(?:ca\.?\s*)?(\d{1,2})\b/i,
  /\b(\d{1,2})\s*(?:-\s*\d{1,2}\s*)?(?:portion(?:en|s)?|personen|servings?|people|stück\s*$)/i,
];

function readServings(lines: readonly string[]): number | null {
  for (const pattern of SERVINGS) {
    for (const line of lines) {
      const count = Number(pattern.exec(line)?.[1]);
      if (count >= 1 && count <= 24) return count;
    }
  }
  return null;
}

const looksLikeTitle = ({ text }: TextLine) =>
  (text.match(/\p{L}/gu)?.length ?? 0) >= 4 &&
  !NOISE.test(text) &&
  !NUTRITION.test(text) &&
  !TIME.test(text) &&
  !SERVINGS.some((pattern) => pattern.test(text)) &&
  !/^\W*\d/.test(text);

const MAX_TITLE_LINES = 3;
/** Die grösste Schrift über den Zutaten, samt direkt anschliessenden Zeilen gleicher Grösse. */
function readTitle(lines: readonly TextLine[]): string {
  const candidates = lines.map((line, index) => ({ ...line, index })).filter(looksLikeTitle);
  if (candidates.length === 0) return '';
  const tallest = candidates.reduce((best, line) =>
    (line.height ?? 0) > (best.height ?? 0) * 1.15 ? line : best,
  );
  const parts = [tallest];
  /** Ohne Buchstaben wie "p" oder "g" ist eine Zeile gleicher Schrift deutlich niedriger. */
  const isSameSize = ({ height = 0 }: TextLine) => height > (tallest.height ?? 0) * 0.72;
  if (tallest.height) {
    const at = candidates.indexOf(tallest);
    for (const line of candidates.slice(0, at).reverse()) {
      if (line.index !== parts[0].index - 1 || !isSameSize(line)) break;
      parts.unshift(line);
    }
    for (const line of candidates.slice(at + 1)) {
      if (line.index !== parts[parts.length - 1].index + 1 || !isSameSize(line)) break;
      parts.push(line);
    }
  }
  const title = parts
    .slice(0, MAX_TITLE_LINES)
    .map(({ text }) => clean(text))
    .join(' ')
    .replace(/\s*[|•].*$/, '');
  // Reine Grossbuchstaben wirken in der App laut.
  return title === title.toUpperCase()
    ? title.toLowerCase().replace(/(^|[\s-])\p{L}/gu, (letter) => letter.toUpperCase())
    : title;
}

const ONLY_AMOUNT = new RegExp(`^${RANGE}\\s*(?:${UNIT})?\\.?$`, 'i');
const CONTINUES = /^[(a-zäöü]/;

/** Menge und Zutat stehen in Tabellen oft getrennt, lange Zutaten laufen auf die nächste Zeile. */
function joinLines(lines: readonly string[]): string[] {
  const joined: string[] = [];
  for (const line of lines) {
    const previous = joined.at(-1);
    const isContinuation =
      previous !== undefined &&
      (ONLY_AMOUNT.test(clean(previous)) ||
        (CONTINUES.test(clean(line)) &&
          !parseIngredient(line)?.foodId &&
          /[,(]|\p{Ll}$/u.test(previous)));
    if (isContinuation) joined[joined.length - 1] = `${previous} ${line}`;
    else joined.push(line);
  }
  return joined;
}

/** "Salz und Pfeffer" oder "Salz, Pfeffer, Olivenöl" ohne Mengen sind mehrere Zutaten. */
function splitList(line: string): string[] {
  if (/\d/.test(line)) return [line];
  const parts = line.split(/,|\bund\b|\band\b|&/).map((part) => part.trim());
  return parts.length > 1 && parts.every((part) => parseIngredient(part)) ? parts : [line];
}

/** Auf dem Bild endet die Zeile am Rand, nicht der Satz. */
const joinSentences = (lines: readonly string[]) =>
  lines.reduce((text, line) => {
    if (text === '') return line;
    const isNew = /[.!?:]$/.test(text) || /^\W*\d{1,2}\s*[.):]/.test(line);
    return `${text}${isNew ? '\n' : ' '}${line}`;
  }, '');

const MAX_WORDS = 14;

/** Macht aus dem Text eines Rezepts Titel, Portionen, Zutaten und Zubereitung. */
export function parseRecipe(input: readonly TextLine[]): ParsedRecipe {
  const lines = input
    .map((line) => ({ ...line, text: line.text.trim() }))
    .filter(({ text }) => text !== '' && !NOISE.test(text));
  const texts = lines.map(({ text }) => text);
  const start = texts.findIndex((text) => INGREDIENTS_HEADING.test(text));
  const stepsAt = texts.findIndex((text, index) => index > start && STEPS_HEADING.test(text));
  const until = stepsAt === -1 ? texts.length : stepsAt;

  const section = texts
    .slice(start + 1, until)
    .filter((text) => !NUTRITION.test(text) && !SERVINGS.some((pattern) => pattern.test(text)));
  const candidates = joinLines(section)
    .flatMap(splitList)
    .filter((line) => line.split(' ').length <= MAX_WORDS);
  const ingredients = candidates.flatMap((line) => {
    const parsed = parseIngredient(line);
    if (!parsed) return [];
    // Ohne Überschrift zählt nur, was eine Menge nennt, sonst würde der Titel zur Zutat.
    if (start === -1 && !/^\W*[\d½⅓⅔¼¾⅛]|\d\s*(?:g|ml|dl|el|tl)\b/i.test(line)) return [];
    if (TIME.test(line) && !parsed.foodId) return [];
    return [parsed];
  });

  const firstAmount = texts.findIndex((text) => /^\W*[\d½⅓⅔¼¾⅛]/.test(text));
  const titleUntil = start > 0 ? start : firstAmount > 0 ? firstAmount : until;
  return {
    title: readTitle(lines.slice(0, titleUntil)),
    servings: readServings(texts),
    ingredients,
    steps: stepsAt === -1 ? '' : joinSentences(texts.slice(stepsAt + 1)),
  };
}

export const linesOf = (text: string): TextLine[] =>
  text.split(/\r?\n/).map((line) => ({ text: line }));
