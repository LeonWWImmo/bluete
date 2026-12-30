import { useState } from 'react';
import { saveRecipe } from '../../data/repository';
import { findFood, loadAllFoods, toMealItem } from '../../domain/foods';
import { linesOf, parseRecipe, type ParsedRecipe, type TextLine } from '../../domain/recipeText';
import { redirect } from '../../router';
import { toCompactJpeg } from '../../services/image';
import { BackButton } from '../../ui/controls';
import { TextScan } from '../../ui/TextScan';
import { RecipeEditor, type EditorStart } from './RecipeEditor';
import { MoreInfo } from '../../ui/MoreInfo';

const EMPTY: EditorStart = { title: '', servings: 2, ingredients: [], steps: '' };

const toStart = ({ title, servings, ingredients, steps }: ParsedRecipe): EditorStart => ({
  title,
  servings: servings ?? EMPTY.servings,
  steps,
  ingredients: ingredients.map(({ text, foodId, grams, isExtra }) => {
    const food = foodId === undefined ? undefined : findFood(foodId);
    return {
      key: crypto.randomUUID(),
      text,
      isExtra,
      grams,
      ...(food && { item: toMealItem(food, grams) }),
    };
  }),
});

/** Neues Rezept: aus einem Screenshot, aus eingefügtem Text oder von Hand. */
export function NewRecipeScreen() {
  const [start, setStart] = useState<EditorStart | null>(null);
  const [knowsServings, setKnowsServings] = useState(true);
  const [image, setImage] = useState<File | null>(null);
  const [text, setText] = useState('');
  const [message, setMessage] = useState('');

  const read = async (lines: TextLine[]) => {
    // Ein Teil der Zutaten steht in der grossen Liste, die erst jetzt gebraucht wird.
    await loadAllFoods().catch(() => undefined);
    const recipe = parseRecipe(lines);
    if (recipe.ingredients.length === 0) {
      setMessage(
        'Keine Zutaten gefunden. Auf dem Bild muss die Zutatenliste zu sehen sein. Du kannst den Text auch hier ergänzen.',
      );
      setText(lines.map((line) => line.text).join('\n'));
      return;
    }
    setKnowsServings(recipe.servings !== null);
    setStart(toStart(recipe));
  };

  if (start) {
    return (
      <main className="screen recipe detail">
        <header className="toolbar">
          <BackButton />
        </header>
        <h1>{start === EMPTY ? 'Neues Rezept' : 'Stimmt alles?'}</h1>
        {start !== EMPTY && (
          <p>
            Tippe auf eine Zutat, um sie zu ändern.
            {!knowsServings && ' Für wie viele Portionen es reicht, stand nicht dabei.'}
          </p>
        )}
        <RecipeEditor
          start={start}
          onSave={async (draft) => {
            const jpeg = image
              ? await toCompactJpeg(image)
                  .then((blob) => blob.arrayBuffer())
                  .catch(() => undefined)
              : undefined;
            redirect('rezept', await saveRecipe(draft, jpeg ? { photo: { jpeg } } : {}));
          }}
        />
      </main>
    );
  }

  return (
    <main className="screen recipe detail">
      <header className="toolbar">
        <BackButton />
      </header>
      <h1>Neues Rezept</h1>
      <TextScan
        label="Screenshot wählen"
        onRead={(lines, images) => {
          setImage(images[0] ?? null);
          void read(lines);
        }}
      />
      <form
        className="paste"
        onSubmit={(event) => {
          event.preventDefault();
          void read(linesOf(text));
        }}
      >
        <p role="status">{message}</p>
        <label className="text-field">
          Oder Text einfügen
          <textarea
            rows={7}
            placeholder={'Linsencurry\nFür 4 Personen\n250 g rote Linsen\n1 Dose Kokosmilch'}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        </label>
        {text.trim() && (
          <button type="submit" className="button">
            Zutaten lesen
          </button>
        )}
      </form>
      <button type="button" className="text-button" onClick={() => setStart(EMPTY)}>
        Von Hand eingeben
      </button>
      <MoreInfo
        notes={[
          {
            title: 'So geht es mit einem Screenshot',
            text: 'Mach auf Pinterest oder einer Webseite einen Screenshot, auf dem die Zutaten zu sehen sind. Bei langen Rezepten nimm mehrere Bilder auf einmal.',
          },
        ]}
      />
    </main>
  );
}
