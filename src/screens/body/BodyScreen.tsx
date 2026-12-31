import { useRemembered } from '../../hooks/useRemembered';
import { useState } from 'react';
import { allBloodValues, allWeights } from '../../data/repository';
import { findMarker, rateLatest, type BloodValue } from '../../domain/bloodMarkers';
import { hasSickleCellDisease, type Conditions } from '../../domain/conditions';
import { formatShortDate, parseDay } from '../../domain/days';
import { fillUp } from '../../domain/fillUp';
import { averageOf, checkValue, supplyOf, totalsOfDay, type Check } from '../../domain/health';
import { LIMIT_KEYS, VALUE_INFO } from '../../domain/nutrients';
import { labelsOf, markersOf, THEMES, type Theme, type ThemeKind } from '../../domain/themes';
import { useHistory } from '../../hooks/useHistory';
import { usePerson } from '../../hooks/usePerson';
import { hrefFor, type Screen } from '../../router';
import { Loading } from '../../ui/Loading';
import { BarRow } from '../../ui/Bars';
import { Segments } from '../../ui/controls';
import { FillUpList } from '../../ui/FillUpList';
import { formatList, formatMeasured, formatNumber, formatPercent } from '../../ui/format';
import { Icon } from '../../ui/Icon';
import { CycleCard } from '../cycle/CycleCard';
import { BodyBloom } from './BodyBloom';
import { describeState } from './CheckList';
import { LEVEL_TEXT } from './MarkerRow';
import { MoreInfo } from '../../ui/MoreInfo';

type Range = 'heute' | 'schnitt';

/** Nach einem Blick in die Einzelheiten steht die Ansicht wieder so da wie vorher. */
const remembered: { kind: ThemeKind; range: Range } = { kind: 'hormon', range: 'heute' };

const LOW_SHARE = 0.7;
const THEME_OFFERS = 3;
const ALL_OFFERS = 4;

interface Reading {
  theme: Theme;
  label: string;
  short: string;
  checks: Check[] | null;
  /** 0 bis 1, `null` ohne genügend Angaben. */
  supply: number | null;
}

const meanOf = (readings: readonly Reading[]) => {
  const known = readings.flatMap(({ supply }) => (supply === null ? [] : [supply]));
  return known.length > 0 ? known.reduce((sum, value) => sum + value, 0) / known.length : null;
};

/** Heute ist noch nicht vorbei: Was fehlt, ist offen und nicht "zu wenig". */
function describeCheck(check: Check, range: Range): string {
  if (check.state === 'info') return '';
  if (range === 'heute' && !check.isLimit) {
    return check.share >= 0.9 ? 'gedeckt' : 'noch offen';
  }
  return describeState(check);
}

function Measured({ theme, values }: { theme: Theme; values: readonly BloodValue[] }) {
  const { person } = usePerson();
  const known = markersOf(theme, person.sex).flatMap((id) => {
    const marker = findMarker(id);
    // Die Liste beginnt mit dem neuesten Wert, die Einordnung braucht ihn zuletzt.
    const own = values.filter((entry) => entry.marker === id).reverse();
    const value = own.at(-1);
    return marker && value ? [{ marker, value, band: rateLatest(own, person)?.band }] : [];
  });
  if (known.length === 0) return null;
  return (
    <p className="measured">
      {known.map(({ marker, value, band }) => (
        <a key={marker.id} href={hrefFor('blutwert', marker.id)}>
          Gemessen: <b>{marker.label}</b> {formatMeasured(value.value)} {value.unit}
          {band && (
            <>
              , <strong data-level={band.level}>{LEVEL_TEXT[band.level]}</strong>
            </>
          )}
        </a>
      ))}
    </p>
  );
}

