import type { FoodId } from './meals';

export interface IngredientWord {
  /** Fehlt bei Zutaten ohne nennenswerte Nährwerte, etwa Vanille oder Oregano. */
  foodId?: FoodId;
  /** Deutsche und englische Namen in Einzahl, so wie `normalizeText` sie schreibt. */
  names: readonly string[];
  /** Gewicht eines Stücks. */
  piece?: number;
  /** Gramm pro Milliliter, für Löffel und Tassen. */
  density?: number;
  can?: number;
  pack?: number;
  bunch?: number;
  slice?: number;
  /** Eintrag für "aus der Dose" oder "gekocht". */
  cooked?: FoodId;
}

type Sizes = Omit<IngredientWord, 'foodId' | 'names'>;
const word = (foodId: FoodId, names: string, sizes: Sizes = {}): IngredientWord => ({
  foodId,
  names: names.split('|'),
  ...sizes,
});
const extra = (names: string): IngredientWord => ({ names: names.split('|') });

const FLOUR = { density: 0.55 };
const OIL = { density: 0.92 };
const HERB = { density: 0.12, piece: 2, bunch: 25 };
const NUTS = { density: 0.55, piece: 2 };
const LEAVES = { density: 0.12, bunch: 150, pack: 150 };
const GRATED = { density: 0.42, slice: 25, pack: 150 };

