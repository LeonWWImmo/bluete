import { formatAmount, unitOf } from '../../domain/amounts';
import { useState, type FormEvent } from 'react';
import type { RecipeDraft } from '../../data/repository';
import { sumItems, type MealItem } from '../../domain/meals';
import { kcalPerServing, MAX_SERVINGS } from '../../domain/recipes';
import { GramsInput } from '../../ui/controls';
import { FoodPicker } from '../../ui/FoodPicker';
import { formatNumber } from '../../ui/format';
import { HandPortions } from '../../ui/HandPortions';
import { Icon } from '../../ui/Icon';
import { Sheet } from '../../ui/Sheet';

/** Eine Zutat beim Bearbeiten. Ohne `item` ist sie noch keinem Lebensmittel zugeordnet. */
export interface DraftIngredient {
  key: string;
  /** Zeile aus dem Rezept, damit sich die Zuordnung prüfen lässt. */
  text?: string;
  item?: MealItem;
  /** Ohne Nährwerte, etwa Pfeffer. */
  isExtra?: boolean;
  /** Menge aus dem Text, falls das Lebensmittel noch fehlt. */
  grams?: number;
}

export interface EditorStart {
  title: string;
  servings: number;
  ingredients: DraftIngredient[];
  steps: string;
}

interface IngredientSheetProps {
  ingredient: DraftIngredient & { item: MealItem };
  onChange: (item: MealItem) => void;
  onReplace: () => void;
  onRemove: () => void;
  onClose: () => void;
}

function IngredientSheet(props: IngredientSheetProps) {
  const { ingredient, onChange, onReplace, onRemove, onClose } = props;
  const { item, text } = ingredient;
  const setGrams = (grams: number) => onChange({ ...item, grams });
  return (
    <Sheet label={item.name} onClose={onClose}>
      <h2>{item.name}</h2>
      {text && <p className="hint">Im Rezept: {text}</p>}
      <GramsInput grams={item.grams} unit={unitOf(item)} onChange={setGrams} />
      <HandPortions item={item} onChange={setGrams} />
      <p className="hint">{formatNumber(sumItems([item]).kcal)} kcal im ganzen Rezept</p>
      <button type="button" className="button" onClick={onClose}>
        Fertig
      </button>
      <button type="button" className="text-button" onClick={onReplace}>
        <Icon name="switch" size={20} />
        Anderes Lebensmittel
      </button>
      <button type="button" className="text-button danger" onClick={onRemove}>
        <Icon name="trash" size={20} />
        Zutat entfernen
      </button>
    </Sheet>
  );
}

interface RecipeEditorProps {
  start: EditorStart;
  onSave: (draft: RecipeDraft) => Promise<void>;
}

type Open = { key: string; mode: 'menge' | 'suche' } | { key: null; mode: 'suche' } | null;

