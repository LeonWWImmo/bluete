import { FOODS, normalizeText, type Food } from './foods';

/** Übliche Wörter, die in den Datenbanken anders heissen. Gesucht wird nach beiden. */
const ALIASES: Record<string, string> = {
  aufschnitt: 'wurst',
  brathahnchen: 'poulet',
  brokkoli: 'broccoli',
  chicken: 'poulet',
  cola: 'colagetrank',
  chips: 'kartoffelchips',
  coke: 'colagetrank',
  croissant: 'gipfeli',
  ei: 'huhnerei',
  eier: 'huhnerei',
  eis: 'glace',
  eiweisspulver: 'protein',
  erdapfel: 'kartoffel',
  fruhstucksei: 'huhnerei',
  gschwellti: 'pellkartoffel',
  gummibarchen: 'fruchtgummi',
  hahnchen: 'poulet',
  hahnchenbrust: 'poulet brust',
  hotdog: 'hot dog',
  huhn: 'poulet',
  kartoffelbrei: 'kartoffelstock',
  kartoffelpuree: 'kartoffelstock',
  keks: 'guetzli',
  kekse: 'guetzli',
  marmelade: 'konfiture',
  mohre: 'karotte',
  mohren: 'karotte',
  musli: 'muesli',
  nudeln: 'teigwaren',
  nutella: 'nuss nougat creme',
  paprika: 'peperoni',
  pasta: 'teigwaren',
  pfannkuchen: 'omelette',
  pommes: 'frites',
  pute: 'truthahn',
  rande: 'randen',
  rindfleisch: 'rind',
  rubli: 'karotte',
  ruebli: 'karotte',
  sahne: 'rahm',
  schweinefleisch: 'schwein',
  spaghetti: 'teigwaren',
  spiegelei: 'huhnerei gebraten',
  thunfisch: 'thon',
  trauben: 'weintraube',
  walnuss: 'baumnuss',
  weggli: 'milchbrotli',
  zucchini: 'zucchetti',
};

interface Entry {
  food: Food;
  name: string;
  all: string;
  words: string[];
  /** Wortstämme, damit Einzahl und Mehrzahl zusammenfinden. */
  stems: string[];
  /** Wörter der Kategorie, ganz und als Stamm: Emmentaler ist Käse, auch wenn es nicht im Namen steht. */
  kinds: string[];
  /** Erstes Wort des Namens, bei "Speck-Sauce" das ganze zusammengesetzte Wort. */
  head: string;
}
export type FoodSearch = (query: string, limit?: number) => Food[];

const NO_MATCH = -Infinity;
const ALIAS_COST = 5;
const STEM_COST = 3;
/** Kürzer trifft Falsches, "Wein" steckt auch in "Schwein". */
const MIN_SUFFIX = 5;

/** Schneidet Endungen der Mehrzahl ab: Erdbeeren und Erdbeere werden zu "erdbeer". */
const stemOf = (word: string) => (word.length < 5 ? word : word.replace(/(?:en|n|e|(?<!s)s)$/, ''));

/** Bei gleichwertigen Treffern stehen Schweizer Einträge und Gerichte mit Portion vorne. */
const SWISS_BONUS = 12;
const isPreferred = ({ id, portion }: Food) => typeof id === 'number' || portion !== undefined;

function scoreTerm({ name, all, words, stems, head }: Entry, term: string): number {
  const stem = stemOf(term);
  const isExact = words.includes(term);
  if (!isExact && stems.includes(stem)) {
    return (name.startsWith(stem) ? 40 : 0) + (stemOf(head) === stem ? 25 : 0) + 30 - STEM_COST;
  }
  if (!all.includes(term)) return NO_MATCH;
  if (isExact) return (`${name} `.startsWith(`${term} `) ? 40 : 0) + (head === term ? 25 : 0) + 30;
  // Das letzte Wortglied sagt, was es ist: Bei "Speck" kommt Frühstücksspeck vor Specksauce.
  if (term.length >= MIN_SUFFIX && words.some((word) => word.endsWith(term))) {
    return head.endsWith(term) ? 45 : 25;
  }
  if (words.some((word) => word.startsWith(term))) return name.startsWith(term) ? 40 : 15;
  return 0;
}

