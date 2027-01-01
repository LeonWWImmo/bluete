import { normalizeText } from './foods';
import type { ShoppingItem } from './shopping';

/** Abteilungen in der Reihenfolge, in der man meistens durch den Laden geht. */
export const AISLES = [
  ['frisch', 'Früchte und Gemüse', '🥬'],
  ['brot', 'Brot und Backen', '🍞'],
  ['kuehl', 'Milch, Käse, Eier', '🧀'],
  ['fleisch', 'Fleisch und Fisch', '🥩'],
  ['vorrat', 'Vorrat', '🥫'],
  ['snack', 'Nüsse und Süsses', '🥜'],
  ['trinken', 'Getränke', '🥤'],
  ['rest', 'Sonstiges', '🛒'],
] as const;
export type AisleId = (typeof AISLES)[number][0];

type Rule = readonly [match: RegExp, sign: string, aisle: AisleId];

/**
 * Bild und Abteilung nach dem Namen, verglichen ohne Umlaute. Der erste Treffer gilt, darum steht
 * Zusammengesetztes ("Kokosmilch", "Tomatenpüree") vor dem einfachen Wort.
 */
const RULES: readonly Rule[] = [
  [/papier|serviette|taschentuch/, '🧻', 'rest'],
  [/seife|shampoo|duschgel|zahn|waschmittel|abwasch|putz|schwamm/, '🧼', 'rest'],
  [/batterie|kerze|\bblumen\b/, '🛒', 'rest'],
  [/katzen|hunde|futter(?!mittel)/, '🐾', 'rest'],
  // Getränke
  [/kaffee|espresso/, '☕', 'trinken'],
  [/\btee\b|tee$|eistee/, '🍵', 'trinken'],
  [/mineral|wasser(?!melone)|sprudel/, '💧', 'trinken'],
  [/saft|sirup(?!.*ahorn)(?<!ahornsirup)|nektar|smoothie/, '🧃', 'trinken'],
  [/cola|limo|rivella|energy|getrank|schorle|redbull|red bull/, '🥤', 'trinken'],
  [/\bbier/, '🍺', 'trinken'],
  [/\bwein\b|rotwein|weisswein|prosecco/, '🍷', 'trinken'],
  // Zusammengesetztes, das sonst beim falschen Wort landet
  [/knoblauch/, '🧄', 'frisch'],
  [/salzlake/, '🧀', 'kuehl'],
  [/spinat|mangold/, '🥬', 'frisch'],
  // Vorrat
  [/tomatenpuree|pelati|konserve|dose|tomatensauce/, '🥫', 'vorrat'],
  [/kokosmilch|kokosnussmilch|kokosraspel|kokosnuss/, '🥥', 'vorrat'],
  [/linse|bohne|kichererbse|hulsenfrucht/, '🫘', 'vorrat'],
  [/reis\b|quinoa|hirse|couscous|bulgur|griess/, '🍚', 'vorrat'],
  [/teigwaren|pasta|spaghetti|nudel|lasagne|penne/, '🍝', 'vorrat'],
  [/muesli|musli|flocken|cornflakes|haferkleie/, '🥣', 'vorrat'],
  [/olivenol|rapsol|\bol\b|ol$|essig/, '🫒', 'vorrat'],
  [/ahornsirup|honig/, '🍯', 'vorrat'],
  [/konfiture|marmelade/, '🍓', 'vorrat'],
  [/salz|pfeffer|zimt|gewurz|krauter|curry|paprikapulver|oregano|natron|muskat/, '🧂', 'vorrat'],
  [/tofu|tempeh|seitan|falafel/, '🌱', 'kuehl'],
  // Brot und Backen
  [/teig/, '🥟', 'kuehl'],
  [/mehl|hefe|backpulver|vanille|starke|zucker(?!schote|mais)/, '🌾', 'brot'],
  [/gipfel|croissant/, '🥐', 'brot'],
  [/brezel/, '🥨', 'brot'],
  [/brot|zopf|weggli|toast|bagel|knacke|semmel/, '🍞', 'brot'],
  // Nüsse und Süsses, vor den Früchten wegen Kürbiskernen und Erdnüssen
  [/erdnuss/, '🥜', 'snack'],
  [/kern|leinsamen|sesam|chia|mohn/, '🌻', 'snack'],
  [/muskatnuss/, '🧂', 'vorrat'],
  [/nuss|mandel|cashew|pistazie/, '🌰', 'snack'],
  [/schokolade|kakao/, '🍫', 'snack'],
  [/guetzli|keks|biskuit|riegel/, '🍪', 'snack'],
  [/chips|cracker|popcorn/, '🍿', 'snack'],
  [/glace|eiscreme/, '🍦', 'kuehl'],
  // Kühlregal
  [/huhnerei|\bei\b|\beier/, '🥚', 'kuehl'],
  [/butter(?!milch|nuss)|margarine/, '🧈', 'kuehl'],
  [/kase|mozzarella|parmesan|feta|emmentaler|gruyere|raclette|fondue/, '🧀', 'kuehl'],
  [/milch|joghurt|quark|rahm|kefir|skyr|drink/, '🥛', 'kuehl'],
  // Fleisch und Fisch
  [/lachs|fisch|thon|forelle|sardine|hering|makrele|dorsch/, '🐟', 'fleisch'],
  [/crevette|garnele|muschel/, '🦐', 'fleisch'],
  [/poulet|huhn|truthahn|trute/, '🍗', 'fleisch'],
  [/speck|schinken|salami|wurst|cervelat/, '🥓', 'fleisch'],
  [/fleisch|rind|kalb|schwein|lamm|steak|gehackt|leber|plotzli/, '🥩', 'fleisch'],
  // Früchte und Gemüse
  [/susskartoffel/, '🍠', 'frisch'],
  [/kartoffel/, '🥔', 'frisch'],
  [/apfel/, '🍎', 'frisch'],
  [/birne/, '🍐', 'frisch'],
  [/banane/, '🍌', 'frisch'],
  [/erdbeere/, '🍓', 'frisch'],
  [/beere/, '🫐', 'frisch'],
  [/kirsche/, '🍒', 'frisch'],
  [/orange|mandarine|clementine|grapefruit/, '🍊', 'frisch'],
  [/zitrone|limette/, '🍋', 'frisch'],
  [/aprikose|pfirsich|nektarine/, '🍑', 'frisch'],
  [/zwetschge|pflaume|traube|feige|rosine|weinbeere/, '🍇', 'frisch'],
  [/melone/, '🍉', 'frisch'],
  [/mango|papaya/, '🥭', 'frisch'],
  [/ananas/, '🍍', 'frisch'],
  [/kiwi/, '🥝', 'frisch'],
  [/avocado/, '🥑', 'frisch'],
  [/dattel/, '🌴', 'frisch'],
  [/broccoli|brokkoli|blumenkohl|romanesco/, '🥦', 'frisch'],
  [/karotte|ruebli|rubli|mohre/, '🥕', 'frisch'],
  [/tomate/, '🍅', 'frisch'],
  [/gurke|zucchetti|zucchini/, '🥒', 'frisch'],
  [/peperoni|paprika/, '🫑', 'frisch'],
  [/zwiebel|schalotte|lauch/, '🧅', 'frisch'],
  [/mais/, '🌽', 'frisch'],
  [/pilz|champignon/, '🍄', 'frisch'],
  [/aubergine/, '🍆', 'frisch'],
  [/erbse|zuckerschote/, '🫛', 'frisch'],
  [/kurbis/, '🎃', 'frisch'],
  [/basilikum|petersilie|schnittlauch|rosmarin|kresse|minze|koriander/, '🌿', 'frisch'],
  [/salat|kohl|rande|sellerie|fenchel|spargel|rhabarber|gemuse/, '🥬', 'frisch'],
  [/frucht|obst/, '🍎', 'frisch'],
];

export function placeOf(label: string): { sign: string; aisle: AisleId } {
  const name = normalizeText(label);
  const rule = RULES.find(([match]) => match.test(name));
  return rule ? { sign: rule[1], aisle: rule[2] } : { sign: '🛒', aisle: 'rest' };
}

type Listed = Pick<ShoppingItem, 'label' | 'addedAt'>;

export interface AisleGroup<T extends Listed = ShoppingItem> {
  id: AisleId;
  label: string;
  items: T[];
}

/** Die Liste nach Abteilungen, leere fallen weg. */
export function groupByAisle<T extends Listed>(items: readonly T[]): AisleGroup<T>[] {
  const sorted = [...items].sort((a, b) => a.addedAt - b.addedAt);
  return AISLES.map(([id, label]) => ({
    id,
    label,
    items: sorted.filter((item) => placeOf(item.label).aisle === id),
  })).filter((group) => group.items.length > 0);
}
