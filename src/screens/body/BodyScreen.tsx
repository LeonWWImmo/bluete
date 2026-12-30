import { useState } from 'react';
import { changeProfile } from '../../data/repository';
import { bestFoods, daysWith, type FoodOffer } from '../../domain/foodGroups';
import { averageOf, checkValue, supplyOf, type Average, type Check } from '../../domain/health';
import { titleFromItems } from '../../domain/meals';
import type { Profile } from '../../domain/needs';
import type { NutrientTotals } from '../../domain/nutrients';
import { findTheme, THEMES, type Theme, type ThemeId } from '../../domain/themes';
import { lastWeek, weekHabits, type WeekHabit } from '../../domain/week';
import { useHistory, type History } from '../../hooks/useHistory';
import { hrefFor } from '../../router';
import { logMeal } from '../../services/logMeal';
import { describeDelivers } from '../../ui/delivers';
import { Icon } from '../../ui/Icon';
import { WeekDots } from '../../ui/WeekDots';
import { CycleCard } from '../cycle/CycleCard';
import { BodyBloom } from './BodyBloom';
import { summarize } from './CheckList';

const FOODS_PER_THEME = 4;

function FoodRow({ offer, history }: { offer: FoodOffer; history: History }) {
  const { group, item, delivers } = offer;
  const name = titleFromItems([item]);
  return (
    <li className="food-row">
      <span>
        <b>{group.label}</b>
        {item.grams}&nbsp;g: {describeDelivers(delivers)}
        <WeekDots week={lastWeek(history.today)} days={daysWith(group, history.meals)} />
      </span>
      <button
        type="button"
        className="round-button"
        aria-label={`${name}, ${item.grams} g eintragen`}
        onClick={() => void logMeal(name, [item])}
      >
        <Icon name="plus" />
      </button>
    </li>
  );
}

interface ThemePanelProps {
  theme: Theme;
  checks: Check[] | null;
  history: History;
  targets: NutrientTotals;
  profile: Profile;
}

function ThemePanel({ theme, checks, history, targets, profile }: ThemePanelProps) {
  const isFocus = profile.focus === theme.id;
  const lacking = checks
    ?.filter(({ isLimit, state }) => !isLimit && (state === 'knapp' || state === 'schlecht'))
    .map(({ key }) => key);
  const foods = bestFoods(
    theme.roles.map(([key]) => key),
    targets,
    { diet: profile.diet, lacking, limit: FOODS_PER_THEME },
  );
  return (
    <section className="theme-panel" aria-label={theme.label}>
      <h2>{theme.label}</h2>
      <p>{checks ? `${summarize(checks)}.` : theme.intro}</p>
      <ul>
        {foods.map((offer) => (
          <FoodRow key={offer.group.id} offer={offer} history={history} />
        ))}
      </ul>
      <button
        type="button"
        className={isFocus ? 'button' : 'button quiet'}
        aria-pressed={isFocus}
        onClick={() => void changeProfile({ focus: isFocus ? undefined : theme.id })}
      >
        {isFocus ? 'Im Fokus deiner Vorschläge' : 'Bei Vorschlägen bevorzugen'}
      </button>
      <a className="text-button" href={hrefFor('koerper', theme.id)}>
        Nährstoffe und Hintergrund
        <Icon name="forward" size={18} />
      </a>
    </section>
  );
}

function describeHabit({ days, goal, isLimit }: WeekHabit): string {
  const count = days.size;
  if (isLimit) return count > goal ? 'zu oft' : 'im Rahmen';
  return count >= goal ? 'erreicht' : 'noch offen';
}

function WeekSection({ history, profile }: { history: History; profile: Profile }) {
  const week = lastWeek(history.today);
  return (
    <section className="body-section">
      <h2>Deine letzten sieben Tage</h2>
      <ul>
        {weekHabits(history.meals, history.today, profile.diet).map((habit) => (
          <li key={habit.id} className="habit-row">
            <b>{habit.label}</b>
            <strong>{describeHabit(habit)}</strong>
            <span>{habit.goalText}</span>
            <WeekDots week={week} days={habit.days} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Zuerst das Thema im Fokus, sonst das am schlechtesten versorgte. */
function initialTheme(profile: Profile, supply: Record<ThemeId, number | null>): ThemeId {
  if (profile.focus) return profile.focus;
  const known = THEMES.filter(({ id }) => supply[id] !== null);
  const [weakest] = known.sort((a, b) => (supply[a.id] ?? 1) - (supply[b.id] ?? 1));
  return weakest?.id ?? THEMES[0].id;
}

const checksOf = (theme: Theme, average: Average | null, targets: NutrientTotals) =>
  average && theme.roles.map(([key]) => checkValue(key, average, targets));

interface BodyScreenProps {
  profile: Profile;
  targets: NutrientTotals;
  hasCycle: boolean;
}

export function BodyScreen({ profile, targets, hasCycle }: BodyScreenProps) {
  const [chosen, setChosen] = useState<ThemeId | null>(null);
  const history = useHistory();
  if (!history) return <main className="screen body" />;

  const { meals, supplements, today } = history;
  const average = averageOf(meals, supplements, targets, today);
  const supply = Object.fromEntries(
    THEMES.map((theme) => [theme.id, supplyOf(checksOf(theme, average, targets) ?? [])]),
  ) as Record<ThemeId, number | null>;
  const selected = chosen ?? initialTheme(profile, supply);
  const theme = findTheme(selected) ?? THEMES[0];

  return (
    <main className="screen body">
      <header className="screen-header">
        <h1>Körper</h1>
        <a href={hrefFor('bedarf')} className="round-button" aria-label="Dein Bedarf">
          <Icon name="person" />
        </a>
      </header>
      <p className="hint">
        {average
          ? `Je länger das Blatt, desto besser versorgt dich dein Essen. ${average.days === 1 ? 'Aus einem vollständigen Tag' : `Schnitt aus ${average.days} vollständigen Tagen`}.`
          : 'Tippe auf ein Blatt und sieh, was ihm guttut. Ab dem ersten vollständigen Tag wachsen die Blätter mit deinem Essen.'}
      </p>
      <BodyBloom
        supply={supply}
        selected={theme.id}
        focus={profile.focus}
        onSelect={(id) => setChosen(id)}
      />
      <ThemePanel
        key={theme.id}
        theme={theme}
        checks={checksOf(theme, average, targets)}
        history={history}
        targets={targets}
        profile={profile}
      />
      {hasCycle && <CycleCard days={history.cycleDays} today={today} />}
      <WeekSection history={history} profile={profile} />
      <p className="hint body-note">Die App ordnet dein Essen ein, sie stellt keine Diagnose.</p>
    </main>
  );
}
