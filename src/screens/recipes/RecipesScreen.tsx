import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../data/db';
import { allRecipes } from '../../data/repository';
import type { BakeOffer } from '../../domain/baking';
import { kcalPerServing, type Recipe } from '../../domain/recipes';
import { useBakeOffers } from '../../hooks/useBakeOffers';
import { useRemembered } from '../../hooks/useRemembered';
import { useSavedBakes } from '../../hooks/useSavedBakes';
import { useScrollMemory } from '../../hooks/useScrollMemory';
import { hrefFor } from '../../router';
import { Board } from '../../ui/Board';
import { BackButton } from '../../ui/controls';
import { formatNumber } from '../../ui/format';
import { Icon } from '../../ui/Icon';
import { PhotoImage } from '../../ui/PhotoImage';
import { BakeCard, bakeCardHeight } from '../baking/BakeBoard';
import { NEW_RECIPE } from './RecipeScreen';

function RecipePicture({ recipe: { photoId, title } }: { recipe: Recipe }) {
  const photo = useRemembered(`bild ${photoId ?? ''}`, async () =>
    photoId ? await db.photos.get(photoId) : undefined,
  );
  return photo ? <PhotoImage photo={photo} alt="" /> : title.slice(0, 1).toUpperCase();
}

const describe = (recipe: Recipe) =>
  `${recipe.servings} ${recipe.servings === 1 ? 'Portion' : 'Portionen'}`;

/** Zeile in der Suche. */
export function RecipeRow({ recipe }: { recipe: Recipe }) {
  return (
    <a className="meal-row" href={hrefFor('rezept', recipe.id)}>
      <span className="thumbnail">
        <RecipePicture recipe={recipe} />
      </span>
      <span>
        <b>{recipe.title}</b>
        {describe(recipe)}
      </span>
      <strong>{formatNumber(kcalPerServing(recipe))} kcal</strong>
    </a>
  );
}

/** Mit Bild hochkant wie auf Pinterest, ohne Bild flach. */
const PHOTO_HEIGHT = 1.3;
const PLAIN_HEIGHT = 0.75;
const TEXT_HEIGHT = 0.42;
const recipeHeight = ({ photoId }: Recipe) => (photoId ? PHOTO_HEIGHT : PLAIN_HEIGHT);

function RecipeCard({ recipe }: { recipe: Recipe }) {
  return (
    <article className="pin">
      <a href={hrefFor('rezept', recipe.id)}>
        <span className="bake-picture" style={{ aspectRatio: 1 / recipeHeight(recipe) }}>
          <RecipePicture recipe={recipe} />
        </span>
        <b>{recipe.title}</b>
        <small>{formatNumber(kcalPerServing(recipe))} kcal pro Portion</small>
      </a>
    </article>
  );
}

type Pin = { recipe: Recipe } | { offer: BakeOffer };

/** Eigene Rezepte und Backideen mit Herz auf einer Pinnwand. */
export function RecipesScreen() {
  const recipes = useLiveQuery(allRecipes);
  const saved = useSavedBakes();
  const offers = useBakeOffers();
  const scroll = useScrollMemory('rezepte');
  const pins: Pin[] = [
    ...(recipes ?? []).map((recipe) => ({ recipe })),
    ...saved.flatMap((id) => {
      const offer = offers.find(({ bake }) => bake.id === id);
      return offer ? [{ offer }] : [];
    }),
  ];
  return (
    <main className="screen recipe detail" ref={scroll}>
      <header className="toolbar">
        <BackButton />
        <a className="surprise" href={hrefFor('backen')}>
          <Icon name="oven" size={20} />
          Backideen
        </a>
      </header>
      <h1>Deine Rezepte</h1>
      <a className="button" href={hrefFor('rezept', NEW_RECIPE)}>
        <span>
          <Icon name="plus" />
          Neues Rezept
        </span>
      </a>
      {recipes && pins.length === 0 && (
        <p className="empty">
          Noch leer. Speichere einen Screenshot von Pinterest oder gib einer Backidee ein Herz.
        </p>
      )}
      <Board
        label="Deine Rezepte"
        items={pins}
        keyOf={(pin) => ('recipe' in pin ? pin.recipe.id : pin.offer.bake.id)}
        heightOf={(pin) =>
          'recipe' in pin
            ? recipeHeight(pin.recipe) + TEXT_HEIGHT
            : bakeCardHeight(pin.offer.bake.id)
        }
      >
        {(pin) =>
          'recipe' in pin ? (
            <RecipeCard recipe={pin.recipe} />
          ) : (
            <BakeCard offer={pin.offer} isSaved />
          )
        }
      </Board>
    </main>
  );
}
