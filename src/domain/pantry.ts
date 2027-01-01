import { placeOf, type AisleId } from './aisles';
import { daysBetween, shiftDay } from './days';
import { normalizeText } from './foods';

/** Etwas, das zu Hause im Schrank oder Kühlschrank liegt. */
export interface PantryItem {
  id: string;
  label: string;
  /** Haltbar bis, YYYY-MM-DD. Zuerst ein Richtwert, von Hand änderbar. */
  until: string;
  addedAt: number;
}

/**
 * Wie viele Tage sich etwas üblicherweise hält, Gekühltes im Kühlschrank. Vorsichtige Richtwerte,
 * das Datum auf der Packung geht vor. Verglichen wird ohne Umlaute, der erste Treffer gilt.
 */
const KEEPS: readonly (readonly [match: RegExp, days: number])[] = [
  [/tiefgekuhlt|tiefkuhl|gefroren|glace/, 180],
  [/dose|konserve|pelati|puree|getrocknet|pulver|kokosmilch/, 365],
  [/rauchlachs|gerauchert|aufschnitt|schinken/, 5],
  [/salami|speck|landjager/, 21],
  [/gehackt|hackfleisch|fisch|lachs|forelle|crevette|garnele|dorsch/, 1],
  [/poulet|huhn(?!erei)|truthahn|truten/, 2],
  [/fleisch|\brind|kalb|schwein|lamm|steak|plotzli|wurst|cervelat|leber/, 3],
  [/beere|kirsche|spinat|nusslisalat|rucola|kresse|basilikum|petersilie|minze/, 3],
  [/banane|avocado|pilz|champignon|salat|spargel|aprikose|pfirsich|feige|mango/, 5],
  [/broccoli|blumenkohl|zucchetti|gurke|tomate|peperoni|aubergine|traube|krauter/, 7],
  [/kartoffel|zwiebel|knoblauch|kurbis(?!kern)|ingwer/, 30],
  [/karotte|rande|sellerie|kohl|kabis|lauch|apfel|birne|zitrone|orange|mandarine/, 21],
  [/gipfel|weggli|semmel|burli/, 2],
  [/knacke|zwieback/, 120],
  [/brot|zopf|toast/, 5],
  [/eier|huhnerei|\bei\b/, 21],
  [/hafergetrank|sojagetrank|mandelgetrank|drink/, 60],
  [/hartkase|parmesan|sbrinz|greyerzer|emmentaler/, 30],
  [/frischkase|mozzarella|huttenkase|ricotta|ziger/, 10],
  [/butter(?!nuss)|margarine|feta|salzlake/, 30],
  [/joghurt|quark|skyr|rahm|kefir/, 14],
  [/kase/, 21],
  [/milch(?!schokolade|reis)/, 7],
  [/tofu|tempeh|seitan/, 21],
  [/teig(?!waren)/, 14],
];
const KEEPS_BY_AISLE: Record<AisleId, number> = {
  frisch: 7,
  brot: 180,
  kuehl: 10,
  fleisch: 2,
  vorrat: 365,
  snack: 180,
  trinken: 180,
  rest: 365,
};

export function keepsDays(label: string): number {
  const name = normalizeText(label);
  return KEEPS.find(([match]) => match.test(name))?.[1] ?? KEEPS_BY_AISLE[placeOf(label).aisle];
}

export const usualUntil = (label: string, today: string) => shiftDay(today, keepsDays(label));

/** Ab so vielen Tagen vor dem Datum sollte etwas auf den Teller. */
const SOON_DAYS = 3;
export const isSoon = ({ until }: PantryItem, today: string) => until <= shiftDay(today, SOON_DAYS);

/** So weit im Voraus hilft eine Zahl, danach genügt: hält lange. */
const COUNTED_DAYS = 60;

/** "noch 3 Tage", leer bei allem, was lange hält. */
export function describeUntil(until: string, today: string): string {
  const days = daysBetween(today, until);
  if (days < 0) return 'Datum vorbei';
  if (days === 0) return 'nur noch heute';
  if (days === 1) return 'bis morgen';
  return days <= COUNTED_DAYS ? `noch ${days} Tage` : '';
}

/** Was im Haushalt liegt, aber nicht gegessen wird, gehört nicht in den Vorrat. */
const HOUSEHOLD = ['🧻', '🧼', '🐾'];
export const belongsInPantry = (label: string) => !HOUSEHOLD.includes(placeOf(label).sign);

/** Häufige andere Namen, damit "Rüebli" auch Karotten findet. */
const SAME: readonly (readonly [RegExp, string])[] = [
  [/ruebli|rubli|mohre/, 'karotte'],
  [/^ei$|^eier$|huhnerei/, 'huhnerei'],
  [/paprika$/, 'peperoni'],
  [/spaghetti|penne|pasta|nudel|fusilli|hornli/, 'teigware'],
  [/pute|truten/, 'truthahn'],
  [/^poulet/, 'poulet'],
  [/^rind|hackfleisch/, 'rind'],
  [/^lachs/, 'lachs'],
  [/hahnchen|huhnchen/, 'poulet'],
  [/brokkoli/, 'broccoli'],
  [/zucchini/, 'zucchetti'],
  [/sahne/, 'rahm'],
  [/walnuss/, 'baumnuss'],
];
/** Sagt nicht, um was für ein Lebensmittel es geht. */
const FILLER =
  /^(?:bio|frisch\w*|rot\w*|grun\w*|gelb\w*|weiss\w*|nature?|ganz\w*|gross\w*|klein\w*|ohne|mit|und|oder|von|aus|typ|vollfett|mager|halbfett|roh|gekocht|geschalt|\d+)$/;