function ReadingDetail({
  reading: { theme, label, checks, supply },
  range,
  values,
}: {
  reading: Reading;
  range: Range;
  values: readonly BloodValue[];
}) {
  return (
    <>
      <h2>
        {label}
        {supply !== null && `, ${formatPercent(supply)}`}
      </h2>
      <p>{theme.intro}</p>
      {checks && (
        <ul className="bars">
          {checks.map((check) => {
            const { label: name, unit } = VALUE_INFO[check.key];
            const state = describeCheck(check, range);
            return (
              <BarRow
                key={check.key}
                label={name}
                share={check.share}
                value={
                  <>
                    {formatNumber(check.amount)} / {formatNumber(check.target)} {unit}
                    {state && `, ${state}`}
                  </>
                }
              >
                {LIMIT_KEYS.includes(check.key) && <small>Der Balken zeigt die Obergrenze</small>}
              </BarRow>
            );
          })}
        </ul>
      )}
      <Measured theme={theme} values={values} />
    </>
  );
}

function Summary({
  readings,
  kind,
  range,
}: {
  readings: readonly Reading[];
  kind: ThemeKind;
  range: Range;
}) {
  const share = meanOf(readings);
  const subject = kind === 'hormon' ? 'Hormone' : 'Körper';
  if (share === null) {
    return (
      <>
        <h2>{range === 'heute' ? 'Noch nichts eingetragen' : 'Noch kein ganzer Tag'}</h2>
        <p>
          {range === 'heute'
            ? 'Mit der ersten Mahlzeit siehst du hier, was dein Essen für sie tut.'
            : 'Ab dem ersten vollständigen Tag siehst du hier deinen Schnitt.'}
        </p>
      </>
    );
  }
  const low = readings
    .filter(({ supply }) => supply !== null && supply < LOW_SHARE)
    .sort((a, b) => (a.supply ?? 0) - (b.supply ?? 0))
    .slice(0, 3)
    .map(({ short }) => short);
  const good = readings.filter(({ supply }) => supply !== null && supply >= 0.9);
  return (
    <>
      <h2>
        {subject} zu {formatPercent(share)} versorgt
      </h2>
      <p>
        {low.length > 0
          ? `${range === 'heute' ? 'Heute noch offen' : 'Kommt oft zu kurz'}: ${formatList(low)}`
          : good.length === readings.length
            ? 'Dein Essen liefert alles, was sie brauchen.'
            : 'Dein Essen liefert das meiste, was sie brauchen.'}
      </p>
    </>
  );
}

interface LinkRowProps {
  screen: Screen;
  label: string;
  text: string;
}

const LinkRow = ({ screen, label, text }: LinkRowProps) => (
  <a className="body-row" href={hrefFor(screen)}>
    <span>
      <b>{label}</b>
      {text}
    </span>
    <Icon name="forward" size={18} />
  </a>
);

const describeConditions = (conditions: Conditions = {}) =>
  hasSickleCellDisease(conditions)
    ? 'Sichelzellkrankheit ist eingerechnet'
    : 'Sichelzellen, Eisen, Nieren, Unverträglichkeiten';