/** Ein Suchwort zählt mit seiner besten Lesart. */
function scoreWord(entry: Entry, term: string): number {
  const direct = scoreTerm(entry, term);
  const alias = ALIASES[term];
  if (!alias) return direct;
  const parts = alias.split(' ').map((part) => scoreTerm(entry, part));
  const translated = parts.reduce((sum, score) => sum + score, 0) / parts.length - ALIAS_COST;
  return Math.max(direct, translated);
}

/** Was man so auf den Teller bekommt, kommt vor Vorräten, Rohware und Sonderformen. */
const RARE =
  /konserve|tiefgefroren|getrocknet|trocken\b|ungeb|glutenfrei|eifrei|sussungsmittel|entrahmt|fettreduziert|pulver|\bteig\b|kuchenteig|gezuckert,|suppeneinlage/;
const RAW_CATEGORY = /^F(?:leisch und|isch)/;
/** Hier ist roh der Normalfall. */
const FRESH_CATEGORY = /^(?:Früchte|Gemüse)/;

/** Der schlichte Eintrag kommt vor den Geschmacksrichtungen. */
const PLAIN = /\bnature\b|durchschnitt/;
const PLAIN_BONUS = 4;
/** Etwas weniger als ein Treffer am Wortende, denn Birchermüesli passt besser als Porridge. */
const KIND_SCORE = 35;

function scoreEntry(entry: Entry, terms: readonly string[]): number {
  const isKind =
    terms.length === 1 &&
    isPreferred(entry.food) &&
    entry.kinds.some((kind) => kind.endsWith(terms[0]) || kind.endsWith(stemOf(terms[0])));
  const byName = terms.reduce((sum, term) => sum + scoreWord(entry, term), 0);
  if (byName === NO_MATCH && !isKind) return NO_MATCH;
  const plain = byName !== NO_MATCH && PLAIN.test(entry.name) ? PLAIN_BONUS : 0;
  const score = Math.max(byName, isKind ? KIND_SCORE : NO_MATCH) + plain;
  const swiss = isPreferred(entry.food) ? SWISS_BONUS : 0;
  const isRaw = RAW_CATEGORY.test(entry.food.category) && entry.words.includes('roh');
  const isRare = RARE.test(entry.name) && !terms.some((term) => RARE.test(term));
  const rare = (isRaw && !terms.includes('roh')) || isRare ? 10 : 0;
  const fresh = FRESH_CATEGORY.test(entry.food.category) && entry.words.includes('roh') ? 10 : 0;
  return score + swiss + fresh - rare - entry.name.length / 6;
}

/** Höchstens so viele Buchstaben dürfen anders sein. */
const allowedTypos = (term: string) => (term.length < 5 ? 0 : term.length < 8 ? 1 : 2);

/** Abstand nach Levenshtein, wobei ein längeres Wort nur bis zur Länge des Suchworts zählt. */
function typosTo(term: string, word: string): number {
  let previous = Array.from({ length: word.length + 1 }, (_, index) => index);
  for (let i = 1; i <= term.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= word.length; j += 1) {
      current[j] = Math.min(
        previous[j] + 1,
        current[j - 1] + 1,
        previous[j - 1] + (term[i - 1] === word[j - 1] ? 0 : 1),
      );
    }
    previous = current;
  }
  return Math.min(...previous);
}

function closestWord(term: string, vocabulary: ReadonlySet<string>): string {
  const limit = allowedTypos(term);
  if (limit === 0) return term;
  let best = { word: term, typos: limit + 1, length: 0 };
  for (const word of vocabulary) {
    if (word.length < term.length - limit || word[0] !== term[0]) continue;
    const typos = typosTo(term, word);
    if (typos < best.typos || (typos === best.typos && word.length < best.length)) {
      best = { word, typos, length: word.length };
    }
  }
  return best.word;
}

const MAX_VARIANTS = 2;

/**
 * "Müesli, gesüsst, mit Sojadrink …" gibt es im BLS in einem Dutzend Fassungen. Die ersten zwei
 * bleiben an ihrem Platz, die übrigen rücken ans Ende, damit Verschiedenes zu sehen ist.
 */
function spreadVariants(foods: readonly Food[]): Food[] {
  const counts = new Map<string, number>();
  const front: Food[] = [];
  const back: Food[] = [];
  for (const food of foods) {
    const [base] = food.name.split(',');
    const count = isPreferred(food) ? 0 : (counts.get(base) ?? 0) + 1;
    if (count > 0) counts.set(base, count);
    (count > MAX_VARIANTS ? back : front).push(food);
  }
  return [...front, ...back];
}

