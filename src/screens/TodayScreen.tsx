import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { backupStatus } from '../data/backupStatus';
import { allSupplements, mealsOfDay } from '../data/repository';
import { neutralNote } from '../domain/conditions';
import { dayKey, formatDate, formatWeekday, parseDay } from '../domain/days';
import {
  addTotals,
  itemsWithoutValue,
  shareOf,
  sumItems,
  sumMeals,
  type Meal,
} from '../domain/meals';
import {
  mapValues,
  VALUE_INFO,
  NUTRIENTS,
  type MacroKey,
  type NutrientKey,
  type NutrientTotals,
} from '../domain/nutrients';
import { supplementTotals } from '../domain/supplements';
import { usePerson } from '../hooks/usePerson';
import { hasBirthday } from '../domain/needs';
import { useRemembered } from '../hooks/useRemembered';
import { hrefFor } from '../router';
import { Loading } from '../ui/Loading';
import { Bloom, Heart } from '../ui/Bloom';
import { formatList, formatNumber, formatPercent } from '../ui/format';
import { Icon } from '../ui/Icon';
import { WidgetSync } from '../ui/WidgetSync';
import { GardenNews } from './garden/GardenNews';
import { DrinkSection } from './today/DrinkSection';
import { ProteinSection } from './today/ProteinSection';
import { SuggestionSection } from './today/SuggestionSection';

const MACROS: readonly [key: MacroKey, label: string][] = [
  ['protein', 'Eiweiss'],
  ['carbs', 'Kohlenh.'],
  ['fat', 'Fett'],
  ['fiber', 'Ballastst.'],
];
const LOW_SHARE = 0.7;

/** Vitamin D kommt vor allem von der Sonne. Es wäre sonst jeden Tag die erste Lücke. */
const NOT_FROM_FOOD: readonly NutrientKey[] = ['D'];

interface DayProps {
  meals: Meal[];
  totals: NutrientTotals;
  targets: NutrientTotals;
}

/** Eiweiss, Kohlenhydrate, Fett und Ballaststoffe in vier schmalen Spalten. */
function MacroBars({ totals, targets }: Pick<DayProps, 'totals' | 'targets'>) {
  return (
    <ul className="macros">
      {MACROS.map(([key, label]) => (
        <li key={key}>
          <span>{label}</span>
          <progress value={Math.min(1, shareOf(totals, targets, key))} aria-label={label} />
          <span>
            <b>{Math.round(totals[key])}</b> / {targets[key]} g
          </span>
        </li>
      ))}
    </ul>
  );
}

function DaySummary({ meals, totals, targets }: DayProps) {
  const { neutral } = usePerson().rules;
  if (meals.length === 0) {
    return (
      <>
        <h2>Noch nichts eingetragen</h2>
        <MacroBars totals={totals} targets={targets} />
        <p>Fotografiere dein Essen, dann geht die Blüte auf.</p>
      </>
    );
  }
  const open = Math.round(targets.kcal - totals.kcal);
  const lowest = NUTRIENTS.filter(
    ({ key }) => !NOT_FROM_FOOD.includes(key) && !neutral.includes(key),
  )
    .map(({ key, label }) => ({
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
      <MacroBars totals={totals} targets={targets} />
      <p>
        {lowest.length > 0
          ? `Am weitesten offen: ${formatList(lowest)}`
          : 'Alle Nährstoffe aus dem Essen sind gut gedeckt'}
      </p>
    </>
  );
}

function NutrientDetail({
  nutrient,
  meals,
  totals,
  targets,
  fromSupplements,
}: DayProps & { nutrient: NutrientKey; fromSupplements: number }) {
  const { label, unit } = VALUE_INFO[nutrient];
  const isNeutral = usePerson().rules.neutral.includes(nutrient);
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
        {fromSupplements > 0 && `, davon ${formatNumber(fromSupplements)} ${unit} aus Präparaten`}
        {best && `, am meisten aus ${best.title}`}
        {unknown > 0 && `. Bei ${unknown} ${unknown === 1 ? 'Zutat' : 'Zutaten'} fehlt der Wert`}
        {nutrient === 'D' && '. Im Sommer bildet die Haut das meiste selbst'}
        {isNeutral && `. ${neutralNote(nutrient)}`}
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
          : 'Zählt mit, sobald das Produkt nachgeschlagen ist'}
      </span>
      <Icon name="forward" size={18} />
    </a>
  );
}

/** Frühere Profile kennen nur das Geburtsjahr, das Alter ist dann ungenau. */
function BirthdayReminder() {
  const { profile } = usePerson();
  if (hasBirthday(profile)) return null;
  return (
    <a className="notice" href={hrefFor('bedarf')}>
      <Icon name="person" size={24} />
      <span>
        <b>Wann hast du Geburtstag?</b>
        Damit Alter und Bedarf stimmen
      </span>
      <Icon name="forward" size={18} />
    </a>
  );
}

/** Die Daten gibt es nur auf diesem Handy. Geht es verloren, hilft nur eine Sicherung. */
function BackupReminder() {
  const status = useLiveQuery(() => backupStatus());
  if (!status?.isDue) return null;
  return (
    <a className="notice" href={hrefFor('sicherung')}>
      <Icon name="cloud" size={24} />
      <span>
        <b>Zeit für eine Sicherung</b>
        {status.last === null
          ? 'Deine Einträge gibt es nur auf diesem Handy'
          : 'Die letzte ist mehr als zwei Wochen her'}
      </span>
      <Icon name="forward" size={18} />
    </a>
  );
}

export function TodayScreen({ day }: { day: string }) {
  const { targets } = usePerson();
  const [selected, setSelected] = useState<NutrientKey | null>(null);
  const meals = useRemembered(`tag ${day}`, () => mealsOfDay(day));
  const supplements = useRemembered('präparate', allSupplements);
  if (!meals || !supplements) return <Loading className="screen today" />;

  const supplemented = supplementTotals(supplements, day);
  const totals = addTotals(sumMeals(meals), supplemented);
  const shares = mapValues((key) => shareOf(totals, targets, key));
  const date = parseDay(day);
  const isToday = day === dayKey(new Date());

  return (
    <main className="screen today">
      <header className="screen-header">
        <h1>{isToday ? 'Heute' : formatWeekday(date)}</h1>
        <span>{isToday ? `${formatWeekday(date)}, ${formatDate(date)}` : formatDate(date)}</span>
        <a href={hrefFor('bedarf')} className="round-button" aria-label="Dein Bedarf">
          <Icon name="person" />
        </a>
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
          <>
            <NutrientDetail
              nutrient={selected}
              meals={meals}
              totals={totals}
              targets={targets}
              fromSupplements={supplemented[selected]}
            />
            <MacroBars totals={totals} targets={targets} />
          </>
        ) : (
          <DaySummary meals={meals} totals={totals} targets={targets} />
        )}
      </section>
      <OpenMeals meals={meals} />
      {isToday && <GardenNews trigger={meals} />}
      {isToday && !selected && <SuggestionSection />}
      {isToday && <WidgetSync />}
      {isToday && !selected && <ProteinSection meals={meals} eaten={totals.protein} />}
      <DrinkSection day={day} meals={meals} />
      {isToday && <BirthdayReminder />}
      {isToday && <BackupReminder />}
    </main>
  );
}
