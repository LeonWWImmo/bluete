import { useState, type FormEvent } from 'react';
import { db } from '../../data/db';
import { LABEL_KEYS, parseNutritionLabel, type LabelKey } from '../../domain/nutritionLabel';
import { DRINK_KINDS, typicalValues, type ProductKind } from '../../domain/productKinds';
import { mapValues, type NutrientValues } from '../../domain/nutrients';
import { complete, DEFAULT_DRINK_ML, DEFAULT_GRAMS, type Product } from '../../domain/products';
import { similarFood } from '../../domain/similarFoods';
import { parseNumber } from '../../domain/numbers';
import { Segments } from '../../ui/controls';
import { Sheet } from '../../ui/Sheet';
import { TextScan } from '../../ui/TextScan';

/** Was man schon weiss: von der Datenbank oder aus einem früheren Eintrag. */
export type ProductStart = Pick<Product, 'code'> & Partial<Omit<Product, 'code'>>;

const LABELS: Record<LabelKey, string> = {
  kcal: 'Energie',
  fat: 'Fett',
  satFat: 'davon gesättigt',
  carbs: 'Kohlenhydrate',
  sugar: 'davon Zucker',
  fiber: 'Ballaststoffe',
  protein: 'Eiweiss',
  salt: 'Salz',
};
type Texts = Partial<Record<LabelKey, string>>;

const toTexts = (values: Partial<Record<LabelKey, number | null>> = {}): Texts =>
  Object.fromEntries(
    LABEL_KEYS.flatMap((key) =>
      values[key] == null
        ? []
        : [[key, values[key].toLocaleString('de-CH', { maximumFractionDigits: 2 })]],
    ),
  );

interface ProductFormProps {
  start: ProductStart;
  onSaved: (product: Product) => void;
  onClose: () => void;
}

/** Einmal erfassen, danach kennt die App den Strichcode. */
export function ProductForm({ start, onSaved, onClose }: ProductFormProps) {
  const [name, setName] = useState(start.name ?? '');
  const [isDrink, setIsDrink] = useState(start.drink ?? !start.foodId);
  const [kind, setKind] = useState<ProductKind | null>(null);
  const [texts, setTexts] = useState(() => toTexts(start.per100));
  const [showsValues, setShowsValues] = useState(Boolean(start.foodId));
  const [foundNothing, setFoundNothing] = useState(false);
  const unit = isDrink ? 'ml' : 'g';

  const typed = Object.fromEntries(
    LABEL_KEYS.map((key) => [key, parseNumber(texts[key] ?? '')]),
  ) as Record<LabelKey, number | null>;
  const typical = kind ? typicalValues(kind) : undefined;
  const kcal = typed.kcal ?? typical?.kcal ?? null;
  const isValid = name.trim() !== '' && kcal !== null;

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!isValid) return;
    const per100 = mapValues(
      (key) => (typed as Partial<NutrientValues>)[key] ?? (typical ?? start.per100)?.[key] ?? null,
    ) as NutrientValues;
    const similar = similarFood(name, [], per100);
    const product = complete({
      code: start.code,
      foodId: `ean:${start.code}`,
      name: name.trim(),
      grams: start.grams ?? (isDrink ? DEFAULT_DRINK_ML : DEFAULT_GRAMS),
      per100,
      own: true,
      ...(isDrink && { drink: true }),
      ...(similar !== undefined && { similar }),
    });
    await db.products.put(product);
    onSaved(product);
  };

  return (
    <Sheet label="Produkt erfassen" onClose={onClose}>
      <form className="product-form" onSubmit={(event) => void save(event)}>
        <h2>{start.foodId ? 'Werte anpassen' : 'Das kenne ich noch nicht'}</h2>
        {!start.foodId && <p className="hint">Einmal erfassen, danach klappt der Scan.</p>}
        <label className="text-field">
          Name
          <input
            type="text"
            autoComplete="off"
            placeholder={isDrink ? 'z. B. Eistee Pfirsich' : 'z. B. Müesliriegel'}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <Segments
          label="Art"
          options={[
            ['drink', 'Getränk'],
            ['food', 'Essen'],
          ]}
          value={isDrink ? 'drink' : 'food'}
          onChange={(next) => {
            setIsDrink(next === 'drink');
            setKind(null);
          }}
        />
        {isDrink && (
          <div className="chips" role="group" aria-label="Was ist es?">
            {DRINK_KINDS.map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={option === kind}
                onClick={() => {
                  setKind(option === kind ? null : option);
                  setTexts({});
                  setFoundNothing(false);
                }}
              >
                {option.label}
              </button>
            ))}
          </div>
        )}
        {kind && texts.kcal === undefined && (
          <p className="hint">Übliche Werte: {Math.round(kcal ?? 0)} kcal pro 100 ml.</p>
        )}
        <TextScan
          label="Nährwerttabelle fotografieren"
          onRead={(lines) => {
            const values = parseNutritionLabel(lines);
            const hasValues = Object.keys(values).length > 0;
            setFoundNothing(!hasValues);
            if (hasValues) setTexts(toTexts(values));
            setShowsValues(true);
          }}
        />
        {foundNothing && (
          <p className="error" role="alert">
            Auf dem Bild war keine Tabelle zu lesen. Tippe die Zahlen ab.
          </p>
        )}
        {showsValues ? (
          <fieldset className="label-values">
            <legend>Pro 100 {unit}</legend>
            {LABEL_KEYS.map((key) => (
              <label key={key}>
                {LABELS[key]}
                <span>
                  <input
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={texts[key] ?? ''}
                    onChange={(event) => setTexts({ ...texts, [key]: event.target.value })}
                  />
                  {key === 'kcal' ? 'kcal' : 'g'}
                </span>
              </label>
            ))}
          </fieldset>
        ) : (
          <button type="button" className="text-button" onClick={() => setShowsValues(true)}>
            Zahlen selbst eintippen
          </button>
        )}
        <button type="submit" className="button" disabled={!isValid}>
          Speichern
        </button>
      </form>
    </Sheet>
  );
}
