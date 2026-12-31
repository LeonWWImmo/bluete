import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { bloodValuesOf, deleteBloodValue } from '../../data/repository';
import {
  fromBaseUnit,
  rateLatest,
  toBaseUnit,
  type BloodValue,
  type Marker,
  type Person,
  type Rating,
} from '../../domain/bloodMarkers';
import { formatLongDate, parseDay } from '../../domain/days';
import { useAverage } from '../../hooks/useAverage';
import { usePerson } from '../../hooks/usePerson';
import { Loading } from '../../ui/Loading';
import { BackButton } from '../../ui/controls';
import { formatMeasured, formatRounded } from '../../ui/format';
import { Icon } from '../../ui/Icon';
import { RangeBar } from '../../ui/RangeBar';
import { Sheet } from '../../ui/Sheet';
import { Trend } from '../../ui/Trend';
import { BloodValueForm } from './BloodValueForm';
import { DropAlert } from './DropAlert';
import { CheckList } from './CheckList';
import { LEVEL_TEXT } from './MarkerRow';
import { MoreInfo } from '../../ui/MoreInfo';

function goodRange({ bands }: Rating, toShown: (base: number) => number) {
  const index = bands.findIndex(({ level }) => level === 'gut');
  if (index < 0) return undefined;
  return {
    from: index > 0 ? toShown(bands[index - 1].below) : 0,
    to: bands[index].below === Infinity ? Infinity : toShown(bands[index].below),
  };
}

interface ResultProps {
  marker: Marker;
  entries: readonly BloodValue[];
  latest: BloodValue;
  person: Person;
}

function Result({ marker, entries, latest, person }: ResultProps) {
  const rating = rateLatest(entries, person);
  const toShown = (base: number) => fromBaseUnit(marker, base, latest.unit);
  const band = rating?.band;
  return (
    <section className="marker-result">
      <p className="marker-number">
        <b>{formatMeasured(latest.value)}</b> {latest.unit}
        <span>{formatLongDate(parseDay(latest.day))}</span>
      </p>
      {rating && band ? (
        <>
          <RangeBar
            bands={rating.bands}
            value={rating.base}
            formatLimit={(limit) => formatRounded(toShown(limit))}
          />
          <p>
            <strong data-level={band.level}>
              {band.side ? `${band.side}, ` : ''}
              {LEVEL_TEXT[band.level]}
            </strong>
            {band.text}
          </p>
        </>
      ) : (
        !marker.noteFor?.(person) && (
          <p>
            {marker.dependsOnLab
              ? 'Hier zählt der Normalbereich deines Labors. Tippe unten auf den Wert und ergänze ihn, dann ordnet die App ihn ein.'
              : 'Die Grenzwerte in der App gelten erst ab 18 Jahren.'}
          </p>
        )
      )}
      {entries.length > 1 && (
        <Trend
          label={`Verlauf von ${marker.label}`}
          points={entries.map(({ day, value, unit }) => ({
            day,
            value: toShown(toBaseUnit(marker, value, unit)),
          }))}
          good={rating ? goodRange(rating, toShown) : undefined}
        />
      )}
    </section>
  );
}

export function MarkerScreen({ marker }: { marker: Marker }) {
  const { person, targets, rules } = usePerson();
  const [form, setForm] = useState<{ editing?: BloodValue } | null>(null);
  const [toDelete, setToDelete] = useState<BloodValue | null>(null);
  const entries = useLiveQuery(() => bloodValuesOf(marker.id), [marker.id]);
  const average = useAverage(targets);
  if (!entries || average === undefined) return <Loading className="screen body detail" />;

  const latest = entries.at(-1);
  const side = rateLatest(entries, person)?.band?.side;
  const note = marker.noteFor?.(person);
  const advice = side === 'tief' ? marker.low : side === 'hoch' ? marker.high : undefined;

  const isIronAdvice = advice?.keys[0] === 'Fe' && rules.neutral.includes('Fe');

  return (
    <main className="screen body detail">
      <header className="toolbar">
        <BackButton />
      </header>
      <h1>{marker.label}</h1>

      {latest ? (
        <>
          {marker.id === 'haemoglobin' && <DropAlert values={entries} />}
          <Result marker={marker} entries={entries} latest={latest} person={person} />
          <button type="button" className="button" onClick={() => setForm({})}>
            Neuen Wert eintragen
          </button>
        </>
      ) : (
        <BloodValueForm marker={marker} person={person} />
      )}

      {advice && (
        <section className="body-section">
          <h2>Was du tun kannst</h2>
          <p>
            {isIronAdvice
              ? 'Bei dir gehört das in die Praxis. Nimm kein Eisen auf eigene Faust.'
              : advice.text}
          </p>
          {advice.keys.length > 0 && !isIronAdvice && (
            <CheckList keys={advice.keys} average={average} targets={targets} />
          )}
        </section>
      )}
      {note && (
        <section className="body-section">
          <h2>Gut zu wissen</h2>
          <p>{note}</p>
        </section>
      )}
      {entries.length > 0 && (
        <section className="body-section">
          <h2>Alle Werte</h2>
          <ul className="entries">
            {entries.toReversed().map((entry) => (
              <li key={entry.id}>
                <button type="button" onClick={() => setForm({ editing: entry })}>
                  <span>{formatLongDate(parseDay(entry.day))}</span>
                  <b>
                    {formatMeasured(entry.value)} {entry.unit}
                  </b>
                </button>
                <button
                  type="button"
                  className="entry-delete"
                  aria-label={`Wert vom ${formatLongDate(parseDay(entry.day))} löschen`}
                  onClick={() => setToDelete(entry)}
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
          { title: 'Was der Wert zeigt', text: marker.about },
          ...(marker.timing ? [{ title: 'Bei der Messung', text: marker.timing }] : []),
        ]}
      />

      {form && (
        <Sheet
          label={form.editing ? 'Wert korrigieren' : 'Neuer Wert'}
          onClose={() => setForm(null)}
        >
          <h2>{marker.label}</h2>
          <BloodValueForm
            marker={marker}
            person={person}
            previous={form.editing ?? latest}
            editing={form.editing}
            onSaved={() => setForm(null)}
          />
        </Sheet>
      )}
      {toDelete && (
        <Sheet label="Wert löschen" onClose={() => setToDelete(null)}>
          <h2>
            {formatMeasured(toDelete.value)} {toDelete.unit} löschen?
          </h2>
          <button
            type="button"
            className="button"
            onClick={() => {
              void deleteBloodValue(toDelete.id);
              setToDelete(null);
            }}
          >
            Löschen
          </button>
          <button type="button" className="text-button" onClick={() => setToDelete(null)}>
            Behalten
          </button>
        </Sheet>
      )}
    </main>
  );
}
