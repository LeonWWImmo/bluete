import { formatAmount } from '../../domain/amounts';
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db } from '../../data/db';
import { addToShopping, deleteRecipe, findRecipe, saveRecipe } from '../../data/repository';
import { shopName } from '../../domain/baking';
import { splitSteps } from '../../domain/cooking';
import { shareOf, sumItems } from '../../domain/meals';
import { NUTRIENTS } from '../../domain/nutrients';
import { itemsForServings, type Recipe } from '../../domain/recipes';
import { usePerson } from '../../hooks/usePerson';
import { goBack, navigate } from '../../router';
import { logMeal } from '../../services/logMeal';
import { Loading } from '../../ui/Loading';
import { BackButton } from '../../ui/controls';
import { CookMode } from '../../ui/CookMode';
import { IngredientList } from '../../ui/IngredientList';
import { formatNumber, formatPercent } from '../../ui/format';
import { Icon } from '../../ui/Icon';
import { PhotoImage } from '../../ui/PhotoImage';
import { Sheet } from '../../ui/Sheet';
import { showToast } from '../../ui/toastStore';
import { RecipeEditor, type EditorStart } from './RecipeEditor';

/** Adresse für ein neues Rezept: #/rezept/neu */
export const NEW_RECIPE = 'neu';
const SERVING_STEP = 0.5;
const TOP_NUTRIENTS = 4;

const toStart = ({ title, servings, items, extras = [], steps = '' }: Recipe): EditorStart => ({
  title,
  servings,
  steps,
  ingredients: [
    ...items.map((item, index) => ({ key: `z${index}`, item })),
    ...extras.map((text, index) => ({ key: `e${index}`, text, isExtra: true })),
  ],
});

function RecipeView({ recipe, onEdit }: { recipe: Recipe; onEdit: () => void }) {
  const { targets } = usePerson();
  const [eaten, setEaten] = useState(1);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isCooking, setIsCooking] = useState(false);
  const steps = splitSteps(recipe.steps ?? '');
  const photo = useLiveQuery(
    async () => (recipe.photoId ? await db.photos.get(recipe.photoId) : undefined),
    [recipe.photoId],
  );
  const portion = itemsForServings(recipe, eaten);
  const totals = sumItems(portion);
  const best = NUTRIENTS.map(({ key, label }) => ({
    key,
    label,
    share: shareOf(totals, targets, key),
  }))
    .sort((a, b) => b.share - a.share)
    .slice(0, TOP_NUTRIENTS);

  const eat = async () => {
    await logMeal(recipe.title, portion);
    navigate('heute');
  };
  const shop = async (missing: ReadonlySet<string>) => {
    const count = await addToShopping(
      recipe.items.flatMap((item, index) =>
        missing.has(`z${index}`)
          ? [{ label: shopName(item.name), note: `${formatAmount(item)}, ${recipe.title}` }]
          : [],
      ),
    );
    showToast({
      text: count > 0 ? `${count} auf der Einkaufsliste` : 'Steht alles schon auf der Liste',
      action: { label: 'Ansehen', run: () => navigate('einkauf') },
    });
  };

  return (
    <>
      <h1>{recipe.title}</h1>
      {steps.length > 0 && (
        <button type="button" className="button" onClick={() => setIsCooking(true)}>
          Los geht’s
        </button>
      )}
      <section className="portion-card">
        <div className="stepper">
          <span>
            <b>{eaten.toLocaleString('de-CH')}</b> {eaten <= 1 ? 'Portion' : 'Portionen'},{' '}
            {formatNumber(totals.kcal)} kcal
          </span>
          <button
            type="button"
            aria-label="Weniger"
            disabled={eaten <= SERVING_STEP}
            onClick={() => setEaten(eaten - SERVING_STEP)}
          >
            <Icon name="minus" />
          </button>
          <button
            type="button"
            aria-label="Mehr"
            disabled={eaten >= recipe.servings}
            onClick={() => setEaten(eaten + SERVING_STEP)}
          >
            <Icon name="plus" />
          </button>
        </div>
        <p>
          {Math.round(totals.protein)} g Eiweiss, {Math.round(totals.carbs)} g Kohlenhydrate,{' '}
          {Math.round(totals.fat)} g Fett
        </p>
        <p>
          Deckt {best.map(({ label, share }) => `${formatPercent(share)} ${label}`).join(', ')}.
        </p>
        <button type="button" className="button" onClick={() => void eat()}>
          Gegessen, eintragen
        </button>
      </section>

      <h2>
        Zutaten für {recipe.servings} {recipe.servings === 1 ? 'Portion' : 'Portionen'}
      </h2>
      <IngredientList
        lines={[
          ...recipe.items.map((item, index) => ({
            key: `z${index}`,
            name: item.name,
            amount: formatAmount(item),
          })),
          ...(recipe.extras ?? []).map((text) => ({ key: text, name: text })),
        ]}
        onShop={(missing) => void shop(missing)}
      />
      {steps.length > 0 && (
        <>
          <h2>Zubereitung</h2>
          <ol className="bake-steps">
            {steps.map((step, index) => (
              <li key={index}>{step}</li>
            ))}
          </ol>
        </>
      )}
      {photo && (
        <details>
          <summary>Screenshot ansehen</summary>
          <PhotoImage photo={photo} alt={`Vorlage von ${recipe.title}`} />
        </details>
      )}
      <div className="button-row">
        <button type="button" className="text-button" onClick={onEdit}>
          Bearbeiten
        </button>
        <button type="button" className="text-button danger" onClick={() => setConfirmDelete(true)}>
          <Icon name="trash" size={20} />
          Löschen
        </button>
      </div>
      {isCooking && (
        <CookMode
          title={recipe.title}
          steps={steps}
          onEat={() => void eat()}
          onClose={() => setIsCooking(false)}
        />
      )}
      {confirmDelete && (
        <Sheet label="Rezept löschen" onClose={() => setConfirmDelete(false)}>
          <h2>{recipe.title} löschen?</h2>
          <p className="hint">Schon eingetragene Mahlzeiten bleiben.</p>
          <button
            type="button"
            className="button"
            onClick={() => void deleteRecipe(recipe.id).then(goBack)}
          >
            Löschen
          </button>
          <button type="button" className="text-button" onClick={() => setConfirmDelete(false)}>
            Behalten
          </button>
        </Sheet>
      )}
    </>
  );
}

export function RecipeScreen({ id }: { id: string }) {
  const [isEditing, setIsEditing] = useState(false);
  const data = useLiveQuery(async () => ({ recipe: await findRecipe(id) }), [id]);
  if (!data) return <Loading className="screen recipe detail" />;
  const { recipe } = data;
  return (
    <main className="screen recipe detail">
      <header className="toolbar">
        <BackButton />
      </header>
      {!recipe && <p className="empty">Dieses Rezept gibt es nicht mehr.</p>}
      {recipe && !isEditing && <RecipeView recipe={recipe} onEdit={() => setIsEditing(true)} />}
      {recipe && isEditing && (
        <>
          <h1>Rezept bearbeiten</h1>
          <RecipeEditor
            start={toStart(recipe)}
            onSave={async (draft) => {
              await saveRecipe(draft, { id });
              setIsEditing(false);
            }}
          />
        </>
      )}
    </main>
  );
}
