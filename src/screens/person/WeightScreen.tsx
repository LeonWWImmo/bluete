import { useLiveQuery } from 'dexie-react-hooks';
import { useState, type FormEvent } from 'react';
import { changeProfile } from '../../data/profileStore';
import { allWeights, deleteWeight, mealsBetween, saveWeight } from '../../data/repository';
import { hasSickleCellDisease } from '../../domain/conditions';
import { dayKey, formatLongDate, isDayKey, parseDay, shiftDay } from '../../domain/days';
import { ADULT_AGE, maintenanceKcal } from '../../domain/needs';
import { calibrate, notableLoss } from '../../domain/weight';
import { usePerson } from '../../hooks/usePerson';
import { Loading } from '../../ui/Loading';
import { BackButton, DecimalInput } from '../../ui/controls';
import { formatMeasured, formatNumber, formatPercent, parseDecimal } from '../../ui/format';
import { Icon } from '../../ui/Icon';
import { showToast } from '../../ui/toastStore';
import { Trend } from '../../ui/Trend';
import { MoreInfo } from '../../ui/MoreInfo';

const LOOKBACK_DAYS = 42;
const RANGE = { min: 30, max: 250 };
const SHOWN_ENTRIES = 12;

function WeightForm({ today }: { today: string }) {
  const [text, setText] = useState('');
  const [day, setDay] = useState(today);
  const [error, setError] = useState('');
  const save = async (event: FormEvent) => {
    event.preventDefault();
    const kg = parseDecimal(text);
    if (kg === null || kg < RANGE.min || kg > RANGE.max) {
      return setError('Gib dein Gewicht in kg ein, zum Beispiel 68.4.');
    }
    if (!isDayKey(day) || day > today) {
      return setError('Wähl ein Datum, das nicht in der Zukunft liegt.');
    }
    setError('');
    await saveWeight(day, kg);
    setText('');
    showToast({ text: 'Gewicht gespeichert' });
  };
  return (
    <form className="value-form" noValidate onSubmit={(event) => void save(event)}>
      <DecimalInput label="Gewicht" unit="kg" value={text} onChange={setText} />
      <label className="field">
        Datum
        <input
          type="date"
          value={day}
          max={today}
          onChange={(event) => setDay(event.target.value)}
        />
      </label>
      <p className="error" role="alert">
        {error}
      </p>
      <button type="submit" className="button">
        Speichern
      </button>
    </form>
  );
}

/** Gewichtsverlauf und was er über den wirklichen Verbrauch sagt. */
export function WeightScreen() {
  const { profile, person, targets } = usePerson();
  const today = dayKey(new Date());
  const weights = useLiveQuery(allWeights);
  const meals = useLiveQuery(() => mealsBetween(shiftDay(today, -LOOKBACK_DAYS), today), [today]);
  if (!weights || !meals) return <Loading className="screen body detail" />;

  const loss = notableLoss(weights, today);
  const isSick = hasSickleCellDisease(profile.conditions ?? {});
  const result =
    person.age >= ADULT_AGE
      ? calibrate(weights, meals, targets, maintenanceKcal(profile), today)
      : null;
  const current = profile.kcalAdjust ?? 0;
  /** Weniger zu essen wäre bei Sichelzellkrankheit riskanter als ein vergessener Snack. */
  const isTooLow = isSick && result !== null && result.adjust < 0;

  return (
    <main className="screen body detail">
      <header className="toolbar">
        <BackButton />
      </header>
      <h1>Gewicht</h1>

      {loss !== null && (
        <section className="emergency">
          <h2>{formatPercent(loss)} weniger in einem halben Jahr</h2>
          <p>
            {isSick
              ? 'Mit Sichelzellkrankheit braucht dein Körper mehr Energie. War das nicht gewollt, melde dich bald in der Praxis.'
              : 'War das nicht gewollt, besprich es in der Praxis.'}
          </p>
        </section>
      )}
      {weights.length > 1 && (
        <Trend
          label="Verlauf des Gewichts"
          points={weights.map(({ day, kg }) => ({ day, value: kg }))}
        />
      )}
      <WeightForm today={today} />

      {(result !== null || current !== 0) && (
        <section className="body-section">
          <h2>Dein echter Verbrauch</h2>
          {result && (
            <>
              <p>
                Über {result.days} Tage hast du im Schnitt {formatNumber(result.eatenKcal)} kcal
                gegessen. Zu deinem Gewicht passt ein Verbrauch von rund{' '}
                {formatNumber(result.usedKcal)} kcal.
              </p>
              {result.adjust === current ? (
                <p>Damit rechnet die App schon.</p>
              ) : result.adjust === 0 ? (
                <p>Die Berechnung der App trifft es gut.</p>
              ) : null}
              {isTooLow && (
                <p>
                  Das ist weniger als berechnet. Meist fehlen dann ein paar Snacks oder Getränke.
                  Die App senkt deinen Bedarf bei Sichelzellkrankheit nicht von sich aus.
                </p>
              )}
              {result.adjust !== current && !isTooLow && (
                <button
                  type="button"
                  className="button quiet"
                  onClick={() => void changeProfile({ kcalAdjust: result.adjust || undefined })}
                >
                  {result.adjust === 0
                    ? 'Ausgleich entfernen'
                    : `Bedarf anpassen, ${result.adjust > 0 ? '+' : '−'}${Math.abs(result.adjust)} kcal`}
                </button>
              )}
            </>
          )}
          {current !== 0 && (
            <p>
              Ausgleich: {current > 0 ? '+' : '−'}
              {Math.abs(current)} kcal pro Tag.{' '}
              <button
                type="button"
                className="link"
                onClick={() => void changeProfile({ kcalAdjust: undefined })}
              >
                Entfernen
              </button>
            </p>
          )}
        </section>
      )}

      {weights.length > 0 && (
        <section className="body-section">
          <h2>Letzte Einträge</h2>
          <ul className="entries">
            {weights
              .toReversed()
              .slice(0, SHOWN_ENTRIES)
              .map(({ day, kg }) => (
                <li key={day}>
                  <div>
                    <span>{formatLongDate(parseDay(day))}</span>
                    <b>{formatMeasured(kg)} kg</b>
                  </div>
                  <button
                    type="button"
                    className="entry-delete"
                    aria-label={`Gewicht vom ${formatLongDate(parseDay(day))} löschen`}
                    onClick={() => {
                      void deleteWeight(day);
                      showToast({
                        text: 'Gewicht gelöscht',
                        action: { label: 'Rückgängig', run: () => void saveWeight(day, kg) },
                      });
                    }}
                  >
                    <Icon name="trash" size={20} />
                  </button>
                </li>
              ))}
          </ul>
        </section>
      )}
      <MoreInfo
        notes={[
          {
            title: 'Wie oft wiegen',
            text: 'Einmal pro Woche reicht, am besten morgens. Es zählt automatisch für deinen Bedarf.',
          },
          {
            title: 'Dein echter Verbrauch',
            text: 'Wiege dich mindestens dreimal in zwei Wochen und trag dein Essen ein. Dann vergleicht die App beides und passt deinen Bedarf an.',
          },
        ]}
      />
    </main>
  );
}