/** Baut den Suchindex einmal auf und liefert die Suche dazu. */
export function createFoodSearch(foods: readonly Food[]): FoodSearch {
  const entries = foods.map((food): Entry => {
    const all = normalizeText(`${food.name} ${food.synonyms}`);
    // "Speck-Sauce" ist ein Wort, sonst stünde sie bei "Speck" ganz oben.
    const joined = `${food.name} ${food.synonyms}`.replace(/(\p{L})-(?=\p{L})/gu, '$1');
    const words = normalizeText(joined).split(' ');
    const head = normalizeText(food.name.split(/[ ,(/]/)[0]).replaceAll(' ', '');
    const kinds = normalizeText(food.category.split('/').at(-1) ?? '')
      .split(' ')
      .flatMap((word) => [word, stemOf(word)]);
    return {
      food,
      name: normalizeText(food.name),
      all,
      words,
      stems: words.map(stemOf),
      kinds,
      head,
    };
  });
  const vocabulary = new Set([...entries.flatMap(({ words }) => words), ...Object.keys(ALIASES)]);

  const find = (terms: readonly string[], limit: number) => {
    const ranked = entries
      .map((entry) => ({ food: entry.food, score: scoreEntry(entry, terms) }))
      .filter(({ score }) => score !== NO_MATCH)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map(({ food }) => food);
    return spreadVariants(ranked);
  };

  return (query, limit = 40) => {
    const terms = normalizeText(query).split(' ').filter(Boolean);
    if (terms.length === 0) return [];
    const found = find(terms, limit);
    if (found.length > 0) return found;
    const corrected = terms.map((term) => closestWord(term, vocabulary));
    return corrected.some((term, index) => term !== terms[index]) ? find(corrected, limit) : [];
  };
}

export interface FoodSection {
  label: string;
  match: RegExp;
}

/** Bereiche zum Stöbern. Verglichen wird mit dem Anfang der Kategorie. */
export const SECTIONS: readonly FoodSection[] = [
  { label: 'Gerichte', match: /^Gerichte(?!\/(?:Salate|Eintöpfe|Sandwiches|Fast))/ },
  { label: 'Suppen und Eintöpfe', match: /^Gerichte\/Eintöpfe/ },
  { label: 'Salate', match: /^Gerichte\/Salate/ },
  { label: 'Sandwich und Fast Food', match: /^Gerichte\/(?:Sandwiches|Fast)/ },
  { label: 'Früchte', match: /^Früchte/ },
  { label: 'Gemüse und Pilze', match: /^Gemüse/ },
  { label: 'Brot und Müesli', match: /^Brote/ },
  { label: 'Beilagen', match: /^Getreideprodukte/ },
  { label: 'Fleisch und Wurst', match: /^Fleisch/ },
  { label: 'Fisch', match: /^Fisch/ },
  { label: 'Milch, Joghurt, Käse', match: /^Milch|Alternativen zu Milch/ },
  { label: 'Eier, Tofu, Hülsenfrüchte', match: /^Eier|^Pflanzliche(?!.*Alternativen zu Milch)/ },
  { label: 'Nüsse und Snacks', match: /^Nüsse|^Salzige/ },
  { label: 'Süsses und Kuchen', match: /^Süssigkeiten/ },
  { label: 'Getränke', match: /^Alkohol/ },
  { label: 'Saucen, Öle, Gewürze', match: /^Fette|^Verschiedenes|^Speziallebensmittel/ },
];

/** Einträge eines Bereichs: bekannte zuerst, dann nach Alphabet. */
export function foodsInSection({ match }: FoodSection, foods: readonly Food[]): Food[] {
  return foods
    .filter(({ category }) => match.test(category))
    .sort(
      (a, b) =>
        Number(isPreferred(b)) - Number(isPreferred(a)) || a.name.localeCompare(b.name, 'de-CH'),
    );
}

/** Sofort bereit, bis die ganze Liste geladen ist. */
let swissSearch: FoodSearch | undefined;

/** Das Verzeichnis entsteht erst bei der ersten Suche, es würde sonst jeden Start bremsen. */
export const searchSwissFoods: FoodSearch = (query, limit) => {
  swissSearch ??= createFoodSearch(FOODS);
  return swissSearch(query, limit);
};
