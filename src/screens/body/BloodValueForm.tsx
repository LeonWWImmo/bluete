import { useState, type FormEvent } from 'react';
import { saveBloodValue } from '../../data/repository';
import { isPlausible, type BloodValue, type Marker, type Person } from '../../domain/bloodMarkers';
import { dayKey, isDayKey } from '../../domain/days';
import { ADULT_AGE } from '../../domain/needs';
import { DecimalInput, Segments } from '../../ui/controls';
import { parseDecimal } from '../../ui/format';

/** Ein Befund hat ein Datum für alle Werte, darum merkt sich das Formular das letzte. */
let lastDay: string | null = null;

const toText = (value: number | undefined) => value?.toString() ?? '';

interface BloodValueFormProps {
  marker: Marker;
  person: Person;
  /** Letzter Wert: Einheit und Laborbereich sind meist gleich geblieben. */
  previous?: BloodValue;
  /** Eintrag, der korrigiert wird. */
  editing?: BloodValue;
  onSaved?: () => void;
}

export function BloodValueForm({
  marker,
  person,
  editing,
  previous = editing,
  onSaved,
}: BloodValueFormProps) {
  const today = dayKey(new Date());
  const [value, setValue] = useState(toText(editing?.value));
  const [unit, setUnit] = useState(previous?.unit ?? marker.units[0].unit);
  const [day, setDay] = useState(editing?.day ?? lastDay ?? today);
  const [labMin, setLabMin] = useState(toText(previous?.labMin));
  const [labMax, setLabMax] = useState(toText(previous?.labMax));
  const [error, setError] = useState('');
  const asksLabRange = marker.dependsOnLab ?? person.age < ADULT_AGE;

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const amount = parseDecimal(value);
    const min = labMin.trim() ? parseDecimal(labMin) : undefined;
    const max = labMax.trim() ? parseDecimal(labMax) : undefined;
    if (amount === null) return setError('Gib den Wert als Zahl ein, zum Beispiel 42 oder 5.4.');
    if (!isPlausible(marker, amount, unit)) {
      return setError('Dieser Wert ist kaum möglich. Stimmt die Einheit?');
    }
    if (min === null || max === null || (min !== undefined && max !== undefined && min >= max)) {
      return setError(
        'Der Bereich vom Labor stimmt nicht. Links die kleinere Zahl, rechts die grössere.',
      );
    }
    if (!isDayKey(day) || day > today)
      return setError('Wähl ein Datum, das nicht in der Zukunft liegt.');
    lastDay = day;
    await saveBloodValue(
      {
        marker: marker.id,
        day,
        value: amount,
        unit,
        ...(asksLabRange && min !== undefined && { labMin: min }),
        ...(asksLabRange && max !== undefined && { labMax: max }),
      },
      editing?.id,
    );
    onSaved?.();
  };

  return (
    <form className="value-form" noValidate onSubmit={(event) => void save(event)}>
      <DecimalInput label="Wert" unit={unit} value={value} onChange={setValue} />
      {marker.units.length > 1 && (
        <Segments
          label="Einheit"
          options={marker.units.map((entry) => [entry.unit, entry.unit] as const)}
          value={unit}
          onChange={setUnit}
        />
      )}
      <label className="field">
        Blutentnahme
        <input
          type="date"
          value={day}
          max={today}
          onChange={(event) => setDay(event.target.value)}
        />
      </label>
      {asksLabRange && (
        <fieldset className="lab-range">
          <legend>
            Normalbereich auf deinem Befund
            {marker.bands ? ', falls angegeben' : ''}
          </legend>
          <div>
            <DecimalInput label="von" value={labMin} onChange={setLabMin} />
            <DecimalInput label="bis" value={labMax} onChange={setLabMax} />
          </div>
        </fieldset>
      )}
      <p className="error" role="alert">
        {error}
      </p>
      <button type="submit" className="button">
        Speichern
      </button>
    </form>
  );
}
