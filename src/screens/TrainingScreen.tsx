import { formatAmount } from '../domain/amounts';
import { changeProfile } from '../data/profileStore';
import { addToShopping } from '../data/repository';
import { suggestBakes } from '../domain/baking';
import { hasSickleCellDisease, type Note } from '../domain/conditions';
import { formatTime, formatWeekday, parseDay, shiftDay } from '../domain/days';
import { bestFoods } from '../domain/foodGroups';
import { groupByDay } from '../domain/garden';
import { sumMeals } from '../domain/meals';
import { ageOf } from '../domain/needs';
import { supplementTotals } from '../domain/supplements';
import {
  proteinDay,
  proteinPerMeal,
  trainingLimit,
  type TrainingGoal,
  type TrainingLimit,
} from '../domain/training';
import { useHistory } from '../hooks/useHistory';
import { usePerson } from '../hooks/usePerson';
import { hrefFor } from '../router';
import { logMeal } from '../services/logMeal';
import { BarRow } from '../ui/Bars';
import { BackButton, Segments } from '../ui/controls';
import { formatNumber } from '../ui/format';
import { Icon } from '../ui/Icon';
import { Loading } from '../ui/Loading';
import { MoreInfo } from '../ui/MoreInfo';
import { Switch } from '../ui/Switch';
import { showToast } from '../ui/toastStore';
import { describeOpen } from './today/ProteinSection';

const GOALS: readonly (readonly [TrainingGoal, string])[] = [
  ['halten', 'Fit bleiben'],
  ['aufbau', 'Aufbauen'],
  ['abnehmen', 'Abnehmen'],
];
/** Montag zuerst, die Zahl ist die von `Date.getDay`. */
const WEEKDAYS: readonly (readonly [day: number, short: string, name: string])[] = [
  [1, 'Mo', 'Montag'],
  [2, 'Di', 'Dienstag'],
  [3, 'Mi', 'Mittwoch'],
  [4, 'Do', 'Donnerstag'],
  [5, 'Fr', 'Freitag'],
  [6, 'Sa', 'Samstag'],
  [0, 'So', 'Sonntag'],
];
const LOOK_BACK = 6;
const MAX_FOODS = 5;
const MAX_BAKES = 3;

/** Eine Warnung, darum steht sie sichtbar auf der Seite und nicht unter "Mehr Infos". */
const LIMIT_TEXT: Record<TrainingLimit, string> = {
  nieren:
    'Bei einer Nierenkrankheit kann viel Eiweiss schaden. Dein Ziel bleibt darum tief. Wie viel gut ist, sagt dir die Praxis.',
  jugend: 'Unter 18 erhöht die App das Eiweissziel nicht. Normales Essen reicht zum Wachsen.',
};

/** Die erste gilt nur, wenn das Training das Ziel auch wirklich höher legt. */
const NOTES: readonly Note[] = [
  {
    title: 'Wie viel Eiweiss',
    text: 'Den meisten, die trainieren, reichen 1,4 bis 2 g pro Kilo Körpergewicht. Die App nimmt 1,6 g fürs Fitbleiben, 1,8 g zum Aufbauen und 2 g beim Abnehmen. Mehr bringt meist nichts. Bei hohem Gewicht rechnet sie mit dem Gewicht bei BMI 25.',
  },
  {
    title: 'Auf Mahlzeiten verteilen',
    text: 'Gut sind 20 bis 40 g pro Mahlzeit, alle drei bis vier Stunden. Die Menge über den ganzen Tag zählt mehr als der genaue Zeitpunkt nach dem Training.',
  },
  {
    title: 'Pulver',
    text: 'Es ist praktisch, aber nicht nötig. Hüttenkäse, Quark, Eier, Tofu, Linsen, Fisch und Fleisch liefern dasselbe und mehr dazu.',
  },
  {
    title: 'Quelle',
    text: 'International Society of Sports Nutrition, Position Stand: protein and exercise (Jäger et al., 2017). Für gesunde Erwachsene.',
  },
];

const SICKLE_NOTE: Note = {
  title: 'Training mit Sichelzellkrankheit',
  text: 'Wie viel Eiweiss du nimmst, entscheidest du. Lass die Nierenwerte regelmässig prüfen, bei Nierenproblemen kann viel Eiweiss schaden. Mach genug Pausen, trink vorher, dabei und danach, und halte dich warm.',
};