/** Was in Rezepten vorkommt. Gewichte sind übliche Küchenmasse, essbarer Anteil, gerundet. */
export const INGREDIENT_WORDS: readonly IngredientWord[] = [
  // Mehl, Zucker, Backen
  word(205, 'mehl|weissmehl|weizenmehl|flour|all purpose flour|plain flour|bread flour', FLOUR),
  word(206, 'vollkornmehl|weizenvollkornmehl|whole wheat flour|wholemeal flour', FLOUR),
  word(1043, 'dinkelmehl|spelt flour', FLOUR),
  word(1042, 'dinkelvollkornmehl|vollkorndinkelmehl', FLOUR),
  word(420, 'buchweizenmehl|buckwheat flour', FLOUR),
  word(
    'bls:H210400',
    'gemahlene mandel|mandeln gemahlen|mandelmehl|almond flour|almond meal|ground almond',
    {
      density: 0.42,
    },
  ),
  word(426, 'maisstarke|starke|speisestarke|maizena|cornstarch|corn starch|cornflour', FLOUR),
  word('bls:R421100', 'backpulver|baking powder', { density: 0.9, pack: 16 }),
  word('bls:R458000', 'trockenhefe|dry yeast|instant yeast|active dry yeast|hefe trocken', {
    density: 0.65,
    pack: 7,
  }),
  word(763, 'hefe|frischhefe|yeast', { piece: 42 }),
  word(470, 'zucker|sugar|white sugar|caster sugar|granulated sugar', { density: 0.85, piece: 4 }),
  word(
    471,
    'brauner zucker|rohrzucker|rohzucker|rohrohrzucker|kokosblutenzucker|brown sugar|cane sugar|coconut sugar',
    {
      density: 0.85,
    },
  ),
  word('bls:S111100', 'puderzucker|staubzucker|powdered sugar|icing sugar', { density: 0.5 }),
  word('bls:S114000', 'vanillezucker|vanillinzucker|vanilla sugar', { density: 0.85, pack: 8 }),
  word(472, 'honig|honey', { density: 1.4 }),
  word(14093, 'ahornsirup|maple syrup', { density: 1.32 }),
  word(10536, 'agavendicksaft|agavensirup|agave|agave syrup', { density: 1.35 }),
  word(581, 'kakao|kakaopulver|backkakao|cocoa|cocoa powder|cacao|cacao powder', { density: 0.45 }),
  word(
    196,
    'dunkle schokolade|zartbitterschokolade|schokolade|schokotropfen|schokodrop|schokostuckchen|dark chocolate|chocolate|chocolate chip|chocolate chunk',
    { density: 0.65, piece: 10, pack: 100 },
  ),
  word(195, 'milchschokolade|milk chocolate', { density: 0.65, pack: 100 }),
  word('bls:R468000', 'gelatine|gelatin', { density: 0.7, piece: 2, slice: 2 }),
  word(696, 'konfiture|marmelade|jam', { density: 1.3 }),
  word(742, 'kokosraspel|kokosflocken|desiccated coconut|shredded coconut|coconut flake', {
    density: 0.35,
  }),
  // Fett
  word(49, 'butter|unsalted butter', { density: 0.95 }),
  word(208, 'margarine', { density: 0.95 }),
  word(591, 'olivenol|olive oil|extra virgin olive oil|natives olivenol', OIL),
  word(
    600,
    'rapsol|ol|pflanzenol|bratol|oil|vegetable oil|canola oil|neutral oil|cooking oil',
    OIL,
  ),
  word(598, 'sonnenblumenol|sunflower oil', OIL),
  word('bls:Q550000', 'kokosol|coconut oil', OIL),
  word(14107, 'sesamol|sesame oil', OIL),
  // Milch und Käse
  word(1194, 'milch|vollmilch|milk|whole milk', { density: 1.03 }),
  word(529, 'buttermilch|buttermilk', { density: 1.03 }),
  word(14114, 'hafermilch|haferdrink|hafergetrank|oat milk', { density: 1.03 }),
  word(14113, 'mandelmilch|mandeldrink|mandelgetrank|almond milk', { density: 1.02 }),
  word(72, 'sojamilch|sojadrink|sojagetrank|soy milk|soya milk', { density: 1.03 }),
  word(13458, 'kokosmilch|kokosnussmilch|coconut milk|coconut cream', { density: 1, can: 400 }),
  word(
    65,
    'rahm|vollrahm|sahne|schlagsahne|schlagrahm|cream|heavy cream|whipping cream|double cream',
    {
      density: 1,
      pack: 200,
    },
  ),
  word(67, 'halbrahm|kochsahne|kochrahm|saucenrahm|single cream|cooking cream|half and half', {
    density: 1,
    pack: 200,
  }),
  word(574, 'sauerrahm|saure sahne|schmand|creme fraiche|sour cream', { density: 1, pack: 200 }),
  word(52, 'joghurt|naturjoghurt|yogurt|yoghurt|plain yogurt', { density: 1.03, pack: 180 }),
  word(
    'bls:M141500',
    'griechischer joghurt|griechischen joghurt|joghurt griechischer art|greek yogurt|greek yoghurt',
    { density: 1.03, pack: 180 },
  ),
  word('bls:M710100', 'skyr', { density: 1.03, pack: 170 }),
  word(71, 'quark|magerquark|speisequark|low fat quark', { density: 1.03, pack: 250 }),
  word(567, 'frischkase|philadelphia|cream cheese', { density: 1, pack: 200 }),
  word(505, 'huttenkase|korniger frischkase|cottage cheese', { density: 0.95, pack: 200 }),
  word('bls:M741600', 'ricotta|ricotta cheese', { density: 1.03, pack: 250 }),
  word(485, 'mascarpone', { density: 1, pack: 250 }),
  word(82, 'mozzarella|mozzarella cheese|mozzarellakugel', { ...GRATED, piece: 125, pack: 150 }),
  word(
    482,
    'parmesan|parmesankase|parmigiano|parmigiano reggiano|grana padano|pecorino|parmesan cheese',
    GRATED,
  ),
  word('bls:M012200', 'feta|fetakase|feta cheese|schafskase|hirtenkase', {
    density: 0.6,
    piece: 200,
    pack: 200,
  }),
  word(
    1196,
    'reibkase|geriebener kase|geriebenen kase|streukase|kase|cheese|shredded cheese|grated cheese',
    GRATED,
  ),
  word('bls:M303700', 'cheddar|cheddar cheese', GRATED),
  word(530, 'gruyere|greyerzer|bergkase', GRATED),
  word('bls:M402600', 'gouda', GRATED),
  word('bls:M524500', 'halloumi|grillkase', { piece: 225, pack: 225, slice: 30 }),
  word(13926, 'ziegenkase|ziegenfrischkase|goat cheese', { density: 1, piece: 100, pack: 150 }),
  word(483, 'gorgonzola|blauschimmelkase|blue cheese', { density: 0.6 }),
  // Eier, Fleisch, Fisch
  word(290, 'ei|eier|huhnerei|egg|large egg', { piece: 55 }),
  word(410, 'eigelb|egg yolk', { piece: 18 }),
  word(411, 'eiweiss|eiklar|egg white', { piece: 33, density: 1.03 }),
  word(
    22,
    'poulet|pouletbrust|pouletbrustchen|hahnchen|hahnchenbrust|hahnchenbrustfilet|huhnerbrust|huhn|pouletgeschnetzeltes|chicken|chicken breast',
    { piece: 170 },
  ),
  word(26, 'pouletschenkel|hahnchenschenkel|hahnchenkeule|chicken thigh', { piece: 110 }),
  word(713, 'truthahn|pute|putenbrust|trutenbrust|turkey|turkey breast', { piece: 150 }),
  word(
    14237,
    'hackfleisch|rindshackfleisch|rinderhackfleisch|rinderhack|gehacktes|ground beef|minced beef|beef mince',
  ),
  word('bls:U050100', 'gemischtes hackfleisch|hackfleisch gemischt'),
  word(37, 'rindfleisch|rindsgeschnetzeltes|rind|beef|steak', { piece: 180 }),
  word(677, 'schweinefilet|schweinefleisch|schwein|pork|pork tenderloin', { piece: 150 }),
  word(704, 'speck|speckwurfel|bacon|pancetta', { slice: 12, piece: 12, pack: 125 }),
  word(691, 'schinken|kochschinken|ham', { slice: 20, pack: 150 }),
  word(693, 'rohschinken|prosciutto|parmaschinken', { slice: 12, pack: 100 }),
  word(194, 'lachs|lachsfilet|salmon|salmon fillet', { piece: 140 }),
  word(193, 'raucherlachs|smoked salmon', { slice: 25, pack: 150 }),
  word(417, 'thon|thunfisch|tuna', { can: 130 }),
  word(285, 'kabeljau|dorsch|weissfisch|fischfilet|cod|white fish', { piece: 150 }),
  word(766, 'crevette|garnele|shrimp|prawn', { piece: 12 }),
  // Pflanzliches Eiweiss
  word(13437, 'tofu|firm tofu|naturtofu', { piece: 200, pack: 200 }),
  word(14090, 'raucher tofu|rauchertofu|smoked tofu', { piece: 200, pack: 200 }),
  word(13438, 'seidentofu|silken tofu', { piece: 300, pack: 300 }),
  word(14251, 'tempeh', { pack: 200 }),
  word(14118, 'seitan', { pack: 200 }),
  word(439, 'kichererbse|chickpea|garbanzo bean', {
    can: 250,
    pack: 250,
    density: 0.75,
    cooked: 1059,
  }),
  word('bls:H730000', 'rote linse|rote linsen|red lentil', { density: 0.8, cooked: 'bls:H730032' }),
  word(370, 'linse|linsen|berglinse|belugalinse|tellerlinse|lentil', {
    density: 0.8,
    can: 250,
    cooked: 1060,
  }),
  word(
    'bls:H742100',
    'kidneybohne|kidney bohne|rote bohne|schwarze bohne|kidney bean|black bean|red bean|pinto bean',
    { density: 0.75, can: 250, cooked: 'bls:H742902' },
  ),
  word(13387, 'weisse bohne|cannellini bohne|white bean|cannellini bean|butter bean', {
    density: 0.75,
    can: 250,
    cooked: 'bls:H742902',
  }),
  word(14160, 'edamame', { density: 0.65 }),
  word(995, 'sojamehl', FLOUR),
  // Getreide und Beilagen
  word(198, 'haferflocken|haferflocke|zarte haferflocken|oat|rolled oat|oatmeal|quick oat', {
    density: 0.38,
  }),
  word(
    427,
    'reis|basmatireis|jasminreis|risottoreis|arborio|arborioreis|rice|basmati rice|jasmine rice|white rice',
    {
      density: 0.8,
      cooked: 1066,
    },
  ),
  word(428, 'vollkornreis|vollreis|naturreis|brown rice', { density: 0.8, cooked: 1067 }),
  word(13394, 'quinoa', { density: 0.72, cooked: 13396 }),
  word('bls:C119200', 'couscous|cous cous', { density: 0.72, cooked: 'bls:C119232' }),
  word('bls:C119100', 'bulgur|bulgur wheat', { density: 0.75, cooked: 'bls:C119132' }),
  word(
    800,
    'teigwaren|pasta|nudeln|nudel|spaghetti|penne|rigatoni|fusilli|linguine|tagliatelle|farfalle|makkaroni|hornli|orzo|lasagneblatter|lasagneplatten|lasagne sheet|noodle|macaroni',
    { density: 0.4, piece: 18, slice: 18, pack: 500, cooked: 1063 },
  ),
  word(801, 'vollkornnudeln|vollkornspaghetti|vollkornpasta|vollkornteigwaren|whole wheat pasta', {
    density: 0.4,
    pack: 500,
    cooked: 1064,
  }),
  word('bls:C559000', 'reisnudeln|glasnudeln|rice noodle', { density: 0.4, pack: 200 }),
  word(14197, 'gnocchi', { pack: 500 }),
  word(425, 'polenta|maisgriess|cornmeal', { density: 0.7 }),
  word(423, 'griess|hartweizengriess|semolina', { density: 0.7 }),
  word(750, 'paniermehl|semmelbrosel|brosel|breadcrumb|bread crumb|panko', { density: 0.42 }),
  word('bls:B783012', 'tortilla|weizentortilla|wrap|flour tortilla', { piece: 60, pack: 360 }),
  word(10446, 'brot|bread|baguette|ciabatta|sauerteigbrot|sourdough', { slice: 45, piece: 60 }),
  word(825, 'toast|toastbrot|toast bread', { slice: 28, piece: 28 }),
  word(13445, 'blatterteig|puff pastry', { piece: 270, pack: 270 }),
  word(907, 'pizzateig|pizza dough', { piece: 300, pack: 300 }),
  // Gemüse
  word(813, 'kartoffel|erdapfel|potato|potatoe', { piece: 120, density: 0.6 }),
  word(13406, 'susskartoffel|sweet potato', { piece: 250, density: 0.55 }),
  word(355, 'karotte|ruebli|rubli|mohre|carrot', { piece: 80, density: 0.5, bunch: 400 }),
  word(368, 'zwiebel|rote zwiebel|gemusezwiebel|onion|red onion|yellow onion', {
    piece: 100,
    density: 0.6,
  }),
  word(14281, 'schalotte|shallot', { piece: 25, density: 0.6 }),
  word('bls:G482100', 'fruhlingszwiebel|lauchzwiebel|spring onion|scallion|green onion', {
    piece: 15,
    bunch: 120,
    density: 0.3,
  }),
  word(356, 'knoblauch|knoblauchzehe|knobli|garlic|garlic clove', { piece: 4, density: 0.55 }),
  word(14239, 'ingwer|ginger', { piece: 20, slice: 3, density: 0.45 }),
  word(358, 'lauch|leek|porree', { piece: 180, density: 0.4 }),
  word(348, 'tomate|fleischtomate|tomato|tomatoe', { piece: 110, density: 0.7 }),
  word(
    348,
    'cherrytomate|kirschtomate|datteltomate|cocktailtomate|cherry tomato|cherry tomatoe|grape tomato|grape tomatoe',
    {
      piece: 15,
      density: 0.62,
      pack: 250,
    },
  ),
  word(
    637,
    'pelati|dosentomate|gehackte tomate|gehackte tomaten|stuckige tomaten|gewurfelte tomaten|geschalte tomaten|passata|passierte tomaten|tomatenpassata|crushed tomato|crushed tomatoe|diced tomato|diced tomatoe|chopped tomato|chopped tomatoe|canned tomato|canned tomatoe|tomato sauce',
    { can: 400, pack: 500, density: 1 },
  ),
  word(636, 'tomatenpuree|tomatenmark|tomato paste|tomato puree', { density: 1.1, can: 70 }),
  word(13463, 'getrocknete tomate|getrocknete tomaten|sun dried tomato|sun dried tomatoe', {
    piece: 8,
    density: 0.4,
  }),
  word(
    360,
    'peperoni|paprika|paprikaschote|spitzpaprika|bell pepper|red pepper|red bell pepper|yellow pepper|green pepper',
    {
      piece: 160,
      density: 0.6,
    },
  ),
  word('bls:G554100', 'chili|chilischote|peperoncino|pfefferschote|jalapeno|chilli|chile', {
    piece: 12,
  }),
  word(367, 'zucchetti|zucchini|courgette', { piece: 200, density: 0.55 }),
  word(349, 'aubergine|eggplant', { piece: 280, density: 0.4 }),
  word(354, 'gurke|salatgurke|cucumber', { piece: 380, density: 0.55 }),
  word(491, 'gewurzgurke|essiggurke|cornichon|pickle', { piece: 25 }),
  word(351, 'broccoli|brokkoli|broccolini|broccoli floret', { piece: 400, density: 0.38 }),
  word(350, 'blumenkohl|cauliflower', { piece: 700, density: 0.45 }),
  word(363, 'rosenkohl|brussels sprout|brussel sprout', { piece: 18, density: 0.38 }),
  word(453, 'weisskohl|weisskabis|kabis|spitzkohl|kohl|cabbage', { piece: 900, density: 0.38 }),
  word(437, 'chinakohl|napa cabbage', { piece: 700, density: 0.32 }),
  word('bls:G324100', 'pak choi|pak choy|bok choy', { piece: 150 }),
  word(365, 'spinat|blattspinat|babyspinat|junger spinat|spinach|baby spinach', LEAVES),
  word(13400, 'federkohl|grunkohl|kale', LEAVES),
  word(448, 'kopfsalat|salat|blattsalat|eisbergsalat|romersalat|romanasalat|lettuce|romaine', {
    ...LEAVES,
    piece: 250,
  }),
  word(468, 'rucola|ruccola|arugula|rocket', LEAVES),
  word(372, 'nusslisalat|feldsalat', LEAVES),
  word(375, 'champignon|pilz|mushroom', { piece: 18, density: 0.3, pack: 250 }),
  word(480, 'kurbis|butternut|hokkaido|butternusskurbis|hokkaidokurbis|pumpkin|butternut squash', {
    piece: 900,
    density: 0.5,
    can: 400,
  }),
  word(357, 'sellerie|knollensellerie|celeriac', { piece: 500, density: 0.5 }),
  word(366, 'stangensellerie|staudensellerie|celery|celery stalk', { piece: 40, density: 0.45 }),
  word(352, 'fenchel|fennel', { piece: 230 }),
  word(14162, 'spargel|gruner spargel|asparagus', { piece: 18, bunch: 500 }),
  word(353, 'grune bohne|grune bohnen|green bean', { density: 0.5 }),
  word(369, 'erbse|erbsen|pea|green pea', { density: 0.62 }),
  word(632, 'mais|zuckermais|corn|sweetcorn|sweet corn|corn kernel', { can: 285, density: 0.65 }),
  word(451, 'rande|rote bete|beetroot|beet', { piece: 130 }),
  word(456, 'radieschen|radish', { piece: 10, bunch: 150 }),
  word(380, 'avocado', { piece: 150, density: 0.62 }),
  word(493, 'olive|schwarze olive|black olive|kalamata', { piece: 4, density: 0.6 }),
  word(14282, 'kaper|kapern|caper', { density: 0.6 }),
  word(647, 'sauerkraut', { density: 0.6, can: 500 }),
  // Früchte
  word(398, 'zitrone|biozitrone|lemon', { piece: 60 }),
  word(605, 'zitronensaft|lemon juice', { density: 1, piece: 35 }),
  word('bls:F602100', 'limette|lime', { piece: 45 }),
  word('bls:F602600', 'limettensaft|lime juice', { density: 1, piece: 25 }),
  word(405, 'orange', { piece: 150 }),
  word(576, 'orangensaft|orange juice', { density: 1.03, piece: 80 }),
  word(378, 'apfel|apple', { piece: 150, density: 0.5 }),
  word(382, 'birne|pear', { piece: 160 }),
  word(381, 'banane|banana', { piece: 115, density: 0.6 }),
  word(1119, 'beere|beeren|beerenmischung|berry|berrie|mixed berrie', { density: 0.6 }),
  word(385, 'erdbeere|strawberry|strawberrie', { piece: 15, density: 0.62 }),
  word(389, 'heidelbeere|blaubeere|blueberry|blueberrie', { density: 0.62, piece: 1.5 }),
  word(390, 'himbeere|raspberry|raspberrie', { density: 0.52, piece: 4 }),
  word(396, 'mango', { piece: 220, density: 0.7 }),
  word(377, 'ananas|pineapple', { piece: 900, density: 0.7, can: 340, slice: 80 }),
  word(401, 'pfirsich|peach', { piece: 130 }),
  word(379, 'aprikose|apricot', { piece: 40 }),
  word(394, 'kirsche|cherry|cherrie', { piece: 7, density: 0.6 }),
  word(13882, 'granatapfel|granatapfelkerne|pomegranate|pomegranate seed', {
    piece: 150,
    density: 0.7,
  }),
  word(384, 'dattel|medjool dattel|date|medjool date', { piece: 15, density: 0.62 }),
  word(477, 'rosine|sultanine|raisin|cranberry|cranberrie', { density: 0.62 }),
  // Nüsse und Samen
  word(273, 'mandel|mandelstifte|mandelblattchen|almond|sliced almond', { ...NUTS, piece: 1.2 }),
  word(271, 'baumnuss|baumnusse|walnuss|walnusse|walnut', { ...NUTS, density: 0.45, piece: 5 }),
  word(270, 'haselnuss|haselnusse|hazelnut', { ...NUTS, piece: 1.2 }),
  word(275, 'cashew|cashewnuss|cashewnusse|cashewkern|cashew nut', { ...NUTS, piece: 1.5 }),
  word(282, 'erdnuss|erdnusse|peanut', { ...NUTS, piece: 1 }),
  word(274, 'pistazie|pistachio', { ...NUTS, piece: 0.7 }),
  word('bls:H160100', 'pekannuss|pekannusse|pecan', { ...NUTS, density: 0.45, piece: 3 }),
  word('bls:H190100', 'macadamia|macadamianuss|macadamianusse', NUTS),
  word(270, 'nuss|nusse|nut|mixed nut', NUTS),
  word(283, 'pinienkern|pine nut', { density: 0.57 }),
  word(276, 'kurbiskern|pumpkin seed|pepita', { density: 0.55 }),
  word(281, 'sonnenblumenkern|sunflower seed', { density: 0.58 }),
  word(280, 'sesam|sesamsamen|sesame|sesame seed', { density: 0.6 }),
  word(277, 'leinsamen|flaxseed|flax seed|linseed', { density: 0.65 }),
  word(751, 'erdnussbutter|erdnussmus|peanut butter', { density: 1.07 }),
  word('bls:Q901000', 'tahini|tahin|sesammus|sesampaste', { density: 1.05 }),
  word(14055, 'hummus|houmous', { density: 1.05, pack: 200 }),
  // Kräuter, Saucen, Flüssiges
  word(373, 'petersilie|parsley', HERB),
  word(464, 'basilikum|basil|basil leave', HERB),
  word(374, 'schnittlauch|chive', HERB),
  word(463, 'minze|pfefferminze|mint|mint leave', HERB),
  word(462, 'rosmarin|rosemary', HERB),
  word(460, 'thymian|thyme', HERB),
  word(
    663,
    'paprikapulver|paprika edelsuss|gerauchertes paprikapulver|smoked paprika|paprika powder|sweet paprika',
    {
      density: 0.46,
    },
  ),
  word(911, 'zimt|cinnamon', { density: 0.5 }),
  word(762, 'salz|meersalz|salt|sea salt|kosher salt', { density: 1.2 }),
  word(13456, 'sojasauce|sojasosse|soja sauce|tamari|soy sauce', { density: 1.15 }),
  word(13464, 'senf|dijonsenf|dijon senf|mustard|dijon mustard', { density: 1.05 }),
  word(635, 'ketchup', { density: 1.15 }),
  word(771, 'mayonnaise|mayo', { density: 0.92 }),
  word(
    1693,
    'essig|weissweinessig|rotweinessig|apfelessig|reisessig|vinegar|rice vinegar|apple cider vinegar|white wine vinegar',
    {
      density: 1,
    },
  ),
  word(13455, 'balsamico|balsamicoessig|aceto balsamico|balsamic vinegar', { density: 1.05 }),
  word(13459, 'pesto|basilikumpesto', { density: 1, pack: 190 }),
  word('bls:H862200', 'miso|misopaste|miso paste', { density: 1.15 }),
  word(
    664,
    'bouillon|gemusebouillon|gemusebruhe|bruhe|fond|vegetable broth|vegetable stock|broth|stock|chicken broth|chicken stock|huhnerbruhe|rinderbruhe|beef broth',
    {
      density: 1,
      can: 400,
    },
  ),
  word(
    'bls:R810000',
    'bouillonwurfel|bruhwurfel|suppenwurfel|bouillonpulver|bruhepulver|bouillon cube|stock cube|bouillon powder',
    {
      piece: 10,
      density: 0.8,
    },
  ),
  word(511, 'weisswein|white wine', { density: 1 }),
  word(509, 'rotwein|red wine', { density: 1 }),
  extra(
    'wasser|water|vanille|vanilleextrakt|vanilleschote|vanilla|vanilla extract|pfeffer|pepper|black pepper|oregano|kreuzkummel|kummel|cumin|kurkuma|turmeric|curry|currypulver|curry powder|garam masala|muskat|muskatnuss|nutmeg|koriander|coriander|cilantro|dill|lorbeer|lorbeerblatt|bay leaf|natron|baking soda|chiliflocken|chilipulver|chili flake|chili powder|red pepper flake|cayenne|cayennepfeffer|knoblauchpulver|garlic powder|zwiebelpulver|onion powder|kardamom|cardamom|nelke|clove|gewurz|gewurze|seasoning|italienische krauter|italian seasoning|sumach|zaatar|safran|zitronenschale|zitronenabrieb|lemon zest|lime zest|limettenabrieb|orangenschale|orange zest|sriracha|tabasco|hot sauce|worcestersauce|worcestershire sauce|eiswurfel|ice cube|ice|limettenblatt|zitronengras|lemongrass|sternanis',
  ),
];
