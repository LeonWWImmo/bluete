import type { FoodOrigin } from './foodGroups';

export type Slot = 'fruehstueck' | 'zmittag' | 'znacht' | 'snack';

export interface Idea {
  id: string;
  title: string;
  slots: readonly Slot[];
  origin: FoodOrigin;
  items: readonly (readonly [foodId: number, grams: number])[];
}

const FRUEH: readonly Slot[] = ['fruehstueck'];
const FRUEH_SNACK: readonly Slot[] = ['fruehstueck', 'snack'];
const WARM: readonly Slot[] = ['zmittag', 'znacht'];
const SNACK: readonly Slot[] = ['snack'];

/** Alltagsküche mit wenig Aufwand. IDs aus src/data/foods.json, Mengen für eine Person. */
export const IDEAS: readonly Idea[] = [
  // Frühstück
  {
    id: 'porridge-beeren',
    title: 'Porridge mit Beeren und Leinsamen',
    slots: FRUEH,
    origin: 'vegetarisch',
    items: [
      [1512, 300],
      [1119, 100],
      [277, 15],
    ],
  },
  {
    id: 'hafer-soja',
    title: 'Haferflocken mit Sojajoghurt und Banane',
    slots: FRUEH,
    origin: 'vegan',
    items: [
      [198, 60],
      [13452, 180],
      [381, 100],
      [271, 20],
    ],
  },
  {
    id: 'bircher-kerne',
    title: 'Birchermüesli mit Kürbiskernen',
    slots: FRUEH,
    origin: 'vegetarisch',
    items: [
      [1198, 300],
      [276, 20],
    ],
  },
  {
    id: 'joghurt-kiwi',
    title: 'Joghurt mit Kiwi und Baumnüssen',
    slots: FRUEH_SNACK,
    origin: 'vegetarisch',
    items: [
      [52, 180],
      [395, 100],
      [271, 20],
    ],
  },
  {
    id: 'vollkorn-ei',
    title: 'Vollkornbrot mit Ei und Tomate',
    slots: FRUEH,
    origin: 'vegetarisch',
    items: [
      [821, 80],
      [1070, 110],
      [348, 80],
    ],
  },
  {
    id: 'vollkorn-huettenkaese',
    title: 'Vollkornbrot mit Hüttenkäse und Peperoni',
    slots: FRUEH_SNACK,
    origin: 'vegetarisch',
    items: [
      [821, 80],
      [505, 100],
      [360, 80],
    ],
  },
  {
    id: 'avocado-brot',
    title: 'Avocadobrot mit Sonnenblumenkernen',
    slots: FRUEH,
    origin: 'vegan',
    items: [
      [821, 80],
      [380, 80],
      [281, 15],
    ],
  },
  {
    id: 'lachs-brot',
    title: 'Ruchbrot mit Rauchlachs',
    slots: FRUEH,
    origin: 'fisch',
    items: [
      [14077, 80],
      [193, 60],
      [505, 50],
    ],
  },
  {
    id: 'ruehrei-spinat',
    title: 'Rührei mit Spinat',
    slots: ['fruehstueck', 'znacht'],
    origin: 'vegetarisch',
    items: [
      [1602, 180],
      [1025, 100],
      [14077, 60],
    ],
  },
  // Warmes und Salate
  {
    id: 'linsen-spinat',
    title: 'Linsen mit Spinat und Feta',
    slots: WARM,
    origin: 'vegetarisch',
    items: [
      [1060, 220],
      [1025, 150],
      [549, 40],
      [600, 10],
    ],
  },
  {
    id: 'linsen-dal',
    title: 'Rotes Linsen-Dal mit Vollreis',
    slots: WARM,
    origin: 'vegan',
    items: [
      [13386, 220],
      [1067, 180],
      [1025, 80],
      [600, 10],
    ],
  },
  {
    id: 'kichererbsen-bowl',
    title: 'Kichererbsen-Bowl mit Quinoa und Avocado',
    slots: WARM,
    origin: 'vegan',
    items: [
      [1059, 150],
      [13396, 150],
      [380, 70],
      [360, 80],
      [365, 40],
      [591, 10],
    ],
  },
  {
    id: 'chili-sin',
    title: 'Chili sin Carne mit Vollreis',
    slots: WARM,
    origin: 'vegan',
    items: [
      [13388, 200],
      [637, 150],
      [360, 80],
      [1067, 160],
      [600, 10],
    ],
  },
  {
    id: 'tofu-broccoli',
    title: 'Tofu mit Broccoli und Vollreis',
    slots: WARM,
    origin: 'vegan',
    items: [
      [14120, 150],
      [1005, 200],
      [1067, 180],
      [280, 8],
      [600, 10],
    ],
  },
  {
    id: 'lachs-kartoffeln',
    title: 'Lachs mit Kartoffeln und Broccoli',
    slots: WARM,
    origin: 'fisch',
    items: [
      [13354, 140],
      [14259, 250],
      [1005, 180],
      [600, 8],
    ],
  },
  {
    id: 'dorsch-gemuese',
    title: 'Dorsch mit Kartoffeln und Spinat',
    slots: WARM,
    origin: 'fisch',
    items: [
      [13350, 150],
      [14259, 250],
      [1025, 180],
      [600, 12],
    ],
  },
  {
    id: 'sardinen-salat',
    title: 'Sardinen mit Bohnensalat und Brot',
    slots: WARM,
    origin: 'fisch',
    items: [
      [413, 80],
      [13388, 150],
      [348, 100],
      [14077, 60],
      [591, 8],
    ],
  },
  {
    id: 'forelle-nuessli',
    title: 'Nüsslisalat mit Rauchforelle und Ei',
    slots: ['znacht', 'zmittag'],
    origin: 'fisch',
    items: [
      [372, 80],
      [13976, 80],
      [1070, 55],
      [14077, 80],
      [1202, 20],
    ],
  },
  {
    id: 'rind-gemuese',
    title: 'Rindsgeschnetzeltes mit Peperoni und Vollreis',
    slots: WARM,
    origin: 'fleisch',
    items: [
      [13297, 120],
      [1018, 180],
      [1067, 180],
      [600, 10],
    ],
  },
  {
    id: 'poulet-suesskartoffel',
    title: 'Poulet mit Süsskartoffel und Rosenkohl',
    slots: WARM,
    origin: 'fleisch',
    items: [
      [13276, 130],
      [14262, 220],
      [1021, 180],
      [600, 10],
    ],
  },
  {
    id: 'hoernli-ghackets',
    title: 'Hörnli mit Ghacktem und Salat',
    slots: WARM,
    origin: 'fleisch',
    items: [
      [1063, 200],
      [13297, 100],
      [667, 80],
      [1127, 80],
      [1202, 15],
    ],
  },
  {
    id: 'vollkornpasta-spinat',
    title: 'Vollkornpasta mit Spinat und Parmesan',
    slots: WARM,
    origin: 'vegetarisch',
    items: [
      [1064, 230],
      [1025, 180],
      [482, 20],
      [271, 15],
      [591, 8],
    ],
  },
  {
    id: 'vollkornpasta-linsen',
    title: 'Vollkornpasta mit Linsenbolognese',
    slots: WARM,
    origin: 'vegan',
    items: [
      [1064, 220],
      [1060, 120],
      [667, 130],
      [355, 50],
      [591, 8],
    ],
  },
  {
    id: 'gschwellti',
    title: 'Gschwellti mit Käse und Nüsslisalat',
    slots: ['znacht', 'zmittag'],
    origin: 'vegetarisch',
    items: [
      [14259, 300],
      [530, 50],
      [372, 60],
      [1202, 15],
    ],
  },
  {
    id: 'gschwellti-quark',
    title: 'Gschwellti mit Kräuterquark und Leinöl',
    slots: ['znacht'],
    origin: 'vegetarisch',
    items: [
      [14259, 300],
      [571, 200],
      [13405, 10],
      [360, 100],
    ],
  },
  {
    id: 'omelette-pilze',
    title: 'Omelette mit Pilzen und Salat',
    slots: ['znacht'],
    origin: 'vegetarisch',
    items: [
      [1500, 200],
      [1037, 150],
      [1127, 80],
      [14077, 60],
      [1202, 15],
    ],
  },
  {
    id: 'gemuesesuppe',
    title: 'Gemüsesuppe mit Kichererbsen und Brot',
    slots: ['znacht'],
    origin: 'vegan',
    items: [
      [14193, 300],
      [1059, 120],
      [821, 80],
      [600, 8],
    ],
  },
  {
    id: 'randen-salat',
    title: 'Randen-Linsen-Salat mit Baumnüssen',
    slots: WARM,
    origin: 'vegan',
    items: [
      [1019, 150],
      [1060, 180],
      [271, 25],
      [468, 40],
      [600, 12],
    ],
  },
  // Kleines zwischendurch
  { id: 'kiwi', title: 'Zwei Kiwis', slots: SNACK, origin: 'vegan', items: [[395, 150]] },
  {
    id: 'orange-mandeln',
    title: 'Orange und Mandeln',
    slots: SNACK,
    origin: 'vegan',
    items: [
      [405, 160],
      [273, 20],
    ],
  },
  {
    id: 'banane-nuss',
    title: 'Banane mit Baumnüssen',
    slots: SNACK,
    origin: 'vegan',
    items: [
      [381, 120],
      [271, 20],
    ],
  },
  {
    id: 'kuerbiskerne',
    title: 'Kürbiskerne und getrocknete Aprikosen',
    slots: SNACK,
    origin: 'vegan',
    items: [
      [276, 25],
      [469, 30],
    ],
  },
  {
    id: 'peperoni-hummus',
    title: 'Peperoni mit Hummus',
    slots: SNACK,
    origin: 'vegan',
    items: [
      [360, 150],
      [14055, 50],
    ],
  },
  {
    id: 'karotten-hummus',
    title: 'Karotten mit Hummus',
    slots: SNACK,
    origin: 'vegan',
    items: [
      [355, 150],
      [14055, 50],
    ],
  },
  { id: 'edamame', title: 'Edamame', slots: SNACK, origin: 'vegan', items: [[14160, 100]] },
  {
    id: 'ei-brot',
    title: 'Gekochtes Ei und Knäckebrot',
    slots: SNACK,
    origin: 'vegetarisch',
    items: [
      [1070, 55],
      [918, 20],
    ],
  },
  {
    id: 'quark-beeren',
    title: 'Magerquark mit Beeren',
    slots: SNACK,
    origin: 'vegetarisch',
    items: [
      [71, 180],
      [1119, 100],
    ],
  },
  {
    id: 'kaese-trauben',
    title: 'Hartkäse mit Trauben',
    slots: SNACK,
    origin: 'vegetarisch',
    items: [
      [530, 30],
      [478, 120],
    ],
  },
  {
    id: 'schoggi-nuss',
    title: 'Dunkle Schoggi mit Cashews',
    slots: SNACK,
    origin: 'vegan',
    items: [
      [196, 20],
      [275, 20],
    ],
  },
  {
    id: 'sojajoghurt-beeren',
    title: 'Sojajoghurt mit Beeren',
    slots: SNACK,
    origin: 'vegan',
    items: [
      [13452, 180],
      [1119, 100],
    ],
  },
  {
    id: 'beeren',
    title: 'Eine Schale Beeren',
    slots: SNACK,
    origin: 'vegan',
    items: [[1119, 150]],
  },
  {
    id: 'apfel-nuss',
    title: 'Apfel mit Haselnüssen',
    slots: SNACK,
    origin: 'vegan',
    items: [
      [378, 150],
      [270, 20],
    ],
  },
  {
    id: 'thon-knaecke',
    title: 'Knäckebrot mit Thon',
    slots: SNACK,
    origin: 'fisch',
    items: [
      [918, 25],
      [417, 60],
    ],
  },
];