export function TrainingScreen() {
  const { profile, targets, rules } = usePerson();
  const history = useHistory();
  if (!history) return <Loading className="screen body detail training" />;

  const { training } = profile;
  const { today, meals, supplements } = history;
  const byDay = groupByDay(meals);
  const limit = trainingLimit(profile, ageOf(profile));
  const perMeal = proteinPerMeal(profile.weightKg, targets.protein);
  const day = proteinDay(
    [...(byDay.get(today) ?? [])].sort((a, b) => a.eatenAt - b.eatenAt),
    targets.protein,
    perMeal,
    supplementTotals(supplements, today).protein,
  );
  const week = Array.from({ length: LOOK_BACK }, (_, index) => shiftDay(today, -index - 1)).flatMap(
    (key) => {
      const dayMeals = byDay.get(key);
      return dayMeals ? [{ day: key, grams: sumMeals(dayMeals).protein }] : [];
    },
  );
  const options = { diet: profile.diet, avoided: profile, neutral: rules.neutral };
  const foods = bestFoods(['protein'], targets, { ...options, limit: MAX_FOODS });
  const bakes = suggestBakes(['protein'], targets, options).slice(0, MAX_BAKES);

  const toggleDay = (weekday: number) =>
    void changeProfile(({ training: now }) => {
      if (!now) return {};
      const days = now.days.includes(weekday)
        ? now.days.filter((entry) => entry !== weekday)
        : [...now.days, weekday];
      return { training: { ...now, days } };
    });

  return (
    <main className="screen body detail training">
      <header className="toolbar">
        <BackButton />
      </header>
      <h1>Training und Eiweiss</h1>
      <section className="body-section">
        <Switch
          label="Ich mache Krafttraining"
          hint="Eiweissziel und Verteilung auf den Tag"
          checked={training !== undefined}
          onChange={(isOn) =>
            void changeProfile({ training: isOn ? { goal: 'aufbau', days: [] } : undefined })
          }
        />
      </section>
      {training && limit && <p className="training-limit">{LIMIT_TEXT[limit]}</p>}
      {training && (
        <>
          {!limit && (
            <Segments
              label="Trainingsziel"
              options={GOALS}
              value={training.goal}
              onChange={(goal) =>
                void changeProfile(({ training: now }) => ({
                  training: { days: now?.days ?? [], goal },
                }))
              }
            />
          )}
          <h2>Trainingstage</h2>
          <div className="chips weekdays" role="group" aria-label="Trainingstage">
            {WEEKDAYS.map(([weekday, short, name]) => (
              <button
                key={weekday}
                type="button"
                aria-label={name}
                aria-pressed={training.days.includes(weekday)}
                onClick={() => toggleDay(weekday)}
              >
                {short}
              </button>
            ))}
          </div>

          <h2>Heute</h2>
          <ul className="bars">
            <BarRow
              label={describeOpen(day.open, day.mealsLeft)}
              value={`${Math.round(day.eaten)} von ${targets.protein} g`}
              share={targets.protein > 0 ? day.eaten / targets.protein : 0}
            />
            {day.meals.map(({ id, title, eatenAt, grams, isEnough }) => (
              <BarRow
                key={id}
                label={title}
                value={`${Math.round(grams)} von ${perMeal} g`}
                share={grams / perMeal}
              >
                <small>
                  {formatTime(eatenAt)}
                  {isEnough ? ', genug für die Muskeln' : ', da darf mehr rein'}
                </small>
              </BarRow>
            ))}
          </ul>
        </>
      )}

      <section className="body-section">
        <h2>Bringt viel Eiweiss</h2>
        <ul className="ideas">
          {foods.map(({ group, item }) => (
            <li key={group.id}>
              <span>
                <b>{group.label}</b>
                {formatAmount(item)} liefern{' '}
                {Math.round(((item.per100.protein ?? 0) * item.grams) / 100)} g Eiweiss
              </span>
              <button
                type="button"
                className="round-button"
                aria-label={`${group.label} auf die Einkaufsliste`}
                onClick={() =>
                  void addToShopping([{ label: group.label, note: 'für Eiweiss' }]).then((count) =>
                    showToast({
                      text: count > 0 ? 'Auf der Einkaufsliste' : 'Steht schon auf der Liste',
                    }),
                  )
                }
              >
                <Icon name="basket" />
              </button>
              <button
                type="button"
                className="round-button"
                aria-label={`${group.label} eintragen`}
                onClick={() => void logMeal(group.label, [item])}
              >
                <Icon name="plus" />
              </button>
            </li>
          ))}
        </ul>
      </section>
      <section className="body-section">
        <h2>Zum Backen</h2>
        {bakes.map(({ bake, kcal, delivers }) => (
          <a key={bake.id} className="body-row" href={hrefFor('backen', bake.id)}>
            <span>
              <b>{bake.title}</b>1 {bake.piece}:{' '}
              {Math.round(
                (delivers.find(({ key }) => key === 'protein')?.share ?? 0) * targets.protein,
              )}{' '}
              g Eiweiss, {formatNumber(kcal)} kcal
            </span>
            <Icon name="forward" size={18} />
          </a>
        ))}
      </section>
      {training && week.length > 0 && (
        <section className="body-section">
          <h2>Letzte Tage</h2>
          <ul className="bars">
            {week.map(({ day: key, grams }) => (
              <BarRow
                key={key}
                label={formatWeekday(parseDay(key))}
                value={`${Math.round(grams)} von ${targets.protein} g`}
                share={grams / targets.protein}
              />
            ))}
          </ul>
        </section>
      )}
      <MoreInfo
        notes={[
          ...(hasSickleCellDisease(profile.conditions) ? [SICKLE_NOTE] : []),
          ...(limit ? NOTES.slice(1) : NOTES),
        ]}
      />
    </main>
  );
}
