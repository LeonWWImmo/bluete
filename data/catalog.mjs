/**
 * Katalog für die Erkennung auf dem Gerät.
 * Jeder Eintrag: [Anzeigename, englische Bildbeschreibung, [[Lebensmittel-ID, Gramm], …]]
 * Die IDs stammen aus src/data/foods.json, die Mengen entsprechen einer normalen Portion.
 */
export const CATALOG = [
  // Früchte
  ['Apfel', 'an apple', [[378, 150]]],
  ['Banane', 'a banana', [[381, 120]]],
  ['Birne', 'a pear', [[382, 150]]],
  ['Orange', 'an orange fruit', [[405, 160]]],
  ['Mandarinen', 'tangerines', [[397, 120]]],
  ['Trauben', 'grapes', [[478, 125]]],
  ['Erdbeeren', 'strawberries', [[385, 150]]],
  ['Heidelbeeren', 'blueberries', [[389, 125]]],
  ['Himbeeren', 'raspberries', [[390, 125]]],
  ['Gemischte Beeren', 'a bowl of mixed berries', [[1119, 125]]],
  ['Kiwi', 'a kiwi fruit', [[395, 75]]],
  ['Mango', 'a sliced mango', [[396, 150]]],
  ['Ananas', 'pineapple pieces', [[377, 150]]],
  ['Wassermelone', 'a slice of watermelon', [[402, 250]]],
  ['Pfirsich', 'a peach', [[401, 130]]],
  ['Kirschen', 'cherries', [[394, 125]]],
  ['Fruchtsalat', 'a fruit salad', [[1123, 200]]],
  // Gemüse und Salat
  ['Karotten', 'raw carrots', [[355, 120]]],
  ['Tomaten', 'fresh tomatoes', [[348, 120]]],
  ['Gurke', 'sliced cucumber', [[354, 120]]],
  ['Peperoni', 'raw bell peppers', [[360, 120]]],
  ['Broccoli', 'steamed broccoli', [[1005, 150]]],
  ['Spinat', 'cooked spinach', [[1025, 150]]],
  ['Gemischtes Gemüse', 'a plate of cooked mixed vegetables', [[14193, 200]]],
  [
    'Grüner Salat',
    'a green leaf salad',
    [
      [1127, 80],
      [1199, 20],
    ],
  ],
  [
    'Gemischter Salat',
    'a mixed salad with tomatoes and cucumber',
    [
      [1127, 70],
      [348, 80],
      [354, 50],
      [1199, 25],
    ],
  ],
  [
    'Caesar Salad',
    'a caesar salad with chicken',
    [
      [448, 120],
      [13276, 80],
      [482, 15],
      [823, 20],
      [13503, 30],
    ],
  ],
  [
    'Griechischer Salat',
    'a greek salad with feta and olives',
    [
      [348, 120],
      [354, 100],
      [549, 60],
      [493, 25],
      [591, 12],
    ],
  ],
  [
    'Caprese',
    'caprese salad with tomato and mozzarella',
    [
      [348, 150],
      [82, 100],
      [591, 10],
    ],
  ],
  ['Avocado', 'an avocado cut in half', [[380, 100]]],
  ['Maiskolben', 'corn on the cob', [[1032, 150]]],
  ['Champignons', 'fried mushrooms', [[1037, 120]]],
  ['Kürbis', 'roasted pumpkin', [[1020, 180]]],
  // Frühstück
  ['Haferbrei', 'a bowl of oatmeal porridge', [[1512, 300]]],
  ['Birchermüesli', 'a bowl of bircher muesli', [[1198, 300]]],
  [
    'Müesli mit Milch',
    'a bowl of cereal muesli with milk',
    [
      [943, 60],
      [61, 200],
    ],
  ],
  [
    'Cornflakes mit Milch',
    'a bowl of corn flakes with milk',
    [
      [940, 40],
      [61, 200],
    ],
  ],
  ['Joghurt nature', 'plain yogurt in a bowl', [[52, 180]]],
  [
    'Joghurt mit Erdbeeren',
    'yogurt in a glass with strawberries',
    [
      [52, 180],
      [385, 80],
    ],
  ],
  [
    'Joghurt mit Früchten und Müesli',
    'a yogurt bowl with granola and fruit',
    [
      [52, 180],
      [14104, 40],
      [1119, 80],
    ],
  ],
  ['Gipfeli', 'a croissant', [[10406, 50]]],
  ['Brot', 'slices of bread', [[829, 100]]],
  [
    'Butterbrot mit Konfitüre',
    'bread with butter and jam',
    [
      [829, 50],
      [49, 10],
      [696, 20],
    ],
  ],
  [
    'Käsebrot',
    'an open sandwich with cheese',
    [
      [829, 60],
      [1193, 40],
      [49, 8],
    ],
  ],
  ['Toast', 'slices of toast', [[826, 50]]],
  [
    'Avocado-Toast',
    'avocado toast',
    [
      [829, 60],
      [380, 70],
    ],
  ],
  [
    'Avocado-Toast mit Ei',
    'avocado toast with egg',
    [
      [829, 60],
      [380, 60],
      [1070, 55],
    ],
  ],
  ['Rührei', 'scrambled eggs', [[1602, 150]]],
  [
    'Spiegeleier',
    'fried eggs',
    [
      [290, 110],
      [600, 6],
    ],
  ],
  ['Gekochtes Ei', 'boiled eggs', [[1070, 55]]],
  ['Omelette', 'an omelette', [[1500, 160]]],
  [
    'Pancakes',
    'a stack of pancakes',
    [
      [1522, 180],
      [14093, 20],
    ],
  ],
  ['Crêpe', 'a crepe', [[1487, 150]]],
  ['Waffel', 'a waffle', [[14016, 100]]],
  // Pasta, Reis, Getreide
  [
    'Spaghetti Bolognese',
    'spaghetti bolognese',
    [
      [1063, 220],
      [653, 150],
      [482, 10],
    ],
  ],
  [
    'Pasta mit Tomatensauce',
    'pasta with tomato sauce',
    [
      [1063, 230],
      [667, 130],
      [482, 10],
    ],
  ],
  [
    'Spaghetti Carbonara',
    'spaghetti carbonara',
    [
      [1063, 230],
      [704, 40],
      [290, 50],
      [482, 20],
      [67, 30],
    ],
  ],
  [
    'Pasta mit Pesto',
    'pasta with green pesto',
    [
      [1063, 230],
      [13459, 40],
      [482, 10],
    ],
  ],
  ['Teigwaren nature', 'plain cooked pasta', [[1063, 230]]],
  ['Lasagne', 'lasagna', [[1664, 350]]],
  [
    'Ravioli',
    'ravioli',
    [
      [13498, 250],
      [667, 80],
    ],
  ],
  [
    'Gnocchi',
    'gnocchi',
    [
      [14197, 250],
      [667, 100],
    ],
  ],
  ['Älplermagronen', 'macaroni and cheese', [[1478, 350]]],
  ['Teigwarensalat', 'a pasta salad', [[1597, 250]]],
  ['Reis', 'plain white rice', [[1066, 180]]],
  ['Risotto', 'risotto', [[14255, 300]]],
  ['Pilzrisotto', 'mushroom risotto', [[1585, 300]]],
  ['Gebratener Reis', 'fried rice', [[1579, 350]]],
  ['Gebratene Nudeln', 'stir fried noodles', [[1577, 350]]],
  [
    'Couscous mit Gemüse',
    'couscous with vegetables',
    [
      [14191, 180],
      [14193, 120],
      [591, 8],
    ],
  ],
  [
    'Quinoa-Salat',
    'quinoa salad',
    [
      [13396, 180],
      [348, 50],
      [354, 50],
      [591, 8],
    ],
  ],
  ['Polenta', 'polenta', [[1619, 250]]],
  // Kartoffeln
  ['Pommes frites', 'french fries', [[10449, 150]]],
  ['Kartoffeln', 'boiled potatoes', [[1057, 220]]],
  [
    'Ofenkartoffeln',
    'roasted potatoes',
    [
      [14258, 220],
      [591, 8],
    ],
  ],
  ['Kartoffelstock', 'mashed potatoes', [[863, 220]]],
  ['Kartoffelgratin', 'potato gratin', [[1599, 250]]],
  [
    'Rösti',
    'swiss roesti fried grated potatoes',
    [
      [858, 250],
      [50, 10],
    ],
  ],
  ['Kartoffelsalat', 'potato salad', [[1517, 220]]],
  ['Süsskartoffel', 'baked sweet potato', [[14262, 200]]],
  // Fleisch
  ['Steak', 'a grilled beef steak', [[13258, 180]]],
  [
    'Steak mit Pommes',
    'steak with french fries',
    [
      [13258, 180],
      [10449, 150],
    ],
  ],
  [
    'Steak mit Gemüse',
    'steak with vegetables',
    [
      [13258, 180],
      [14193, 150],
    ],
  ],
  ['Pouletbrust', 'grilled chicken breast', [[13276, 150]]],
  [
    'Poulet mit Reis und Gemüse',
    'chicken with rice and vegetables',
    [
      [13276, 140],
      [1066, 180],
      [14193, 120],
    ],
  ],
  ['Pouletschenkel', 'roasted chicken legs', [[13310, 200]]],
  ['Chicken Nuggets', 'chicken nuggets', [[14052, 130]]],
  ['Schnitzel', 'a breaded schnitzel', [[14052, 180]]],
  [
    'Schnitzel mit Pommes',
    'schnitzel with french fries',
    [
      [1650, 180],
      [10449, 150],
    ],
  ],
  ['Bratwurst', 'a grilled bratwurst sausage', [[14183, 130]]],
  ['Wienerli', 'vienna sausages', [[1589, 100]]],
  ['Hackbraten', 'meatloaf', [[1582, 180]]],
  [
    'Fleischbällchen',
    'meatballs',
    [
      [1583, 150],
      [667, 80],
    ],
  ],
  ['Gulasch', 'beef goulash stew', [[1672, 300]]],
  ['Kotelett', 'a pork chop', [[13283, 160]]],
  [
    'Zürcher Geschnetzeltes',
    'sliced meat in cream sauce',
    [
      [1669, 220],
      [858, 180],
    ],
  ],
  // Fisch
  ['Lachs', 'a salmon fillet', [[13354, 150]]],
  [
    'Lachs mit Gemüse',
    'grilled salmon with vegetables on a plate',
    [
      [13354, 150],
      [14193, 150],
    ],
  ],
  [
    'Lachs mit Reis',
    'salmon with rice',
    [
      [13354, 150],
      [1066, 180],
    ],
  ],
  ['Weisser Fisch', 'a white fish fillet', [[13350, 160]]],
  ['Fischstäbchen', 'fish fingers', [[1169, 150]]],
  ['Crevetten', 'shrimps', [[14293, 120]]],
  [
    'Sushi',
    'sushi',
    [
      [1066, 180],
      [194, 80],
      [13466, 4],
    ],
  ],
  ['Thonsalat', 'tuna salad', [[1613, 200]]],
  // Bowls, asiatisch, orientalisch
  [
    'Lachs-Bowl',
    'a salmon bowl with rice, vegetables and egg',
    [
      [1066, 120],
      [13354, 130],
      [1070, 55],
      [1032, 60],
      [1127, 50],
      [364, 40],
      [354, 40],
      [1199, 15],
    ],
  ],
  [
    'Poke Bowl',
    'a poke bowl with raw fish and rice',
    [
      [1066, 180],
      [194, 100],
      [354, 50],
      [380, 50],
      [14160, 40],
      [13456, 10],
    ],
  ],
  [
    'Buddha Bowl',
    'a vegetarian buddha bowl with chickpeas and avocado',
    [
      [13396, 120],
      [1059, 80],
      [380, 60],
      [355, 50],
      [365, 40],
      [14055, 40],
    ],
  ],
  [
    'Bibimbap',
    'bibimbap korean rice bowl with egg',
    [
      [1066, 200],
      [13297, 80],
      [290, 55],
      [1025, 50],
      [355, 40],
      [466, 40],
    ],
  ],
  [
    'Curry mit Reis',
    'chicken curry with rice',
    [
      [1674, 250],
      [1066, 180],
    ],
  ],
  [
    'Gemüsecurry mit Reis',
    'vegetable curry with rice',
    [
      [14193, 200],
      [13458, 100],
      [1066, 180],
    ],
  ],
  [
    'Ramen',
    'a bowl of ramen noodle soup',
    [
      [1062, 200],
      [665, 350],
      [1070, 55],
      [1077, 60],
    ],
  ],
  ['Frühlingsrollen', 'spring rolls', [[14061, 150]]],
  ['Falafel', 'falafel', [[14066, 150]]],
  [
    'Falafel mit Hummus',
    'a plate of falafel with hummus and salad',
    [
      [14066, 120],
      [14055, 80],
      [1127, 40],
    ],
  ],
  [
    'Tofu mit Gemüse',
    'fried tofu with vegetables',
    [
      [14167, 130],
      [14193, 180],
    ],
  ],
  ['Chili con Carne', 'chili con carne', [[1648, 350]]],
  // Fast Food, Sandwiches
  ['Pizza Margherita', 'pizza margherita', [[1535, 350]]],
  ['Pizza Salami', 'pepperoni salami pizza', [[1538, 370]]],
  ['Pizza mit Gemüse', 'vegetable pizza', [[1540, 380]]],
  ['Flammkuchen', 'tarte flambee', [[1504, 250]]],
  ['Hamburger', 'a hamburger', [[14025, 180]]],
  ['Cheeseburger', 'a cheeseburger', [[14024, 200]]],
  [
    'Burger mit Pommes',
    'a burger with french fries',
    [
      [14024, 200],
      [10449, 130],
    ],
  ],
  ['Hotdog', 'a hot dog', [[1590, 160]]],
  ['Kebab', 'a doner kebab', [[1572, 350]]],
  ['Wrap', 'a tortilla wrap', [[1572, 280]]],
  [
    'Tacos',
    'tacos',
    [
      [13297, 100],
      [932, 50],
      [348, 40],
      [1193, 25],
    ],
  ],
  ['Schinken-Sandwich', 'a ham sandwich', [[1557, 180]]],
  ['Käse-Sandwich', 'a cheese sandwich', [[1559, 180]]],
  ['Mozzarella-Sandwich', 'a sandwich with mozzarella and tomato', [[1561, 200]]],
  ['Toast Hawaii / Croque', 'a grilled cheese sandwich', [[14056, 150]]],
  // Suppen
  ['Tomatensuppe', 'tomato soup', [[670, 300]]],
  ['Gemüsesuppe', 'vegetable soup', [[671, 350]]],
  [
    'Kürbissuppe',
    'pumpkin soup',
    [
      [1020, 250],
      [67, 30],
    ],
  ],
  [
    'Linsensuppe',
    'lentil soup',
    [
      [13386, 200],
      [664, 150],
    ],
  ],
  ['Linsen', 'cooked lentils', [[1060, 200]]],
  // Käsegerichte
  [
    'Fondue',
    'cheese fondue',
    [
      [797, 250],
      [842, 180],
    ],
  ],
  [
    'Raclette',
    'raclette melted cheese with potatoes',
    [
      [532, 180],
      [1057, 250],
      [491, 40],
    ],
  ],
  [
    'Käseplatte',
    'a cheese platter',
    [
      [1193, 60],
      [1197, 40],
    ],
  ],
  ['Quiche', 'a quiche', [[1542, 200]]],
  ['Käsewähe', 'a cheese tart', [[1543, 200]]],
  // Snacks und Süsses
  ['Mandeln', 'almonds', [[273, 30]]],
  ['Baumnüsse', 'walnuts', [[271, 30]]],
  ['Gemischte Nüsse', 'mixed nuts', [[1170, 30]]],
  ['Erdnüsse', 'peanuts', [[14238, 30]]],
  ['Trockenfleisch', 'dried meat slices', [[709, 40]]],
  ['Pommes Chips', 'potato chips', [[12982, 40]]],
  ['Popcorn', 'popcorn', [[424, 30]]],
  ['Milchschokolade', 'a milk chocolate bar', [[195, 25]]],
  ['Dunkle Schokolade', 'dark chocolate pieces', [[196, 25]]],
  ['Müesliriegel', 'a granola bar', [[13488, 25]]],
  ['Guetzli', 'cookies', [[14008, 30]]],
  ['Schokoladenkuchen', 'chocolate cake', [[14230, 90]]],
  ['Fruchtwähe', 'a fruit tart', [[14270, 150]]],
  ['Apfelkuchen', 'apple pie', [[1480, 150]]],
  ['Rüeblitorte', 'carrot cake', [[916, 100]]],
  ['Tiramisu', 'tiramisu', [[14023, 150]]],
  ['Muffin', 'a muffin', [[889, 80]]],
  ['Donut', 'a donut', [[14233, 60]]],
  ['Berliner', 'a jelly filled berliner doughnut', [[851, 70]]],
  ['Glace', 'ice cream', [[14206, 100]]],
  ['Schokoladenmousse', 'chocolate mousse', [[14302, 120]]],
  ['Pudding', 'a vanilla pudding', [[809, 150]]],
  // Getränke
  ['Kaffee', 'a cup of black coffee', [[994, 150]]],
  ['Cappuccino', 'a cappuccino', [[1121, 200]]],
  ['Latte macchiato', 'a latte macchiato in a glass', [[1184, 300]]],
  ['Tee', 'a cup of tea', [[803, 250]]],
  ['Orangensaft', 'a glass of orange juice', [[576, 250]]],
  ['Smoothie', 'a fruit smoothie', [[1123, 300]]],
  ['Milch', 'a glass of milk', [[61, 250]]],
  ['Kakao', 'a cup of hot chocolate', [[14220, 250]]],
  ['Cola', 'a glass of cola', [[498, 330]]],
  ['Bier', 'a glass of beer', [[816, 330]]],
  ['Rotwein', 'a glass of red wine', [[509, 120]]],
  ['Weisswein', 'a glass of white wine', [[511, 120]]],
  ['Wasser', 'a glass of water', [[47, 250]]],
];
