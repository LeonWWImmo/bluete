import { findFood, normalizeText } from './foods';
import { mapValues, VALUE_KEYS, type NutrientValues, type ValueKey } from './nutrients';

/**
 * Auf Packungen stehen Vitamine und Mineralstoffe fast nie. Diese Liste nennt zu jeder Sorte ein
 * vergleichbares Lebensmittel der Schweizer Datenbank, aus dem die App sie schätzt.
 *
 * `tags` passt auf Kategorien von Open Food Facts ohne Sprachkürzel, `name` auf den Produktnamen
 * ohne Umlaute. Die erste passende Regel gilt, darum steht die Form (Kuchen, Sauce, Chips) vor der
 * Zutat (Apfel, Tomate). Von mehreren Lebensmitteln gilt jenes, das den bekannten Werten am
 * nächsten kommt, etwa trocken oder gekocht. Ohne Nummer wird nichts geschätzt.
 */
type Rule = readonly [tags: RegExp | null, name: RegExp | null, foodIds: readonly number[]];

const RULES: readonly Rule[] = [
  // Milchgetränke mit viel Eiweiss, das Pulver dazu passt von den Kalorien her nicht
  [/protein-shakes|protein-drinks/, /protein ?(?:drink|milk|shake|pudding)/, [64, 14220, 809]],
  // Hier wäre jede Schätzung geraten
  [
    /supplement|protein-powder|protein-shake|non-food|beauty|floor|^wood$|incorrect|baby|chewing-gum|food-additives|pet-food|spice|^salts?$|sugar-substitutes|herbs-and|sweeteners$|functional|meal-replacement/,
    /kapsel|tablette|nahrungserganz|supplement|whey|isolat|kreatin|creatin|bcaa|vitamin|magnesium|calcium|eisen |zink|collagen|shampoo|creme solaire|zahnpasta|seife|katzen|hunde|kaugummi|chewing|gewurz|\bsalz\b|\bsel\b|babybrei|folgemilch|anfangsmilch|sussstoff|stevia|erythrit|xylit|backpulver|hefe|aroma\b|gelatine/,
    [],
  ],
  // Ersatz für Milch und Fleisch, vor den Originalen
  [
    /soy-(?:milk|based-d)|soy-drinks/,
    /soja ?(?:drink|milch|getrank)|soya drink|boisson.*soja/,
    [72, 14129],
  ],
  [
    /oat-(?:milk|based-d)|cereal-based-drinks/,
    /hafer ?(?:drink|milch|getrank)|oat ?(?:drink|milk)|barista|boisson.*avoine/,
    [14114],
  ],
  [/almond-(?:milk|based-d)/, /mandel ?(?:drink|milch|getrank)|almond ?(?:drink|milk)/, [14113]],
  [/rice-(?:milk|based-d)/, /reis ?(?:drink|milch|getrank)/, [13450]],
  [/coconut-milks|coconut-creams/, /kokos(?:nuss)?milch|coconut milk|lait de coco/, [13458]],
  [/coconut-waters/, /kokoswasser|coconut water/, [13907]],
  [/coconut-(?:milk-d|based-d)/, /kokos ?drink/, [14124]],
  [
    /non-dairy-yogurt|soy-yogurt/,
    /(?:soja|soya|vegan|pflanzlich|hafer|mandel).*(?:joghurt|jogurt|yogh?urt)|sojade|alpro.*natur/,
    [13451, 13453],
  ],
  [
    /cheese-substitutes/,
    /vegan.*(?:kase|cheese|scheiben|mozz|feta)|(?:kase|cheese).*vegan/,
    [14151],
  ],
  [/tofu/, /tofu/, [13437, 14090]],
  [/tempeh/, /tempeh/, [14251]],
  [/seitan/, /seitan/, [14118]],
  [
    /(?:vegetarian|vegan)-sausages/,
    /(?:vegan|veggie|vegetar).*(?:wurst|wienerli|cervelat|salami|aufschnitt|schinken)/,
    [14149, 14150],
  ],
  [
    /vegetarian-(?:nugget|cutlet|schnitzel)/,
    /(?:vegan|veggie|vegetar).*(?:nugget|schnitzel|chicken)/,
    [14148, 14112],
  ],
  [
    /vegetarian-(?:patties|balls)|meat-(?:alternatives|analogues|substitutes)|meat-cuts-substitutes/,
    /(?:vegan|veggie|vegetar|plant).*(?:burger|hack|geschnetz|patt|mince|balls|balles)/,
    [14115, 14145, 14112],
  ],
  [/falafel/, /falafel/, [14066]],

  // Getränke
  [/energy-drinks/, /energy ?drink|red ?bull|monster energy/, [13465, 13436]],
  [
    /diet-(?:sodas|cola|bev)|artificially-sweetened-bev/,
    /\b(?:zero|light|sugarfree|zuckerfrei)\b.*(?:cola|drink|limo|tea)|cola.*(?:zero|light)/,
    [499],
  ],
  [/colas$/, /\bcola\b/, [498, 499]],
  [/iced-teas|tea-based-bev|mate-/, /eistee|ice ?tea|eisthee|the froid|mate\b/, [804, 803]],
  [/vegetable-juices|tomato-juices/, /tomatensaft|gemusesaft/, [564, 566]],
  [/carrot-juices/, /karottensaft|rueblisaft|rublisaft/, [566]],
  [/orange-(?:juices|nectars)/, /orangen?(?:saft|nektar)|jus d orange|orange juice/, [576, 572]],
  [/apple-(?:juices|nectars)/, /apfel(?:saft|most)|jus de pomme|apple juice/, [568]],
  [/grape-juices/, /traubensaft/, [573]],
  [/pineapple-juices/, /ananassaft/, [13880]],
  [/pear-juices/, /birnensaft/, [562]],
  [/lemon-juices/, /zitronensaft/, [605]],
  [/spritzers|schorle/, /schorle/, [1131]],
  [
    /smoothies|juices|nectars/,
    /smoothie|\w*saft\b|\bsaft|\bjus\b|juice|nektar|nectar|succo/,
    [1130],
  ],
  [/syrups$/, /sirup|sirop/, [569, 14093]],
  [
    /non-alcoholic-beers|alcohol-free-beers/,
    /(?:bier|beer|weizen|pils).*(?:alkoholfrei|0 0)|alkoholfrei.*bier/,
    [13420],
  ],
  [/beers|lagers/, /\bbier\b|\bbeer\b|biere|\bpils|weissbier|lagerbier|\bipa\b/, [816]],
  [/sparkling-wines|champagnes/, /prosecco|champagne|\bsekt\b|cremant/, [551]],
  [/white-wines/, /weisswein|chardonnay|riesling|sauvignon blanc|fendant/, [510]],
  [/wines/, /rotwein|merlot|pinot noir|\bwein\b|\bvin\b|cabernet/, [509, 510]],
  [
    /hard-liquors|eaux-de-vie|vodka|gins|rums|whisk|distilled|liqueurs/,
    /vodka|\bgin\b|whisky|\brum\b|likor|liqueur|schnaps/,
    [646, 517],
  ],
  [/instant-coffees/, /instant ?kaffee|loslicher kaffee/, [983]],
  [
    /capsules|pods|coffee-beans|ground-coffees|coffees$|tea-leaves|tea-bags|herbal-teas|fruit-teas|green-teas|teas$/,
    /espresso|kaffeebohnen|ristretto|krautertee|fruchtetee|gruntee|\btee\b|infusion/,
    [994, 803],
  ],
  [
    /coffee-drinks|cappuccin|latte|iced-coffees|coffee-milks/,
    /latte|cappuccino|caffe|kaffee.*drink|eiskaffee|emmi/,
    [1121, 1187],
  ],
  [
    /chocolate-milks|cocoa-drinks|flavou?red-milks|dairy-drinks/,
    /schoko ?(?:drink|milch)|kakaogetrank|choco drink|milchshake/,
    [14220],
  ],
  [
    /cocoa-and-chocolate-powders|instant-chocolate|instant-bev/,
    /kakaopulver|trinkschokolade|ovomaltine|caotina|nesquik|cacao/,
    [14214, 978, 581, 13434],
  ],
  [
    /lemonades|sodas|soft-drinks|carbonated-drinks|sweetened-bev|fruit-based-bev/,
    /limonade|\blimo\b|orangina|fanta|sprite|rivella|tonic|ginger ale|bitter lemon|soda/,
    [595, 499],
  ],
  [/^.*waters$/, /mineralwasser|eau minerale|mineral water|quellwasser|acqua/, [47]],

  // Fertige Gerichte
  [/pizza-dough/, /pizzateig/, [907]],
  [/pizzas/, /pizza/, [1535, 1538, 1540]],
  [/quiches/, /quiche/, [1541]],
  [/flammekueches/, /flammkuchen|flammekueche/, [1504]],
  [/lasagne/, /lasagne/, [1664, 1666]],
  [
    /stuffed-pastas|ravioli|tortellini|tortelloni/,
    /ravioli|tortell|agnolotti|cappelletti|mezzelune|maultasche/,
    [13462, 13498],
  ],
  [/gnocchi/, /gnocchi/, [14197]],
  [/spaetzle/, /spatz|knopfli/, [14180]],
  [/sushi/, /sushi|maki\b/, [1066]],
  [/spring-rolls/, /fruhlingsrolle|spring roll/, [14061]],
  [/risott/, /risotto/, [1584, 14255, 427]],
  [/hamburgers|cheeseburgers/, /cheeseburger|hamburger/, [14024, 14025]],
  [/sandwiches|wraps/, /sandwich|\bwrap\b|panini|toast hawaii/, [1557, 1561]],
  [
    /breaded-chicken|nuggets|cordons-bleus/,
    /nugget|cordon bleu|chicken wings|knusperschnitzel/,
    [14148, 13276],
  ],
  [/fish-sticks|frozen-sticks|breaded-fish/, /fischstabchen|backfisch|fish finger/, [773, 1168]],
  [/tomato-soups/, /tomaten ?(?:creme ?)?suppe/, [670]],
  [/broths|bouillon/, /bouillon|bruhe/, [664]],
  [/soups$|veloutes/, /suppe|\bsoup|veloute|minestrone|eintopf/, [671, 670]],
  [/instant-noodles/, /instant.*nudel|cup noodle|ramen|yum yum/, [799, 1062]],
  [
    /fried-potatoes|frites|potato-preparations|potato-dishes/,
    /frites|kroketten|wedges|rosti|kartoffelpuffer/,
    [818, 858, 10450],
  ],
  [/mashed-potato/, /kartoffel(?:stock|puree|brei)/, [1518, 860]],
  [/gratins/, /gratin/, [1599, 1580]],
  [/hummus/, /hummus|houmous/, [14055]],
  [/guacamole/, /guacamole/, [13997]],
  [/tzatziki/, /tzatziki|zaziki/, [14003]],
  [/potato-salads/, /kartoffelsalat/, [1517, 1516]],
  [/fleischsalat/, /fleischsalat|wurstsalat/, [1568]],
  [/pasta-salads/, /(?:nudel|pasta|teigwaren)salat/, [1597]],
  [/coleslaw/, /coleslaw|krautsalat|kabissalat/, [1573]],
  [/tabbouleh/, /taboule|tabouleh|couscoussalat/, [1610]],
  [
    /pasta-dishes|meals-with-pasta/,
    /(?:spaghetti|penne|nudeln|pasta).*(?:bolognese|carbonara|sauce)|alplermagronen|mac.*cheese/,
    [1478, 1664],
  ],
  [/rice-dishes/, /nasi goreng|paella|reispfanne|curry.*reis/, [1579]],

  // Süsses in fester Form
  [/puffed-rice|puffed-cereal|rice-cakes/, /reis ?waffel|galette de riz/, [802, 14278, 14277]],
  [/corn-cakes/, /mais ?waffel/, [14298]],
  [
    /ice-cream|frozen-desserts|sorbet/,
    /glace|eiscreme|ice cream|cornet|\bmagnum\b|stracciatella eis|\beis\b|gelato/,
    [14206, 13960, 13959, 892],
  ],
  [/tiramisu/, /tiramisu/, [14023]],
  [/mousses/, /mousse/, [14302]],
  [
    /puddings|custards|dairy-desserts$|creamy-pudd/,
    /pudding|dessert|griess(?!.*hart)|panna cotta|flan|\bcreme (?:vanille|caramel)|milchreis|riz au lait/,
    [809, 810, 1513],
  ],
  [
    /chocolate-spreads|hazelnut(?:s)?-spreads|pates-a-tartiner/,
    /nutella|nuss ?nougat|(?:schoko|haselnuss).*(?:aufstrich|creme)|pate a tartiner/,
    [703],
  ],
  [/peanut-butters/, /erdnussbutter|erdnussmus|peanut butter|beurre de cacahu/, [14238]],
  [/almond-butters/, /mandelmus/, [273]],
  [/nut-butters|cashew-butters/, /cashewmus|nussmus/, [275]],
  [/tahini|sesame-butters/, /tahin/, [408]],
  [/protein-bars/, /protein ?(?:riegel|bar)/, []],
  [/chocolate-cereal-bars/, null, [13448]],
  [
    /cereal-bars|nut-bars|energy-bars|^bars$/,
    /(?:musli|muesli|getreide|nuss|hafer|farmer|frucht) ?riegel|cereal bar|\briegel/,
    [13488, 13448],
  ],
  [/panettone/, /panettone/, [202]],
  [/gingerbreads/, /lebkuchen|pain d epices|biberli/, [14287, 859]],
  [/marzipan/, /marzipan/, [14288]],
  [/croissants/, /croissant|gipfeli/, [10406, 834]],
  [/doughnuts|donuts/, /donut|berliner/, [14233, 851]],
  [/brioches|sweet-breads/, /zopf|brioche|butterweggli/, [820, 822]],
  [/waffles|wafers/, /waffel(?!.*(?:reis|mais))|gaufre|wafer/, [14016, 14304]],
  [/carrot-cakes/, /ruebli ?(?:torte|cake)|karottenkuchen/, [916]],
  [
    /chocolate-(?:based-)?cakes|brownies|muffins/,
    /brownie|muffin|schoko.*(?:kuchen|cake|torte)/,
    [889, 898],
  ],
  [/pies|tarts/, /wahe|apfelkuchen|tarte|strudel/, [14270, 1479]],
  [/cakes|pastries|viennoiserie/, /kuchen|torte|\bcake|gateau|biskuit|roulade/, [901, 898, 877]],
  [
    /chocolate-biscuits|drop-cookies/,
    /(?:schoko|choco).*(?:keks|biscuit|cookie|guetzli)|cookie|oreo/,
    [14008, 884],
  ],
  [
    /biscuits$|shortbread|biscuits-and-cakes/,
    /keks|guetzli|biscuit|petit beurre|cantucci|amaretti|spekulatius|platzchen/,
    [14074, 14067, 875],
  ],
  [
    /dark-chocolates/,
    /(?:zartbitter|dunkle|edelbitter|noir|dark|bitter).*(?:schoko|choco)|(?:schoko|choco).*(?:noir|dark|zartbitter|dunkel)|\b[78]\d ?cacao/,
    [196],
  ],
  [/white-chocolates/, /weisse schoko|white choco|chocolat blanc/, [197]],
  [
    /chocolates-with-(?:hazel)?nuts|chocolates-with-almonds/,
    /(?:schoko|choco|milka|lindt).*(?:nuss|hasel|mandel|noisette|amande)/,
    [612, 195],
  ],
  [
    /chocolate|bonbons-de/,
    /schoko|choco|praline|lindor|toblerone|ragusa|milka|kinder|\bmars\b|snickers|twix|cioccolat/,
    [195, 655],
  ],
  [/gummi|gummy/, /gummi|haribo|fruchtgummi/, [951]],
  [/caramels|toffees/, /karamell?|caramel|toffee|fudge/, [953, 954]],
  [
    /candies|confectioneries|bonbons/,
    /bonbon|zeltli|tafeli|lolly|lutscher|ricola/,
    [952, 954, 951],
  ],
  [
    /marmalades|jams|fruit-preserves|sweet-spreads/,
    /konfiture|marmelade|confiture|fruchtaufstrich|gelee|\bjam\b/,
    [696, 697],
  ],
  [/honeys|bee-products/, /honig|\bmiel\b|honey/, [472]],
  [/maple-syrups/, /ahornsirup/, [14093]],
  [/agave/, /agave/, [10536]],
  [/compotes/, /apfelmus|apfelmark|compote|kompott/, [628, 627]],

  // Snacks
  [/corn-chips|tortilla-chips/, /nacho|tortilla chip|mais ?chips|doritos/, [932]],
  [/vegetable-rods|peanut-puffs/, /flips/, [681]],
  [/crisps|chips-and-fries/, /chips|pringles/, [12982, 12983]],
  [/popcorn/, /popcorn/, [424]],
  [/pretzels/, /bretzel|brezel|salzstang|sticks/, [14296]],
  [/grissini/, /grissini/, [14213]],
  [/crackers/, /cracker|apero ?geback/, [950]],
  [
    /salted-peanuts|roasted-peanuts|peanuts$/,
    /erdnuss(?!.*(?:ol|sauce))|cacahu|peanut/,
    [14092, 14238, 282],
  ],

  // Frühstück, Brot, Getreide
  [/crunchy-mueslis|granolas/, /knusper ?mu|granola|crunchy/, [14104, 944, 948]],
  [/mueslis/, /muesli|musli/, [942, 14104]],
  [/chocolate-cereals/, /choco.*(?:cereal|pops|flakes)|schoko.*(?:flakes|cerealien)/, [14141]],
  [/corn-flakes/, /cornflakes|corn flakes/, [940]],
  [
    /rolled-oats|oat-flakes|porridge|rolled-flakes/,
    /hafer ?flocken|porridge|oats|flocons d avoine|overnight/,
    [198],
  ],
  [/oat-bran/, /hafer ?kleie/, [769]],
  [
    /extruded-cereals|extruded-flakes|cereal-flakes|flakes$|breakfast-cereals/,
    /cerealien|flakes|flocken|frosties/,
    [1696, 14138, 14153],
  ],
  [/crispbreads/, /knacke/, [918]],
  [/rusks/, /zwieback/, [930]],
  [/breadcrumbs/, /paniermehl|semmelbrosel/, [750]],
  [
    /(?:wholemeal|wholegrain|whole-wheat)-breads/,
    /vollkorn ?(?:brot|toast)|pain complet/,
    [821, 825],
  ],
  [/rye-breads|pumpernickel/, /roggen ?(?:brot|mischbrot)|pumpernickel/, [846, 830]],
  [/toasts|sliced-breads|white-breads/, /toast/, [826, 825]],
  [
    /breads|baguettes|rolls|flatbreads|bakery/,
    /brot|baguette|semmel|ciabatta|focaccia|\bpain\b|\bpane\b|\bbread|pita|tortilla|wrap|bagel|weggli|burli|bun\b|buns\b/,
    [10446, 823, 833],
  ],
  [/doughs/, /(?:blatter|kuchen|murbe)teig|\bteig\b|pate (?:brisee|feuilletee)/, [13445, 906]],
  [/whole.*-flours/, /vollkorn ?mehl/, [206]],
  [/spelt-flours/, /dinkel ?mehl/, [1043, 1042]],
  [/flours/, /mehl\b|farine/, [1135, 205]],
  [/starches/, /starke\b|maizena/, [426]],
  [/polenta|corn-semolina/, /polenta|maisgriess/, [425, 1619]],
  [/couscous/, /couscous/, [14191]],
  [/bulgur/, /bulgur/, [14192, 734]],
  [/semolina|groats/, /griess/, [423]],
  [/quinoa/, /quinoa/, [13394, 13396]],
  [/millet/, /hirse/, [422]],
  [/buckwheat/, /buchweizen/, [421]],
  [/brown-rices|wholegrain-rices/, /vollkorn ?reis|naturreis|riz complet/, [428, 1067]],
  [/rices$/, /\breis\b|basmati|jasmin|\briz\b|\brice\b|parboiled/, [427, 1066]],
  [
    /wholemeal-pasta|whole-durum/,
    /vollkorn.*(?:spaghetti|penne|nudeln|pasta|teigwaren|fusilli)/,
    [801, 1064],
  ],
  [/egg-pasta/, /eier ?(?:nudeln|teigwaren|spatzli)/, [799, 1062]],
  [
    /pasta|spaghetti|noodles|dumplings/,
    /spaghetti|penne|fusilli|nudeln|teigwaren|pasta\b|tagliatelle|linguine|farfalle|hornli|rigatoni|maccheroni|pates/,
    [800, 1063],
  ],

  // Saucen und Aufstriche
  [/ketchup/, /ketchup/, [635]],
  [/mustards/, /senf|moutarde|mustard/, [13464]],
  [/mayonnaises/, /mayonnaise|\bmayo|remoulade|tartar/, [771, 772]],
  [/soy-sauces/, /sojasauce|soy sauce|sauce soja|teriyaki/, [13456]],
  [/red-pestos/, /pesto.*(?:rosso|rot)/, [13447]],
  [/pestos/, /pesto/, [13459]],
  [/salad-dressings|vinaigrettes/, /salatsauce|dressing|vinaigrette/, [13503, 13502, 1612]],
  [/bolognese/, /bolognese|sugo.*carne/, [653]],
  [/balsamic/, /balsamico/, [13455]],
  [/vinegars/, /essig|vinaigre|aceto/, [1693]],
  [/barbecue-sauces/, /bbq|barbecue|grillsauce/, [13937]],
  [/tomato-pastes/, /tomaten ?(?:puree|mark)|concentre de tomate/, [636]],
  [/tomato-sauces|pasta-sauces/, /tomaten ?sauce|sugo|salsa|arrabbiata|napoli/, [667]],
  [
    /(?:hot|meal|emulsified)-sauces|sauces$|dips|curry-pastes/,
    /sauce|sosse|\bdip\b|salsa/,
    [667, 650, 1683],
  ],

  // Milch, Käse, Ei
  [/skyr|fromages-blancs/, /skyr/, [71]],
  [/quarks/, /quark/, [71, 571, 70, 13501]],
  [
    /kefir|fermented-milk-drinks|soured-milks|yogurt-drinks/,
    /kefir|ayran|joghurt ?drink|buttermilch|\blassi/,
    [529, 52],
  ],
  [
    /plain-yogurts|greek-style-yogurts|plain-fermented/,
    /(?:joghurt|jogurt|yogh?urt).*(?:natur|nature|griech|greek)|naturjoghurt/,
    [52, 587, 14204],
  ],
  [/yogurts|fermented-dairy-desserts/, /joghurt|jogurt|yogh?urt|yaourt/, [1192, 588, 14205, 52]],
  [/mozzarella|stretched-curd/, /mozzarella|burrata/, [82]],
  [/feta|greek-cheeses/, /\bfeta\b|hirtenkase|salzlake/, [549, 539]],
  [/cottage/, /huttenkase|cottage/, [505]],
  [/mascarpone/, /mascarpone/, [485]],
  [/ricotta/, /ricotta/, [506]],
  [
    /cream-cheeses|cheese-spreads|fresh-cheeses/,
    /frischkase|philadelphia|cantadou|cream cheese/,
    [14207, 567],
  ],
  [/processed-cheeses/, /schmelzkase|toastkase|scheibletten/, [559, 561]],
  [
    /parmigiano|grana|hard-cheeses|grated/,
    /parmesan|parmigiano|grana padano|pecorino|sbrinz|reibkase/,
    [482, 1196],
  ],
  [/gruyeres/, /gruyere|greyerzer/, [530]],
  [/emmental/, /emmental/, [555]],
  [/goat-cheeses/, /ziegen ?(?:kase|frischkase)|chevre/, [13924, 13926]],
  [/blue/, /gorgonzola|roquefort|blauschimmel/, [1191]],
  [/soft-cheeses|brie|camembert/, /camembert|\bbrie\b|tomme|weichkase|reblochon/, [614, 613]],
  [/raclette/, /raclette/, [532]],
  [/fondue/, /fondue/, [797]],
  [
    /cheeses$|cheese-preparations|cheeses-(?:from|of)|gouda/,
    /kase\b|fromage|cheese|formaggio|gouda|tilsiter|appenzeller|edamer|cheddar|bergkase/,
    [1193, 1197],
  ],
  [/condensed-milks/, /kondensmilch/, [527, 526]],
  [/goat-milks/, /ziegenmilch/, [528]],
  [/milk-powders/, /milchpulver/, [585, 578]],
  [
    /sour-creams|fermented-creams/,
    /sauerrahm|saure sahne|schmand|creme fraiche|saurer halbrahm/,
    [574, 575],
  ],
  [/plant-based-creams/, /(?:hafer|soja).*(?:cuisine|rahm|sahne)/, [14114]],
  [/creams$|whipped/, /rahm\b|sahne|creme entiere|schlagrahm/, [65, 67, 69]],
  [/milks$|milks-liquid/, /milch\b|\blait\b|\bmilk\b|latte intero/, [62, 59, 64]],
  [/margarines/, /margarine/, [208, 209]],
  [/butters$|milkfat/, /butter\b|beurre|burro/, [49, 191]],
  [/eggs/, /\beier\b|\bei\b|\boeufs|huhnerei/, [290, 1070]],

  // Öle
  [/olive-oils/, /oliven ?ol|huile d olive|olio.*oliva|olive oil/, [591]],
  [/rapeseed-oils/, /raps ?ol|huile de colza/, [600]],
  [/sunflower-oils/, /sonnenblumen ?ol|huile de tournesol/, [598]],
  [/coconut-oils/, /kokos ?(?:ol|fett)/, [601]],
  [/linseed-oils/, /leinol/, [13405]],
  [/sesame-oils/, /sesamol/, [14107]],

  // Fisch und Fleisch
  [/smoked-salmons/, /(?:rauch|raucher) ?lachs|saumon fume/, [193]],
  [/salmon/, /lachs|saumon|salmon/, [194, 193]],
  [/tuna/, /thunfisch|\bthon\b|tuna|tonno/, [417, 418, 756]],
  [/sardines/, /sardine/, [413, 757]],
  [/anchovies/, /sardelle|anchovis/, [414]],
  [/herring|mackerel/, /hering|matjes|rollmops|makrele/, [805]],
  [/trouts/, /forelle/, [13976, 289]],
  [/shrimps|prawns|crustaceans/, /crevette|garnele|shrimp|scampi/, [14293, 766]],
  [/mussels/, /muschel/, [13977]],
  [/surimi/, /surimi/, [770]],
  [
    /lean-fishes|fish-fillets|fishes|seafood/,
    /dorsch|kabeljau|seelachs|pangasius|alaska|\bfisch/,
    [285, 754, 1098],
  ],
  [/bacon|lardons/, /speck\b|bacon|lardons/, [704, 707]],
  [/cured-hams/, /rohschinken|prosciutto crudo|serrano|jambon cru|schwarzwalder/, [693]],
  [/hams$/, /schinken|jambon|prosciutto/, [691, 692]],
  [/bresaola|dried-meats/, /trockenfleisch|bundnerfleisch|bresaola|beef jerky|mostbrockli/, [709]],
  [/salami/, /salami|salametti|chorizo|landjager|fuet/, [1091, 1114]],
  [/liver-sausages|meat-spreads|pates/, /leberwurst|streichwurst|pate de|terrine/, [776, 774]],
  [
    /poultry-sausages/,
    /(?:geflugel|poulet|puten|truten).*(?:wurst|lyoner|wienerli|mortadella)/,
    [1092],
  ],
  [
    /turkey-hams|poultry-hams|prepared-poultry/,
    /(?:truten|puten|hahnchen|poulet)brust.*(?:scheib|gekocht|geraucht)/,
    [14291],
  ],
  [
    /sausages|charcuterie|prepared-meats/,
    /wurst|wienerli|cervelat|lyoner|mortadella|fleischkase|saucisse|aufschnitt|leberkase/,
    [1112, 1081, 1080],
  ],
  [/turkey/, /truthahn|\bpute|truten|dinde/, [713]],
  [/chicken|poultries/, /poulet|hahnchen|chicken|huhn/, [22, 13276, 711]],
  [/minced|ground-meat/, /hackfleisch|gehacktes|hack\b/, [1105]],
  [/beef/, /\brind|beef|boeuf|entrecote/, [1103, 14237]],
  [/pork/, /schwein|\bporc\b|pork|kotelett/, [1102]],
  [/lamb/, /lamm|agneau/, [1110]],
  [/meats$|meat-preparations/, /fleisch|viande/, [1111]],

  // Hülsenfrüchte, Nüsse, Samen
  [/lentils/, /linsen|lentilles|lentils/, [1060, 370]],
  [/chickpeas/, /kichererbsen|pois chiches|chickpea/, [1059, 439]],
  [
    /beans|legumes|pulses|legume-seeds/,
    /bohnen|kidney|haricots rouges|baked beans|edamame/,
    [13388, 13387],
  ],
  [/walnuts/, /baumnuss|walnuss|walnut/, [271]],
  [/hazelnuts/, /haselnuss|noisette/, [270]],
  [/almonds/, /mandel|amande|almond/, [273]],
  [/cashew/, /cashew/, [275]],
  [/pistachios/, /pistazie|pistache/, [274]],
  [/pumpkin-seeds/, /kurbiskern/, [276]],
  [/sunflower-seeds/, /sonnenblumenkern/, [281]],
  [/flax/, /leinsamen/, [277]],
  [/chia/, /chia/, [13457]],
  [/sesame/, /sesam/, [280]],
  [/nuts$|shelled-nuts|seeds/, /nusse|nussmisch|studentenfutter|\bnuts?\b|trail mix/, [1170]],
  [/olives$|olive-tree/, /oliven\b|olives/, [493, 492]],
  [/coconut/, /kokos(?:raspel|flocken)/, [742]],

  // Gemüse und Früchte
  [/pickled-cucumbers/, /gewurzgurke|cornichon|essiggurke/, [491]],
  [/sauerkraut/, /sauerkraut|choucroute/, [647]],
  [/dried-tomatoes/, /(?:getrocknete|sonnengetrocknete) tomaten/, [13490, 13463]],
  [/canned-tomato|tomatoes/, /tomaten|pelati|polpa|passata/, [637, 348]],
  [/sweet-?corn|corns/, /\bmais\b|zuckermais/, [632, 432]],
  [/canned-peas|^peas/, /erbsen|petits pois/, [630, 14219]],
  [/green-beans/, /grune bohnen|haricots verts/, [353]],
  [/mushrooms/, /champignon|\bpilze/, [629, 375]],
  [/spinach/, /spinat|epinard/, [365, 14240]],
  [/broccoli/, /broccoli|brokkoli/, [351]],
  [/carrots/, /karotte|ruebli|mohre/, [355]],
  [/peppers/, /peperoni|paprika/, [360]],
  [/onions/, /zwiebel/, [368]],
  [/beet/, /\brande|rote bete/, [451]],
  [/cabbages/, /kohl|kabis/, [453]],
  [/potatoes/, /kartoffel|pommes de terre/, [813]],
  [/salads|leaf-vegetables/, /salat|rucola|nussli/, [1127]],
  [/asparagus/, /spargel/, [443]],
  [/avocados/, /avocado/, [380]],
  [/vegetables/, /gemuse|legumes/, [1152, 14193]],
  [/dates$/, /dattel/, [384]],
  [/raisins/, /rosinen|weinbeeren|sultaninen/, [477]],
  [/dried-apricots/, /(?:getrocknet|dorr).*aprikosen/, [469]],
  [/dried-mangoes/, /(?:getrocknet|dorr).*mango/, [13884]],
  [/dried-fruits/, /dorrfruchte|trockenfruchte|cranberr/, [1120]],
  [/pineapples/, /ananas/, [377, 617]],
  [/peaches/, /pfirsich/, [401, 624]],
  [/bananas/, /banane/, [381]],
  [/apples$/, /\bapfel\b|apfel\b/, [378]],
  [/oranges/, /orangen\b/, [405]],
  [/mango/, /mango/, [396]],
  [/blueberries/, /heidelbeer/, [389]],
  [/strawberries/, /erdbeer/, [385]],
  [/raspberries/, /himbeer/, [390]],
  [/berries/, /beeren/, [1119]],
  [/fruits-in-syrup|canned-fruits/, /fruchtcocktail/, [775]],
  [/fruits$/, /fruchte|fruits/, [1123]],
  [/^sugars$/, /\bzucker\b|\bsucre\b/, [470]],
];

