import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../data/db';
import { allRecipes } from '../../data/repository';
import { kcalPerServing, type Recipe } from '../../domain/recipes';
import { hrefFor } from '../../router';
import { BackButton } from '../../ui/controls';
import { formatNumber } from '../../ui/format';
import { Icon } from '../../ui/Icon';
import { PhotoImage } from '../../ui/PhotoImage';
import { NEW_RECIPE } from './RecipeScreen';

export function RecipeRow({ recipe }: { recipe: Recipe }) {
  const { id, title, photoId, servings } = recipe;
  const photo = useLiveQuery(
    async () => (photoId ? await db.photos.get(photoId) : undefined),
    [photoId],
  );
  return (
    <a className="meal-row" href={hrefFor('rezept', id)}>
      <span className="thumbnail">
        {photo ? <PhotoImage photo={photo} alt="" /> : title.slice(0, 1).toUpperCase()}
      </span>
      <span>
        <b>{title}</b>
        {servings} {servings === 1 ? 'Portion' : 'Portionen'}
      </span>
      <strong>{formatNumber(kcalPerServing(recipe))} kcal</strong>
    </a>
  );
}

export function RecipesScreen() {
  const recipes = useLiveQuery(allRecipes);
  return (
    <main className="screen recipe detail">
      <header className="toolbar">
        <BackButton />
      </header>
      <h1>Deine Rezepte</h1>
      <a className="button" href={hrefFor('rezept', NEW_RECIPE)}>
        <span>
          <Icon name="plus" />
          Neues Rezept
        </span>
      </a>
      {recipes?.length === 0 && (
        <p className="empty">
          Noch keine. Ein Screenshot von Pinterest genügt, die App liest die Zutaten heraus.
        </p>
      )}
      <div className="recipe-list">
        {recipes?.map((recipe) => (
          <RecipeRow key={recipe.id} recipe={recipe} />
        ))}
      </div>
    </main>
  );
}
