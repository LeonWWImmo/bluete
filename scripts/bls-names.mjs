/** Macht aus den Fachnamen des Bundeslebensmittelschlüssels Namen, wie man sie hier sagt. */

/** Zustände stehen in der Quelle ohne Komma hinter dem Namen: "Erdbeere roh". */
const STATE =
  /(?<=\p{L}|\)) (?=(?:roh|gekocht|gedünstet|getrocknet|geräuchert|pochiert|gegrillt|geschmort|gebacken|gebraten|frittiert|tiefgefroren|paniert|mariniert|gesalzen|gesüsst|ungesüsst|gezuckert|geröstet|gedämpft|gargezogen|Konserve)(?:$|[ ,]))/gu;

const PHRASES = [
  [/ß/g, 'ss'],
  [STATE, ', '],
  [/(?:gebraten,? )?ohne Fett \(Pfanne\)/g, 'in der Pfanne gebraten'],
  [/(?:gebraten,? )?ohne Fett \(Ofen\)/g, 'im Ofen gebraten'],
  [/gebraten,? (?=in der Pfanne|im Ofen)/g, ''],
  [/, in der Pfanne gebraten, in der Pfanne gebraten/g, ', in der Pfanne gebraten'],
  [/geschmort ohne Fett/g, 'geschmort'],
  [/mind\. (\d+(?:,\d+)?) % bis max\. (\d+(?:,\d+)?) % Fett/g, '$2 % Fett'],
  [/(?:mind|max)\. (\d+(?:,\d+)?) % Fett/g, '$1 % Fett'],
  [/ % Fett i\. Tr\./g, ' % Fett in der Trockenmasse'],
  [/ \(Getränk\)/g, ''],
  [/ \(Fertigprodukt\)/g, ''],
  [/\bGrundsauce hell\/weiss\b|heller\/weisser Grundsauce/g, 'weisser Sauce'],
  [/\bGrundsauce dunkel\/braun\b|dunkler\/brauner Grundsauce/g, 'brauner Sauce'],
  [/von (weisser|brauner) Sauce/g, ''],
  [/Bouillon\/Brühe\/Suppe/g, 'Bouillon'],
  [/, zubereitet aus Pulver und Milch 3,5 % Fett/g, ' (aus Pulver, mit Milch)'],
  [/ (Vollei|Eigelb|Eiklar)(?=,|$)/g, ', $1'],
];

/** Deutsch in Deutschland → Deutsch in der Schweiz. Das Original bleibt als Suchwort erhalten. */
const WORDS = [
  [/Hähnchenbrustfilet/g, 'Pouletbrust'],
  [/Hähnchen/g, 'Poulet'],
  [/Suppenhuhn/g, 'Suppenpoulet'],
  [/\bPutenei/g, 'Trutenei'],
  [/\bPuten?(?=[ ,(a-zäöü]|$)/g, 'Truthahn'],
  [/Gemüsepaprika/g, 'Peperoni'],
  [/Paprikaschoten?/g, 'Peperoni'],
  [/Speiseeis/g, 'Glace'],
  [
    /([a-zäöü])eis(?=[ ,)]|$)/g,
    (match, before, at, text) =>
      /(?:R|Pr|Kr|Gr|w)$/.test(text.slice(0, at + 1)) || /[Rr]$/.test(before)
        ? match
        : `${before}glace`,
  ],
  [/Schlagsahne/g, 'Schlagrahm'],
  [/([a-zäöü])sahne/g, '$1rahm'],
  [/Sahne/g, 'Rahm'],
  [/saurer? Rahm\b/g, 'Sauerrahm'],
  [/Saure-Rahm/g, 'Sauerrahm'],
  [/Karotten?\/Möhren?/g, 'Karotte'],
  [/Möhren?/g, 'Karotten'],
  [/Porree\/Lauch/g, 'Lauch'],
  [/Porree/g, 'Lauch'],
  [/Zucchini/g, 'Zucchetti'],
  [/Feldsalat/g, 'Nüsslisalat'],
  [/Walnüsse/g, 'Baumnüsse'],
  [/Walnuss/g, 'Baumnuss'],
  [/Rotkohl/g, 'Rotkabis'],
  [/Weisskohl/g, 'Weisskabis'],
  [/Grünkohl/g, 'Federkohl'],
  [/Rote Bete\/Rote Rübe|Rote[nr]? Bete/g, 'Randen'],
  [/Marmelade/g, 'Konfitüre'],
  [/Brötchen(?=[ ,(]|$)/g, 'Brötli'],
  [/([a-zäöü])brötchen/g, '$1brötli'],
  [/Kekse\/Plätzchen|Plätzchen|Kekse/g, 'Guetzli'],
  [/([a-zäöü])(?:plätzchen|kekse)/g, '$1guetzli'],
  [/Pfannkuchen\/Eierkuchen|Pfannkuchen|Eierkuchen/g, 'Omelette (Pfannkuchen)'],
  [/([a-zäöü])pfannkuchen/g, '$1omelette'],
  [/Kartoffelpüree|Kartoffelbrei/g, 'Kartoffelstock'],
  [/Hörnchen/g, 'Gipfeli'],
  [/Frikadellen?/g, 'Hacktätschli'],
  [/\bSchaf(?= (?!milch|käse))/g, 'Lamm'],
  [/Thunfisch/g, 'Thon'],
  [/Müsli/g, 'Müesli'],
  [/müsli/g, 'müesli'],
  [/Quarkspeise/g, 'Quarkcreme'],
];

const tidy = (text) =>
  text
    .replace(/([\p{L}-]+)\/\1(?!\p{L})/gu, '$1')
    .replace(/\s+/g, ' ')
    .replace(/ ,/g, ',')
    .replace(/,(?:\s*,)+/g, ',')
    .trim()
    .replace(/,$/, '');

export function toLocalName(source) {
  let name = source;
  for (const [pattern, replacement] of PHRASES) name = name.replace(pattern, replacement);
  const standard = tidy(name);
  for (const [pattern, replacement] of WORDS) name = name.replace(pattern, replacement);
  name = tidy(name);
  // Nur die ersetzten Wörter kommen in die Suche, sonst würde die Datei unnötig gross.
  const words = new Set(name.toLowerCase().split(/[^\p{L}]+/u));
  const replaced = standard.split(/[^\p{L}]+/u).filter((word) => !words.has(word.toLowerCase()));
  return { name, synonyms: [...new Set(replaced)].join(' ') };
}