/** Wie gut das Essen Hormone und Körper versorgt, als Blüte wie auf "Heute". */
export function BodyScreen() {
  const { profile, person, targets, rules, hasCycle } = usePerson();
  const [kind, setKind] = useState(remembered.kind);
  const [range, setRange] = useState(remembered.range);
  const [selected, setSelected] = useState<string | null>(null);
  const history = useHistory();
  const values = useRemembered('blutwerte', allBloodValues);
  const weights = useRemembered('gewichte', allWeights);
  if (!history || !values || !weights) return <Loading className="screen body" />;

  const { meals, supplements, today } = history;
  const eaten =
    range === 'heute'
      ? totalsOfDay(meals, supplements, today)
      : averageOf(meals, supplements, targets, today);
  const readings = THEMES.filter((theme) => theme.kind === kind).map((theme): Reading => {
    const checks =
      eaten && theme.roles.map(([key]) => checkValue(key, eaten, targets, rules.neutral));
    return {
      theme,
      label: labelsOf(theme, person.sex).label,
      short: labelsOf(theme, person.sex).petalLabel,
      checks,
      supply: supplyOf(checks ?? []),
    };
  });
  const reading = readings.find(({ theme }) => theme.id === selected);
  const share = reading ? reading.supply : meanOf(readings);
  const fill = fillUp(
    (reading ? [reading.theme] : readings.map(({ theme }) => theme)).map(({ roles }) =>
      roles.map(([key]) => key),
    ),
    eaten,
    targets,
    {
      diet: profile.diet,
      avoided: profile,
      neutral: rules.neutral,
      limit: reading ? THEME_OFFERS : ALL_OFFERS,
    },
  );
  const [latestValue] = values;
  const latestWeight = weights.at(-1);

  return (
    <main className="screen body">
      <header className="screen-header">
        <h1>Körper</h1>
        <a href={hrefFor('besonderheiten')} className="round-button" aria-label="Besonderheiten">
          <Icon name="person" />
        </a>
      </header>
      <Segments<ThemeKind>
        label="Bereich"
        options={[
          ['hormon', 'Hormone'],
          ['koerper', 'Körper'],
        ]}
        value={kind}
        onChange={(next) => {
          remembered.kind = next;
          setKind(next);
          setSelected(null);
        }}
      />
      <BodyBloom
        key={kind}
        themes={readings.map(({ theme }) => theme)}
        sex={person.sex}
        supply={
          Object.fromEntries(readings.map(({ theme, supply }) => [theme.id, supply])) as Record<
            Theme['id'],
            number | null
          >
        }
        selected={reading?.theme.id ?? null}
        focus={profile.focus}
        onSelect={(id) => setSelected(id === selected ? null : id)}
      >
        <text className="bloom-value" y="6" fontSize="26">
          {share === null ? '–' : formatPercent(share)}
        </text>
        <text className="bloom-caption" y="22" fontSize="12">
          versorgt
        </text>
      </BodyBloom>
      <div className="range-switch" role="group" aria-label="Zeitraum">
        {(
          [
            ['heute', 'Heute'],
            ['schnitt', 'Letzte Tage'],
          ] as const
        ).map(([option, label]) => (
          <button
            key={option}
            type="button"
            aria-pressed={option === range}
            onClick={() => {
              remembered.range = option;
              setRange(option);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <section className="theme-panel" aria-live="polite">
        {reading ? (
          <ReadingDetail reading={reading} range={range} values={values} />
        ) : (
          <Summary readings={readings} kind={kind} range={range} />
        )}
        <FillUpList
          title={range === 'heute' ? 'Das füllt es heute auf' : 'Davon öfter etwas'}
          fill={fill}
        />
        {reading && (
          <a className="text-button" href={hrefFor('koerper', reading.theme.id)}>
            Mehr dazu
            <Icon name="forward" size={18} />
          </a>
        )}
      </section>
      {hasCycle && <CycleCard days={history.cycleDays} today={today} />}
      <section className="body-section">
        <LinkRow
          screen="blutwerte"
          label="Blutbild und Blutwerte"
          text={
            latestValue
              ? `Letzter Befund ${formatShortDate(parseDay(latestValue.day))}`
              : 'Befund fotografieren oder eintragen'
          }
        />
        <LinkRow
          screen="gewicht"
          label="Gewicht"
          text={
            latestWeight
              ? `${formatMeasured(latestWeight.kg)} kg, ${formatShortDate(parseDay(latestWeight.day))}`
              : 'Verlauf festhalten'
          }
        />
        <LinkRow
          screen="training"
          label="Training und Eiweiss"
          text={
            profile.training
              ? `${targets.protein} g Eiweiss pro Tag`
              : 'Für alle, die Kraft trainieren'
          }
        />
        <LinkRow
          screen="besonderheiten"
          label="Besonderheiten"
          text={describeConditions(profile.conditions)}
        />
      </section>
      <MoreInfo
        notes={[
          kind === 'hormon'
            ? {
                title: 'Was die Blüte zeigt',
                text: 'Ob dein Essen die Bausteine für deine Hormone liefert. Wie hoch ein Hormon wirklich ist, zeigt nur das Blut.',
              }
            : {
                title: 'Was die Blüte zeigt',
                text: 'Wie gut dein Essen deinen Körper versorgt. Die App stellt keine Diagnose.',
              },
          {
            title: 'Vitamin D',
            text: 'Es kommt vor allem von der Sonne. Mit Essen allein wird es selten voll.',
          },
        ]}
      />
    </main>
  );
}
