import type { CSSProperties } from 'react';
import { shareOf } from '../../domain/meals';
import { NUTRIENTS, type NutrientTotals } from '../../domain/nutrients';
import { PETAL_COLORS } from '../../ui/bloomGeometry';
import { formatPercent } from '../../ui/format';

const GROUPS = [
  ['mineral', 'Mineralstoffe'],
  ['vitamin', 'Vitamine'],
] as const;

/** Wie viel vom Tagesbedarf eine Mahlzeit deckt, das Meiste zuerst. */
export function NutrientList({
  totals,
  targets,
}: {
  totals: NutrientTotals;
  targets: NutrientTotals;
}) {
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
                  <b>{formatPercent(share)}</b>
                  <progress value={Math.min(1, share)} aria-label={label} />
                </li>
              ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