/** Steht auf der Packung oder folgt daraus. Alles andere darf geschätzt werden. */
const ON_LABEL: readonly ValueKey[] = [
  'kcal',
  'protein',
  'carbs',
  'fat',
  'fiber',
  'satFat',
  'sugar',
  'salt',
  'alcohol',
];
const HIDDEN = VALUE_KEYS.filter((key) => !ON_LABEL.includes(key));

/** Spielraum in Gramm oder Kalorien, damit kleine Zahlen nicht ins Gewicht fallen. */
const COMPARED: readonly (readonly [key: ValueKey, slack: number])[] = [
  ['kcal', 60],
  ['protein', 8],
  ['carbs', 20],
  ['fat', 10],
];
/** Mehr Abstand heisst: eine andere Art von Lebensmittel. */
const MAX_DISTANCE = 0.55;

/** 0 heisst gleiche Werte. Der grösste Unterschied zählt. */
function distance(a: NutrientValues, b: NutrientValues): number {
  return Math.max(
    ...COMPARED.map(([key, slack]) => {
      const [x, y] = [a[key], b[key]];
      return x === null || y === null ? 0 : Math.abs(x - y) / (Math.max(x, y) + slack);
    }),
  );
}

/** Fehlen Vitamine oder Mineralstoffe? */
export const needsValues = (values: NutrientValues) => HIDDEN.some((key) => values[key] === null);