export function RecipeEditor({ start, onSave }: RecipeEditorProps) {
  const [title, setTitle] = useState(start.title);
  const [servings, setServings] = useState(start.servings);
  const [ingredients, setIngredients] = useState(start.ingredients);
  const [steps, setSteps] = useState(start.steps);
  const [open, setOpen] = useState<Open>(null);
  const [error, setError] = useState('');

  const items = ingredients.flatMap(({ item }) => (item ? [item] : []));
  const missing = ingredients.filter(({ item, isExtra }) => !item && !isExtra).length;
  const opened = open?.key ? ingredients.find(({ key }) => key === open.key) : undefined;
  const update = (key: string, changes: Partial<DraftIngredient>) =>
    setIngredients((current) =>
      current.map((entry) => (entry.key === key ? { ...entry, ...changes } : entry)),
    );
  const remove = (key: string) => {
    setIngredients((current) => current.filter((entry) => entry.key !== key));
    setOpen(null);
  };

  const choose = (item: MealItem) => {
    if (opened) {
      const grams = opened.item?.grams ?? opened.grams ?? item.grams;
      update(opened.key, { item: { ...item, grams }, isExtra: false });
      setOpen({ key: opened.key, mode: 'menge' });
      return;
    }
    const key = crypto.randomUUID();
    setIngredients((current) => [...current, { key, item }]);
    setOpen({ key, mode: 'menge' });
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return setError('Gib dem Rezept einen Namen.');
    if (items.length === 0) return setError('Es braucht mindestens eine Zutat mit Nährwerten.');
    const extras = ingredients.flatMap(({ item, text }) => (!item && text ? [text] : []));
    await onSave({
      title: title.trim(),
      servings,
      items,
      ...(extras.length > 0 && { extras }),
      ...(steps.trim() && { steps: steps.trim() }),
    });
  };

  return (
    <form className="recipe-editor" noValidate onSubmit={(event) => void save(event)}>
      <label className="text-field">
        Name
        <input type="text" value={title} onChange={(event) => setTitle(event.target.value)} />
      </label>
      <div className="stepper">
        <span>
          Reicht für <b>{servings}</b> {servings === 1 ? 'Portion' : 'Portionen'}
        </span>
        <button
          type="button"
          aria-label="Weniger Portionen"
          disabled={servings <= 1}
          onClick={() => setServings(servings - 1)}
        >
          <Icon name="minus" />
        </button>
        <button
          type="button"
          aria-label="Mehr Portionen"
          disabled={servings >= MAX_SERVINGS}
          onClick={() => setServings(servings + 1)}
        >
          <Icon name="plus" />
        </button>
      </div>

      <h2>Zutaten</h2>
      {missing > 0 && (
        <p className="missing" role="status">
          {missing === 1 ? 'Eine Zutat ist' : `${missing} Zutaten sind`} noch nicht zugeordnet und
          zählen nicht mit.
        </p>
      )}
      <ul className="draft-ingredients">
        {ingredients.map(({ key, text, item, isExtra }) => (
          <li key={key} data-missing={(!item && !isExtra) || undefined}>
            <button type="button" onClick={() => setOpen({ key, mode: item ? 'menge' : 'suche' })}>
              <span>
                <b>{item?.name ?? text}</b>
                {item ? text : isExtra ? 'ohne Nährwerte' : 'Lebensmittel wählen'}
              </span>
              {item && <span>{formatAmount(item)}</span>}
            </button>
            {!item && (
              <button
                type="button"
                className="entry-delete"
                aria-label={`${text} entfernen`}
                onClick={() => remove(key)}
              >
                <Icon name="trash" size={20} />
              </button>
            )}
          </li>
        ))}
      </ul>
      <button
        type="button"
        className="text-button"
        onClick={() => setOpen({ key: null, mode: 'suche' })}
      >
        <Icon name="plus" size={20} />
        Zutat ergänzen
      </button>

      <label className="text-field">
        Zubereitung
        <textarea rows={6} value={steps} onChange={(event) => setSteps(event.target.value)} />
      </label>
      <div className="save-bar">
        <p role="alert">
          {error ||
            (items.length > 0 &&
              `${formatNumber(kcalPerServing({ items, servings }))} kcal pro Portion`)}
        </p>
        <button type="submit" className="button">
          Rezept speichern
        </button>
      </div>

      {open?.mode === 'menge' && opened?.item && (
        <IngredientSheet
          ingredient={{ ...opened, item: opened.item }}
          onChange={(item) => update(opened.key, { item })}
          onReplace={() => setOpen({ key: opened.key, mode: 'suche' })}
          onRemove={() => remove(opened.key)}
          onClose={() => setOpen(null)}
        />
      )}
      {open?.mode === 'suche' && (
        <FoodPicker
          title={opened?.text ?? 'Zutat ergänzen'}
          onChoose={choose}
          onClose={() => setOpen(null)}
        />
      )}
    </form>
  );
}
