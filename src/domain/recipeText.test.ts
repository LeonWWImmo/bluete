import { beforeAll, expect, it } from 'vitest';
import { findFood, loadAllFoods } from './foods';
import { INGREDIENT_WORDS } from './ingredientWords';
import { linesOf, parseIngredient, parseRecipe } from './recipeText';

beforeAll(() => loadAllFoods());

const read = (line: string) => {
  const parsed = parseIngredient(line);
  return [
    parsed?.foodId === undefined ? null : findFood(parsed.foodId)?.name.split(',')[0],
    parsed?.grams,
  ];
};

it('kennt jedes hinterlegte Lebensmittel', () => {
  const ids = INGREDIENT_WORDS.flatMap(({ foodId, cooked }) => [foodId, cooked]);
  const missing = ids.filter((id) => id !== undefined && !findFood(id));
  expect(missing).toEqual([]);
});

it.each<[string, string | null, number | undefined]>([
  ['200 g Mehl', 'Weizenmehl', 200],
  ['• 1,5 dl Milch', 'Milch (Durchschnitt)', 155],
  ['2 EL Olivenöl', 'Olivenöl', 28],
  ['½ TL Salz', 'Kochsalz mit Jod', 3],
  ['1 1/2 cups all-purpose flour', 'Weizenmehl', 198],
  ['1½ cups rolled oats', 'Haferflocken', 137],
  ['3 cloves garlic, minced', 'Knoblauch', 12],
  ['2 Knoblauchzehen', 'Knoblauch', 8],
  ['1 can (15 oz) chickpeas, drained', 'Kichererbse', 425],
  ['1 Dose Kichererbsen', 'Kichererbse', 250],
  ['1 cup (200g) sugar', 'Zucker', 200],
  ['2 grosse Eier', 'Hühnerei', 110],
  ['1 grosse Zwiebel, fein gehackt', 'Zwiebel', 100],
  ['Saft einer Zitrone', 'Zitronensaft', 5],
  ['1 Zitrone, Saft davon', 'Zitronensaft', 35],
  ['400 ml Kokosmilch', 'Kokosnussmilch', 400],
  ['2 tbsp peanut butter', 'Erdnussbutter', 32],
  ['Butter 50 g', 'Vorzugsbutter', 50],
  ['1 lb ground beef', 'Rind', 454],
  ['250 g Kirschtomaten', 'Tomate', 250],
  ['1-2 Karotten', 'Karotte', 120],
  ['100g Feta', 'Feta 45 % Fett in der Trockenmasse', 100],
  ['1 Bund Petersilie', 'Petersilie', 25],
  ['etwas Olivenöl', 'Olivenöl', 5],
  ['300 g Urdinkelmehl', 'Weizenmehl', 300],
  ['2 red bell peppers, sliced', 'Peperoni', 320],
  ['Eine Prise Zimt', 'Zimt', 1],
  ['200 g / 7 oz spaghetti', 'Teigwaren ohne Ei', 200],
  ['150 g Schweinefleisch', 'Schwein', 150],
])('%s', (line, name, grams) => {
  expect(read(line)).toEqual([name, grams]);
});

it('zeigt Gewürze, ohne Nährwerte zu erfinden', () => {
  expect(parseIngredient('1 TL Kreuzkümmel')).toMatchObject({ isExtra: true });
  expect(parseIngredient('1 tsp vanilla extract')).toMatchObject({ isExtra: true });
});

it('lässt Unbekanntes offen, statt zu raten', () => {
  expect(parseIngredient('200 g Zauberpulver')).toEqual({
    text: '200 g Zauberpulver',
    grams: 200,
    isExtra: false,
  });
  expect(parseIngredient('Alles gut verrühren')).toBeNull();
});

it('liest ein deutsches Rezept', () => {
  const recipe = parseRecipe(
    linesOf(`9:41
CREMIGES LINSEN-CURRY
Für 4 Personen
25 Min.
Zutaten
250 g rote Linsen
1 Dose Kokosmilch
2 Karotten
1 Zwiebel
1 EL Currypulver
Salz und Pfeffer
Zubereitung
1. Zwiebel andünsten.
2. Alles 20 Minuten köcheln lassen.
Merken`),
  );
  expect(recipe.title).toBe('Cremiges Linsen-Curry');
  expect(recipe.servings).toBe(4);
  expect(recipe.ingredients.map(({ foodId, grams }) => [foodId, grams])).toEqual([
    ['bls:H730000', 250],
    [13458, 400],
    [355, 160],
    [368, 100],
    [undefined, undefined],
    [762, 5],
    [undefined, undefined],
  ]);
  expect(recipe.steps).toContain('andünsten');
  expect(recipe.steps).not.toContain('Merken');
});

it('liest ein englisches Rezept ohne Überschrift und lässt Nährwerte weg', () => {
  const recipe = parseRecipe([
    { text: 'www.example.com', height: 20 },
    { text: 'High Protein', height: 60 },
    { text: 'Overnight Oats', height: 58 },
    { text: '1/2 cup oats', height: 24 },
    { text: '3/4 cup greek yogurt', height: 24 },
    { text: '1 tbsp chia seeds', height: 24 },
    { text: '1 banana', height: 24 },
    { text: '420 kcal | 32 g protein', height: 24 },
  ]);
  expect(recipe.title).toBe('High Protein Overnight Oats');
  expect(recipe.ingredients.map(({ grams }) => grams)).toEqual([46, 185, undefined, 115]);
});

it('versteht, was die Texterkennung aus Aufzählungspunkten und Brüchen macht', () => {
  const { title, ingredients } = parseRecipe([
    { text: 'Pasta mit Poulet und', height: 67 },
    { text: 'Peperoni', height: 83 },
    { text: 'Zutaten', height: 50 },
    { text: 'e 3 Knoblauchzehen' },
    { text: 'e 1 EL Currypulver' },
    { text: 'oe 2 EL Olivenöl' },
    { text: 'e %TL Salz' },
  ]);
  expect(title).toBe('Pasta mit Poulet und Peperoni');
  expect(ingredients.map(({ text }) => text)).toEqual([
    '3 Knoblauchzehen',
    '1 EL Currypulver',
    '2 EL Olivenöl',
    '1/2 TL Salz',
  ]);
  expect(ingredients.map(({ grams }) => grams)).toEqual([12, undefined, 28, 3]);
});

it('fügt getrennte Mengen und umgebrochene Zeilen zusammen', () => {
  const recipe = parseRecipe(
    linesOf('Zutaten\n200 g\nMehl\n1 Dose gehackte Tomaten,\nmit dem Saft\n2 Eier'),
  );
  expect(recipe.ingredients.map(({ foodId, grams }) => [foodId, grams])).toEqual([
    [205, 200],
    [637, 400],
    [290, 110],
  ]);
});

it('setzt umgebrochene Sätze der Zubereitung wieder zusammen', () => {
  const text = 'Zutaten\n200 g Reis\nZubereitung\n1. Reis 20 Minuten\nkochen.\n2. Servieren';
  expect(parseRecipe(linesOf(text)).steps).toBe('1. Reis 20 Minuten kochen.\n2. Servieren');
});