function ruleFor(name: string, tags: readonly string[]): Rule | undefined {
  // Die genauste Kategorie steht zuletzt.
  for (const tag of tags.toReversed()) {
    const plain = tag.replace(/^\w\w:/, '');
    const rule = RULES.find(([match]) => match?.test(plain));
    if (rule) return rule;
  }
  const text = normalizeText(name);
  return RULES.find(([, match]) => match?.test(text));
}

/** Nummer des Lebensmittels, das diesem Produkt am nächsten kommt. */
export function similarFood(
  name: string,
  tags: readonly string[],
  per100: NutrientValues,
): number | undefined {
  if (!needsValues(per100)) return undefined;
  const [best] = (ruleFor(name, tags)?.[2] ?? [])
    .flatMap((id) => {
      const food = findFood(id);
      return food ? [{ id, far: distance(per100, food.per100) }] : [];
    })
    .filter(({ far }) => far <= MAX_DISTANCE)
    .sort((a, b) => a.far - b.far);
  return best?.id;
}

/** Ergänzt nur, was auf der Packung fehlt. */
export function fillHidden(per100: NutrientValues, similar: number | undefined): NutrientValues {
  const like = similar === undefined ? undefined : findFood(similar)?.per100;
  if (!like) return per100;
  return mapValues((key) => per100[key] ?? (HIDDEN.includes(key) ? like[key] : null));
}
