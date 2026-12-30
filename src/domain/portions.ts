import { categoryOf, normalizeText } from './foods';
import type { FoodId } from './meals';

export interface HandPortion {
  label: string;
  grams: number;
}

/**
 * Mengen ohne Waage. Grundlage sind die Portionen der Schweizer Lebensmittelpyramide (SGE):
 * 120 g Gemüse oder Früchte, 100 bis 120 g Fleisch oder Fisch, 30 g Käse, 15 bis 30 g Nüsse,
 * 180 bis 300 g Beilage gekocht. Hände sind verschieden gross, darum gerundet.
 */
const RULES: readonly (readonly [match: RegExp, portions: readonly HandPortion[]])[] = [
  [
    /^(?:Alkohol)/,
    [
      { label: 'Glas', grams: 200 },
      { label: 'Becher', grams: 300 },
      { label: 'Flasche', grams: 500 },
    ],
  ],
  [
    /^Gerichte\/Eintöpfe/,
    [
      { label: 'Tasse', grams: 200 },
      { label: 'Suppenteller', grams: 350 },
    ],
  ],
  [
    /^Gerichte\/Salate/,
    [
      { label: 'Kleiner Teller', grams: 120 },
      { label: 'Ganzer Teller', grams: 250 },
    ],
  ],
  [
    /^Gerichte/,
    [
      { label: 'Faust', grams: 150 },
      { label: 'Halber Teller', grams: 220 },
      { label: 'Ganzer Teller', grams: 400 },
    ],
  ],
  [
    /^(?:Fleisch- und Wurst)/,
    [
      { label: 'Scheibe', grams: 20 },
      { label: 'Handfläche', grams: 100 },
    ],
  ],
  [
    /^(?:Fleisch|Fisch|Pflanzliche.*(?:Fleisch|Proteinlieferanten))/,
    [
      { label: 'Halbe Handfläche', grams: 60 },
      { label: 'Handfläche', grams: 120 },
      { label: 'Ganze Hand', grams: 180 },
    ],
  ],
  [
    /Hülsenfrüchte\/Hülsen|Kartoffeln\/(?:Kartoffeln|Mais|Reis|Teigwaren|Sonstige)|^Getreideprodukte(?!.*\/(?:Mehle|Teige))/,
    [
      { label: 'Halbe Faust', grams: 80 },
      { label: 'Faust', grams: 160 },
      { label: 'Halber Teller', grams: 240 },
    ],
  ],
  [
    /^Gemüse\/Kräuter/,
    [
      { label: 'Prise', grams: 1 },
      { label: 'Esslöffel', grams: 4 },
    ],
  ],
  [
    /^Gemüse/,
    [
      { label: 'Handvoll', grams: 60 },
      { label: 'Faust', grams: 120 },
      { label: 'Halber Teller', grams: 200 },
    ],
  ],
  [
    /^Früchte\/.*getrocknet/,
    [
      { label: 'Kleine Handvoll', grams: 30 },
      { label: 'Handvoll', grams: 50 },
    ],
  ],
  [
    /^Früchte\/Fruchts/,
    [
      { label: 'Glas', grams: 200 },
      { label: 'Becher', grams: 300 },
    ],
  ],
  [
    /^Früchte/,
    [
      { label: 'Handvoll', grams: 80 },
      { label: 'Faust', grams: 130 },
      { label: 'Zwei Fäuste', grams: 260 },
    ],
  ],
  [
    /^Nüsse|^Salzige/,
    [
      { label: 'Kleine Handvoll', grams: 20 },
      { label: 'Handvoll', grams: 35 },
    ],
  ],
  [
    /käse/i,
    [
      { label: 'Daumen', grams: 15 },
      { label: 'Zwei Daumen', grams: 30 },
      { label: 'Halbe Handfläche', grams: 60 },
    ],
  ],
  [
    /^Milch.*(?:Joghurt|Quark)/,
    [
      { label: 'Esslöffel', grams: 20 },
      { label: 'Faust', grams: 180 },
    ],
  ],
  [
    /^Milch|Pflanzliche Getränke/,
    [
      { label: 'Schluck', grams: 30 },
      { label: 'Glas', grams: 200 },
    ],
  ],
  [
    /^Fette/,
    [
      { label: 'Daumenspitze', grams: 5 },
      { label: 'Esslöffel', grams: 10 },
    ],
  ],
  [
    /Brote und|\/Brote|Knäcke/,
    [
      { label: 'Scheibe', grams: 45 },
      { label: 'Handfläche, dick', grams: 80 },
    ],
  ],
  [
    /^Brote/,
    [
      { label: 'Handvoll', grams: 30 },
      { label: 'Faust', grams: 60 },
    ],
  ],
  [
    /^Eier/,
    [
      { label: 'Ein Ei', grams: 55 },
      { label: 'Zwei Eier', grams: 110 },
    ],
  ],
  [
    /^Süssigkeiten\/Kuchen/,
    [
      { label: 'Schmales Stück', grams: 60 },
      { label: 'Stück', grams: 100 },
    ],
  ],
  [
    /^Süssigkeiten\/(?:Konf|Zucker)|^Verschiedenes/,
    [
      { label: 'Teelöffel', grams: 6 },
      { label: 'Esslöffel', grams: 18 },
    ],
  ],
  [
    /^Süssigkeiten/,
    [
      { label: 'Daumen', grams: 15 },
      { label: 'Handvoll', grams: 40 },
    ],
  ],
];

export function handPortions({
  foodId,
  name,
}: {
  foodId: FoodId;
  name: string;
}): readonly HandPortion[] {
  // Öl misst niemand mit dem Glas, und Pulver nicht mit der Faust.
  // Nur der Anfang zählt, "Poulet, gebraten (ohne Fett und Salz)" ist kein Gewürz.
  if (/pulver|gewurz|\bsalz\b|kochsalz|pfeffer$/.test(normalizeText(name.split(/[,(]/)[0]))) {
    return [
      { label: 'Prise', grams: 1 },
      { label: 'Teelöffel', grams: 3 },
    ];
  }
  const category = categoryOf(foodId);
  return RULES.find(([match]) => match.test(category))?.[1] ?? [];
}
