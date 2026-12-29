import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { mealsOfDay } from '../data/repository';
import { dayKey, formatDate, formatWeekday, parseDay } from '../domain/days';
import { itemsWithoutValue, shareOf, sumItems, sumMeals, type Meal } from '../domain/meals';
import {
  mapValues,
  nutrientByKey,
  NUTRIENTS,
  type MacroKey,
  type NutrientKey,
  type NutrientTotals,
} from '../domain/nutrients';
import { hrefFor } from '../router';
import { Bloom, Heart } from '../ui/Bloom';
import { formatList, formatNumber, formatPercent } from '../ui/format';
import { Icon } from '../ui/Icon';

const MACROS: readonly [key: MacroKey, label: string][] = [
  ['protein', 'Eiweiss'],
  ['carbs', 'Kohlenh.'],
  ['fat', 'Fett'],
  ['fiber', 'Ballaststoffe'],
];
const LOW_SHARE = 0.7;

interface DayProps {
  meals: Meal[];
  totals: NutrientTotals;
  targets: NutrientTotals;
}

function DaySummary({ meals, totals, targets }: DayProps) {
  if (meals.length === 0) {
    return (
      <>
        <h2>Noch nichts eingetragen</h2>
        <p>Fotografiere dein Essen, dann geht die Blüte auf.</p>
      </>
    );
  }
  const open = Math.round(targets.kcal - totals.kcal);
  const lowest = NUTRIENTS.map(({ key, label }) => ({
    label,
    share: shareOf(totals, targets, key),
  }))
    .filter(({ share }) => share < LOW_SHARE)
    .sort((a, b) => a.share - b.share)
    .slice(0, 3)
    .map(({ label }) => label);
  return (
    <>
      <h2>
        {open >= 0
          ? `Noch ${formatNumber(open)} kcal offen`
          : `${formatNumber(-open)} kcal über dem Ziel`}
      </h2>
      <p>
        {lowest.length > 0
          ? `Am weitesten offen: ${formatList(lowest)}`
          : 'Alle zwölf Nährstoffe sind gut gedeckt'}
      </p>
    </>
  );
}

function NutrientDetail({
  nutrient,
  meals,
  totals,
  targets,
}: DayProps & { nutrient: NutrientKey }) {
  const { label, unit } = nutrientByKey(nutrient);
  const best = meals
    .map((meal) => ({ title: meal.title, amount: sumItems(meal.items)[nutrient] }))
    .sort((a, b) => b.amount - a.amount)
    .find(({ amount }) => amount > 0);
  const unknown = itemsWithoutValue(
    meals.flatMap((meal) => meal.items),
    nutrient,
  ).length;
  return (
    <>
      <h2>
        {label}, {formatPercent(shareOf(totals, targets, nutrient))}
      </h2>
      <p>
        {formatNumber(totals[nutrient])} von {formatNumber(targets[nutrient])} {unit}
        {best && `, am meisten aus ${best.title}`}
        {unknown > 0 && `. Bei ${unknown} ${unknown === 1 ? 'Zutat' : 'Zutaten'} fehlt der Wert`}
      </p>
    </>
  );
}

function OpenMeals({ meals }: { meals: Meal[] }) {
  const waiting = meals.filter((meal) => meal.status === 'waiting');
  const review = meals.filter((meal) => meal.status === 'review');
  const [next] = [...review, ...waiting];
  if (!next) return null;
  const count = review.length || waiting.length;
  return (
    <a className="notice" href={hrefFor('mahlzeit', next.id)}>
      <Icon name={review.length > 0 ? 'check' : 'cloud'} size={24} />
      <span>
        <b>
          {count} {count === 1 ? 'Mahlzeit' : 'Mahlzeiten'}{' '}
          {review.length > 0 ? 'kurz prüfen' : count === 1 ? 'wartet' : 'warten'}
        </b>
        {review.length > 0
          ? 'Stimmen Zutaten und Mengen?'
          : 'Zählt mit, sobald sie ausgewertet ist'}
      </span>
      <Icon name="forward" size={18} />
    </a>
  );
}

export function TodayScreen({ day, targets }: { day: string; targets: NutrientTotals }) {
  const [selected, setSelected] = useState<NutrientKey | null>(null);
  const meals = useLiveQuery(() => mealsOfDay(day), [day]);
  if (!meals) return <main className="screen today" />;

  const totals = sumMeals(meals);
  const shares = mapValues((key) => shareOf(totals, targets, key));
  const date = parseDay(day);
  const isToday = day === dayKey(new Date());

  return (
    <main className="screen today">
      <header className="screen-header">
        <h1>{isToday ? 'Heute' : formatWeekday(date)}</h1>
        <span>{isToday ? `${formatWeekday(date)}, ${formatDate(date)}` : formatDate(date)}</span>
      </header>
      <svg className="today-bloom" viewBox="0 0 390 392" aria-label="Tagesblüte">
        <g transform="translate(195 196)">
          <Bloom
            key={day}
            shares={shares}
            radius={164}
            outline
            animate
            labels={{}}
            selected={selected}
            onSelect={(key) => setSelected(key === selected ? null : key)}
          >
            <Heart
              progress={shares.kcal}
              value={formatPercent(selected ? shares[selected] : shares.kcal)}
              caption={selected ?? 'Energie'}
            />
          </Bloom>
        </g>
      </svg>
      <section className="today-text" aria-live="polite">
        {selected ? (
          <NutrientDetail nutrient={selected} meals={meals} totals={totals} targets={targets} />
        ) : (
          <DaySummary meals={meals} totals={totals} targets={targets} />
        )}
      </section>
      <dl className="macros">
        {MACROS.map(([key, label]) => (
          <div key={key}>
            <dt>{label}</dt>
            <dd>
              <b>{Math.round(totals[key])}</b> / {targets[key]} g
            </dd>
            <progress value={Math.min(1, shares[key])} aria-label={label} />
          </div>
        ))}
      </dl>
      <OpenMeals meals={meals} />
    </main>
  );
}
