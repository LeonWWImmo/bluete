import { normalizeText } from './foods';

/** Was jemand nicht verträgt oder nicht isst. */
export const AVOIDABLE = [
  ['laktose', 'Laktose'],
  ['gluten', 'Gluten'],
  ['nuesse', 'Nüsse'],
  ['erdnuss', 'Erdnüsse'],
  ['ei', 'Ei'],
  ['fisch', 'Fisch'],
  ['meeresfruechte', 'Meeresfrüchte'],
  ['soja', 'Soja'],
  ['sellerie', 'Sellerie'],
  ['schwein', 'Schwein'],
  ['alkohol', 'Alkohol'],
] as const;
export type AvoidId = (typeof AVOIDABLE)[number][0];

export interface Avoided {
  avoid?: AvoidId[];
  /** Selbst eingetippte Wörter, zum Beispiel "Rosenkohl". */
  dislikes?: string[];
}

interface Rule {
  match: RegExp;
  /** Trotz Treffer unbedenklich. */
  except?: RegExp;
}

/**
 * Verglichen wird mit dem Namen ohne Umlaute. Im Zweifel gilt etwas als betroffen, bei Allergien ist
 * das die sichere Seite.
 */
const RULES: Record<AvoidId, Rule> = {
  laktose: {
    match:
      /milch|joghurt|quark|rahm|glace|pudding|creme|frischkase|mozzarella|ricotta|mascarpone|huttenkase|feta|kefir|lassi|molke|bechamel|gratin|lasagne|pizza|birchermuesli|muesli zubereitet|haferbrei|porridge|cappuccino|latte macchiato|milchkaffee|kakaogetrank|schokolade|kuchen|omelett|kartoffelstock|milkshake|tiramisu|cheesecake/,
    except:
      /laktosefrei|soja|hafergetrank|mandelgetrank|mandelmilch|hafermilch|reismilch|reisgetrank|kokosmilch|kokosgetrank|joghurtalternative|vegan|milchsaure|dunkle schokolade/,
  },
  gluten: {
    match:
      /weizen|dinkel|roggen|gerste|\bemmer|einkorn|grunkern|bulgur|couscous|seitan|brot|brotli|weggli|gipfeli|toast|zopf|teigwaren|pasta|spaghetti|penne|nudel|lasagne|ravioli|gnocchi|pizza|kuchen|torte|\bcake|guetzli|biskuit|waffel|cracker|zwieback|knacke|paniert|cordon bleu|burger|sandwich|wrap|tortilla|hafer|muesli|cornflakes|\bbier|malz|griess|blatterteig|wahe|quiche|knopfli|spatzli|ramen|fischstabchen|chicken nuggets|donut|muffin|berliner|falafel/,
    except: /glutenfrei|glasnudel|reisnudel/,
  },
  nuesse: {
    match:
      /nuss|mandel|cashew|pistazi|pekan|macadamia|marzipan|nougat|pesto|studentenfutter|nussgipfel|baklava/,
    except: /muskatnuss|erdnuss(?!.*(mandel|baumnuss|haselnuss))|kokosnuss/,
  },
  erdnuss: { match: /erdnuss|satay|studentenfutter/ },
  ei: {
    match:
      /\bei\b|\beier|huhnerei|ruhrei|spiegelei|omelett|frittata|mayonnaise|biskuit|kuchen|torte|meringue|tiramisu|carbonara|pfannkuchen|spatzli|knopfli|muffin|waffel|zopf|hollandaise|quiche/,
    except: /eifrei|vegan|ohne ei\b/,
  },
  fisch: {
    match:
      /fisch|lachs|thon|dorsch|kabeljau|forelle|sardine|sardelle|hering|makrele|egli|felchen|zander|flunder|scholle|\baal\b|sushi|poke bowl|kaviar|worcester/,
    except: /tintenfisch|vegan/,
  },
  meeresfruechte: {
    match:
      /crevette|garnele|shrimp|krabbe|krebs|hummer|languste|muschel|auster|tintenfisch|calamar|kalmar|octopus|meeresfrucht|paella|surimi/,
  },
  soja: { match: /soja|tofu|tempeh|edamame|miso|tamari|teriyaki|sushi|ramen/ },
  sellerie: { match: /sellerie|bouillon|gemusebruhe/ },
  schwein: {
    match:
      /schwein|speck|schinken|salami|wurst|wienerli|cervelat|mortadella|leberkase|fleischkase|lardo|pancetta|chorizo|cordon bleu|carbonara|gelatine|landjager|salsiz/,
    except: /truthahn|geflugel|poulet|vegan|vegetarisch|rindswurst/,
  },
  alkohol: {
    match:
      /\bbier|\bwein\b|rotwein|weisswein|schaumwein|champagner|prosecco|likor|schnaps|whisky|vodka|wodka|\brum\b|\bgin\b|cocktail|aperol|gluhwein|apfelwein|spirituose|fondue/,
    except: /alkoholfrei|weinessig|weinbeere|weintraube/,
  },
};

const isAffected = ({ match, except }: Rule, name: string) =>
  match.test(name) && !except?.test(name);

/** Grund, warum etwas nicht passt, zum Anzeigen. `null`, wenn nichts dagegen spricht. */
export function reasonToAvoid(name: string, { avoid = [], dislikes = [] }: Avoided): string | null {
  const text = normalizeText(name);
  const id = avoid.find((entry) => isAffected(RULES[entry], text));
  if (id) return AVOIDABLE.find(([entry]) => entry === id)?.[1] ?? null;
  return dislikes.find((word) => text.includes(normalizeText(word))) ?? null;
}

/** Prüft auch den Titel, "Lasagne" verrät mehr als ihre einzelnen Zutaten. */
export const isSuitable = (names: readonly string[], avoided: Avoided) =>
  names.every((name) => reasonToAvoid(name, avoided) === null);