/** "Milch" meint auch Vollmilch, aber nicht Kokosmilch. */
const GENERAL: Record<string, RegExp> = {
  milch: /^(?:voll|mager|frisch|halbfett|drink|uht|berg)milch$/,
  mehl: /^(?:weizen|weiss|halbweiss|ruch|dinkel|vollkorn|weizenvollkorn)mehl$/,
  brot: /^(?!knacke).+brot$/,
  reis: /^(?!milch).+reis$/,
  kase: /^(?!frisch|hutten|weich).+kase?$/,
  lins: /^.+lins$/,
  tomat: /^(?:cherry|rispen|ramati|dattel)tomat$/,
  zwiebel: /^(?!fruhling).+zwiebel$/,
};
const isSameWord = (a: string, b: string) =>
  a === b || Boolean(GENERAL[a]?.test(b)) || Boolean(GENERAL[b]?.test(a));

const stem = (word: string) => (word.length < 5 ? word : word.replace(/(?:en|n|e|s)$/, ''));

/** So heisst es in der Datenbank, im Laden aber anders. */
const shopWord = (name: string) =>
  name.replace(/^kase in salzlake/, 'feta').replace(/^ziger/, 'ricotta');

const wordsOf = (label: string) =>
  shopWord(normalizeText(label.replace(/\([^)]*\)/g, '')))
    .split(' ')
    .filter((word) => word && !FILLER.test(word))
    .map((word) => stem(SAME.find(([match]) => match.test(word))?.[1] ?? word));

/**
 * Ist das dasselbe Lebensmittel? Es zählt das Hauptwort am Anfang: "Haferflocken" passt zu
 * "Haferflocken, fein", aber "Apfel" nicht zu "Apfelsaft".
 */
export function isSameFood(a: string, b: string): boolean {
  const [x, y] = [wordsOf(a), wordsOf(b)];
  if (x.length === 0 || y.length === 0) return false;
  const [short, long] = x.length <= y.length ? [x, y] : [y, x];
  const inLong = (word: string) => long.some((other) => isSameWord(word, other));
  return isSameWord(short[0], long[0]) || short.every(inLong);
}

/** Salz und Wasser sind immer da. */
const ALWAYS_THERE = /^(?:Speisesalz|Kochsalz|Salz|Trinkwasser|Wasser)/;

export interface PantryMatch {
  have: string[];
  missing: string[];
  /** Davon sollte etwas bald weg. */
  saves: PantryItem[];
}

/** Welche Zutaten eines Rezepts zu Hause sind. */
export function matchPantry(
  ingredients: readonly string[],
  pantry: readonly PantryItem[],
  today: string,
): PantryMatch {
  const result: PantryMatch = { have: [], missing: [], saves: [] };
  for (const name of ingredients) {
    if (ALWAYS_THERE.test(name)) continue;
    const found = pantry.filter(({ label }) => isSameFood(label, name));
    if (found.length === 0) result.missing.push(name);
    else {
      result.have.push(name);
      result.saves.push(...found.filter((item) => isSoon(item, today)));
    }
  }
  return result;
}

/** Ab hier lohnt sich ein Vorschlag: mindestens zwei Zutaten und die Hälfte von allem. */
const MIN_HAVE = 2;
const MIN_SHARE = 0.5;
const SAVE_BONUS = 0.25;

/** Was sich mit dem Vorrat kochen lässt, das Beste zuerst. */
export function cookable<T>(
  dishes: readonly T[],
  ingredientsOf: (dish: T) => readonly string[],
  pantry: readonly PantryItem[],
  today: string,
): (PantryMatch & { dish: T })[] {
  return dishes
    .map((dish) => {
      const match = matchPantry(ingredientsOf(dish), pantry, today);
      const count = match.have.length + match.missing.length;
      const share = count === 0 ? 0 : match.have.length / count;
      return { dish, ...match, share, score: share + SAVE_BONUS * match.saves.length };
    })
    .filter(({ have, share }) => have.length >= MIN_HAVE && share >= MIN_SHARE)
    .sort((a, b) => b.score - a.score)
    .map(({ dish, have, missing, saves }) => ({ dish, have, missing, saves }));
}

/** "12 Sachen, 2 bald aufbrauchen" */
export function describePantry(pantry: readonly PantryItem[], today: string): string {
  const soon = pantry.filter((item) => isSoon(item, today)).length;
  const count = pantry.length === 1 ? '1 Sache' : `${pantry.length} Sachen`;
  return soon > 0 ? `${count}, ${soon} bald aufbrauchen` : count;
}
