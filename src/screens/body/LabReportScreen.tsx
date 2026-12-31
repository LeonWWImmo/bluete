import { useLiveQuery } from 'dexie-react-hooks';
import { useState, type FormEvent } from 'react';
import { allBloodValues, saveBloodValues } from '../../data/repository';
import {
  findMarker,
  groupsFor,
  isPlausible,
  type BloodValue,
  type Marker,
  type MarkerId,
} from '../../domain/bloodMarkers';
import { dayKey, isDayKey } from '../../domain/days';
import { parseLabReport } from '../../domain/labReport';
import { usePerson } from '../../hooks/usePerson';
import { goBack } from '../../router';
import { Loading } from '../../ui/Loading';
import { BackButton } from '../../ui/controls';
import { parseDecimal } from '../../ui/format';
import { TextScan } from '../../ui/TextScan';
import { showToast } from '../../ui/toastStore';
import { latestByMarker } from './MarkerRow';
import { MoreInfo } from '../../ui/MoreInfo';

interface Draft {
  text: string;
  unit: string;
  labMin?: number;
  labMax?: number;
}
type Drafts = Partial<Record<MarkerId, Draft>>;

interface ValueRowProps {
  marker: Marker;
  draft: Draft;
  isWrong: boolean;
  onChange: (draft: Draft) => void;
}

function ValueRow({ marker, draft, isWrong, onChange }: ValueRowProps) {
  const { units } = marker;
  const index = units.findIndex(({ unit }) => unit === draft.unit);
  const hasRange = draft.labMin !== undefined || draft.labMax !== undefined;
  return (
    <div className="value-row" data-wrong={isWrong || undefined}>
      <label>
        <span>
          {marker.label}
          {hasRange && draft.text && (
            <small>
              Labor:{' '}
              {draft.labMin !== undefined && draft.labMax !== undefined
                ? `${draft.labMin} bis ${draft.labMax}`
                : draft.labMin !== undefined
                  ? `ab ${draft.labMin}`
                  : `bis ${draft.labMax}`}
            </small>
          )}
        </span>
        <input
          type="text"
          inputMode="decimal"
          autoComplete="off"
          aria-invalid={isWrong || undefined}
          value={draft.text}
          onChange={(event) => onChange({ ...draft, text: event.target.value })}
        />
      </label>
      {units.length > 1 ? (
        <button
          type="button"
          aria-label={`Einheit von ${marker.label}: ${draft.unit}, wechseln`}
          onClick={() =>
            onChange({
              ...draft,
              unit: units[(index + 1) % units.length].unit,
              // Der Bereich gilt nur in der Einheit, in der er dasteht.
              labMin: undefined,
              labMax: undefined,
            })
          }
        >
          {draft.unit}
        </button>
      ) : (
        <span>{draft.unit}</span>
      )}
    </div>
  );
}

/** Ein ganzer Befund auf einmal: Foto lesen lassen oder abtippen, dann prüfen und speichern. */
export function LabReportScreen() {
  const { person } = usePerson();
  const today = dayKey(new Date());
  const values = useLiveQuery(allBloodValues);
  const [drafts, setDrafts] = useState<Drafts>({});
  const [day, setDay] = useState(today);
  const [message, setMessage] = useState('');
  const [wrong, setWrong] = useState<readonly MarkerId[]>([]);
  if (!values) return <Loading className="screen body detail" />;
  const latest = latestByMarker(values);

  const emptyDraft = (marker: Marker): Draft => {
    const previous = latest.get(marker.id);
    return {
      text: '',
      unit: previous?.unit ?? marker.units[0].unit,
      labMin: previous?.labMin,
      labMax: previous?.labMax,
    };
  };

  const fill = (lines: Parameters<typeof parseLabReport>[0]) => {
    const report = parseLabReport(lines, today);
    if (report.day) setDay(report.day);
    setDrafts({
      ...drafts,
      ...Object.fromEntries(
        report.findings.map(({ marker, value, unit, labMin, labMax }) => [
          marker,
          { text: String(value), unit, labMin, labMax },
        ]),
      ),
    });
    const count = report.findings.length;
    setMessage(
      count === 0
        ? 'Keine Werte erkannt. Fotografiere gerade von oben bei gutem Licht, oder tippe sie ab.'
        : `${count} ${count === 1 ? 'Wert' : 'Werte'} gelesen. Vergleiche jeden mit dem Befund, ein Komma ist schnell verrutscht.${report.day ? '' : ' Das Datum fehlt noch.'}`,
    );
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const filled = Object.entries(drafts).filter(([, { text }]) => text.trim() !== '') as [
      MarkerId,
      Draft,
    ][];
    const invalid = filled
      .filter(([id, { text, unit }]) => {
        const marker = findMarker(id);
        const value = parseDecimal(text);
        return !marker || value === null || !isPlausible(marker, value, unit);
      })
      .map(([id]) => id);
    setWrong(invalid);
    if (filled.length === 0) return setMessage('Trag mindestens einen Wert ein.');
    if (invalid.length > 0) {
      const names = invalid.map((id) => findMarker(id)?.label).join(', ');
      return setMessage(`Kaum möglich: ${names}. Stimmen Zahl und Einheit?`);
    }
    if (!isDayKey(day) || day > today) {
      return setMessage('Wähl ein Datum, das nicht in der Zukunft liegt.');
    }
    await saveBloodValues(
      filled.map(([marker, { text, unit, labMin, labMax }]): Omit<BloodValue, 'id'> => {
        const isLab = findMarker(marker)?.dependsOnLab;
        return {
          marker,
          day,
          value: parseDecimal(text) ?? 0,
          unit,
          ...(isLab && labMin !== undefined && { labMin }),
          ...(isLab && labMax !== undefined && { labMax }),
        };
      }),
    );
    showToast({ text: `${filled.length} ${filled.length === 1 ? 'Wert' : 'Werte'} gespeichert` });
    goBack();
  };

  return (
    <main className="screen body detail lab-report">
      <header className="toolbar">
        <BackButton />
      </header>
      <h1>Befund erfassen</h1>
      <TextScan label="Foto oder Screenshot lesen" onRead={fill} />
      <form noValidate onSubmit={(event) => void save(event)}>
        <label className="field">
          Blutentnahme
          <input
            type="date"
            value={day}
            max={today}
            onChange={(event) => setDay(event.target.value)}
          />
        </label>
        {groupsFor(person).map(([label, ids]) => (
          <fieldset key={label}>
            <legend>{label}</legend>
            {ids.map((id) => {
              const marker = findMarker(id);
              return (
                marker && (
                  <ValueRow
                    key={id}
                    marker={marker}
                    draft={drafts[id] ?? emptyDraft(marker)}
                    isWrong={wrong.includes(id)}
                    onChange={(draft) => setDrafts({ ...drafts, [id]: draft })}
                  />
                )
              );
            })}
          </fieldset>
        ))}
        <div className="save-bar">
          <p role="status">{message}</p>
          <button type="submit" className="button">
            Speichern
          </button>
        </div>
      </form>
      <MoreInfo
        notes={[
          {
            title: 'Dein Foto',
            text: 'Es bleibt auf deinem Handy, wird dort gelesen und nicht gespeichert.',
          },
        ]}
      />
    </main>
  );
}
