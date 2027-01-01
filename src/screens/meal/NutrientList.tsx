import type { CSSProperties } from 'react';
import { findFood, splitName } from '../../domain/foods';
import { itemsWithoutValue, shareOf, type MealItem } from '../../domain/meals';
import { NUTRIENTS, type NutrientKey, type NutrientTotals } from '../../domain/nutrients';
import { PETAL_COLORS } from '../../ui/bloomGeometry';
import { formatPercent } from '../../ui/format';

const GROUPS = [
  ['mineral', 'Mineralstoffe'],
  ['vitamin', 'Vitamine'],
] as const;

/** Wie viel vom Tagesbedarf eine Mahlzeit deckt, das Meiste zuerst. */
export function NutrientList({
  items,
  totals,
  targets,
}: {
  items: readonly MealItem[];
  totals: NutrientTotals;
  targets: NutrientTotals;
}) {
  const isUnknown = (key: NutrientKey) => itemsWithoutValue(items, key).length === items.length;
  return (
    <section className="nutrient-list" aria-label="Deckt vom Tagesbedarf">
      {GROUPS.map(([group, title]) => (
        <div key={group}>
          <h2>{title}</h2>
          <ul>
            {NUTRIENTS.filter((nutrient) => nutrient.group === group)
              .map(({ key, label }) => ({ key, label, share: shareOf(totals, targets, key) }))
              .sort((a, b) => b.share - a.share)
              .map(({ key, label, share }) => (
                <li key={key} style={{ '--bar': PETAL_COLORS[key][1] } as CSSProperties}>
                  <span>{label}</span>
                  <b>{isUnknown(key) ? 'unbekannt' : formatPercent(share)}</b>
                  <progress value={Math.min(1, share)} aria-label={label} />
                </li>
              ))}
          </ul>
        </div>
      ))}
      <EstimateNote items={items} />
    </section>
  );
}

/** Sagt ehrlich, was nicht von der Packung stammt. */
export function EstimateNote({ items }: { items: readonly MealItem[] }) {
  const names = new Set(
    items.flatMap(({ similar }) => {
      const food = similar === undefined ? undefined : findFood(similar);
      return food ? [splitName(food.name).name] : [];
    }),
  );
  if (names.size === 0) return null;
  return (
    <p className="hint">
      Vitamine und Mineralstoffe stehen selten auf Packungen. Geschätzt nach:{' '}
      {[...names].join('; ')}.
    </p>
  );
}
