import { useLiveQuery } from 'dexie-react-hooks';
import { useState, type FormEvent } from 'react';
import { addSupplement, allSupplements, stopSupplement } from '../../data/repository';
import { dayKey, formatShortDate, isDayKey, parseDay } from '../../domain/days';
import { VALUE_INFO, type NutrientTotals } from '../../domain/nutrients';
import {
  exceedsLimit,
  isActiveOn,
  SUPPLEMENT_KEYS,
  supplementTotals,
  UPPER_LIMITS,
  type Supplement,
  type SupplementKey,
} from '../../domain/supplements';
import { usePerson } from '../../hooks/usePerson';
import { DecimalInput } from '../../ui/controls';
import { formatNumber, parseDecimal } from '../../ui/format';
import { Sheet } from '../../ui/Sheet';

interface SupplementProps {
  targets: NutrientTotals;
  /** Durchschnitt pro Tag ohne Präparate. */
  fromFood: NutrientTotals | undefined;
  isAdult: boolean;
}

function SupplementForm({
  targets,
  fromFood,
  isAdult,
  active,
  onSaved,
}: SupplementProps & { active: readonly Supplement[]; onSaved: () => void }) {
  const { neutral } = usePerson().rules;
  const today = dayKey(new Date());
  const [key, setKey] = useState<SupplementKey>('D');
  const [text, setText] = useState('');
  const [from, setFrom] = useState(today);
  const [error, setError] = useState('');
  const { label, unit } = VALUE_INFO[key];
  const amount = parseDecimal(text);
  const limit = UPPER_LIMITS[key];
  const taken = supplementTotals(active, today)[key];
  const total = taken + (amount ?? 0);
  const isOverAlone = limit !== undefined && total > limit;
  const together = [
    ...(taken > 0 ? ['dem, was du schon nimmst,'] : []),
    ...(isOverAlone ? [] : ['deinem Essen']),
  ].join(' und ');

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!amount) return setError('Gib die Menge pro Tag als Zahl ein.');
    if (!isDayKey(from) || from > today)
      return setError('Wähl ein Datum, das nicht in der Zukunft liegt.');
    await addSupplement({ key, amount, from });
    onSaved();
  };

  return (
    <form className="value-form" noValidate onSubmit={(event) => void save(event)}>
      <div className="chips" role="group" aria-label="Nährstoff">
        {SUPPLEMENT_KEYS.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={option === key}
            onClick={() => setKey(option)}
          >
            {option === 'omega3' ? 'Omega-3' : VALUE_INFO[option].label}
          </button>
        ))}
      </div>
      <DecimalInput label="Menge pro Tag" unit={unit} value={text} onChange={setText} />
      <p className="hint">
        Tagesbedarf {formatNumber(targets[key])} {unit}
        {key === 'D' && '. 40 IE sind 1 µg, 800 IE also 20 µg'}
        {key === 'omega3' && '. Zähl nur EPA und DHA, nicht das ganze Öl'}
      </p>
      {amount !== null && limit !== undefined && exceedsLimit(key, total, fromFood?.[key]) && (
        <p className="error" role="status">
          {together ? `Zusammen mit ${together} über` : 'Über'} der Obergrenze von{' '}
          {formatNumber(limit)} {unit} pro Tag. Nimm so viel {label} nur auf ärztlichen Rat.
        </p>
      )}
      {key === 'Fe' && neutral.includes('Fe') && (
        <p className="error" role="status">
          Bei dir nur, wenn ein Eisenmangel gemessen ist und die Praxis es verordnet.
        </p>
      )}
      {!isAdult && (
        <p className="error">
          Unter 18 Jahren sind die Obergrenzen tiefer. Frag zuerst in der Praxis.
        </p>
      )}
      <label className="field">
        Täglich seit
        <input
          type="date"
          value={from}
          max={today}
          onChange={(event) => setFrom(event.target.value)}
        />
      </label>
      <p className="error" role="alert">
        {error}
      </p>
      <button type="submit" className="button">
        Hinzufügen
      </button>
    </form>
  );
}

/** Präparate zählen jeden Tag mit, ohne dass man sie einzeln einträgt. */
export function SupplementSection(props: SupplementProps) {
  const [isAdding, setIsAdding] = useState(false);
  const today = dayKey(new Date());
  const active = useLiveQuery(allSupplements)?.filter((entry) => isActiveOn(entry, today));
  return (
    <section className="body-section">
      <h2>Ergänzungsmittel</h2>
      {active?.length === 0 && <p>Was du täglich nimmst, zählt automatisch mit.</p>}
      {active?.map((supplement) => {
        const { label, unit } = VALUE_INFO[supplement.key];
        return (
          <div key={supplement.id} className="body-row">
            <span>
              <b>{label}</b>
              {formatNumber(supplement.amount)} {unit} pro Tag, seit{' '}
              {formatShortDate(parseDay(supplement.from))}
            </span>
            <button
              type="button"
              className="link"
              aria-label={`${label} absetzen`}
              onClick={() => void stopSupplement(supplement, today)}
            >
              Absetzen
            </button>
          </div>
        );
      })}
      <button type="button" className="button quiet" onClick={() => setIsAdding(true)}>
        Hinzufügen
      </button>
      {isAdding && (
        <Sheet label="Ergänzungsmittel hinzufügen" onClose={() => setIsAdding(false)}>
          <h2>Was nimmst du?</h2>
          <SupplementForm {...props} active={active ?? []} onSaved={() => setIsAdding(false)} />
        </Sheet>
      )}
    </section>
  );
}
