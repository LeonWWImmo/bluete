import { useRef, useState } from 'react';
import { formatMl, LITRE, type Unit } from '../domain/amounts';
import { goBack } from '../router';
import { Icon } from './Icon';

export const BackButton = () => (
  <button type="button" className="round-button" aria-label="Zurück" onClick={goBack}>
    <Icon name="back" />
  </button>
);

interface DecimalInputProps {
  label: string;
  unit?: string;
  value: string;
  onChange: (value: string) => void;
}

/** Text statt type="number": So geht auf jedem Handy das Komma. */
export function DecimalInput({ label, unit, value, onChange }: DecimalInputProps) {
  return (
    <label className="field">
      {label}
      <span>
        <input
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
        {unit}
      </span>
    </label>
  );
}

interface SliderProps {
  label: string;
  value: number;
  unit: string;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
}

export function Slider({ label, value, unit, min, max, step = 1, onChange }: SliderProps) {
  // Scrollt der Finger weiter, war der Regler nicht gemeint: zurück zum Wert davor.
  const before = useRef(value);
  return (
    <label className="slider">
      <span className="slider-text">
        {label}
        <span>
          <b>{value.toLocaleString('de-CH')}</b> {unit}
        </span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onPointerDown={() => (before.current = value)}
        onPointerCancel={() => onChange(before.current)}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  );
}

interface SegmentsProps<T extends string> {
  label: string;
  options: readonly (readonly [value: T, label: string])[];
  value: T | null;
  onChange: (value: T) => void;
}

export function Segments<T extends string>({ label, options, value, onChange }: SegmentsProps<T>) {
  return (
    <div className="segments" role="group" aria-label={label}>
      {options.map(([option, text]) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === value}
          onClick={() => onChange(option)}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

const MAX_GRAMS = 3000;
const stepFor = (amount: number, unit: Unit) =>
  unit === 'ml' ? (amount < 100 ? 10 : 50) : amount < 20 ? 1 : amount < 200 ? 5 : 10;

interface GramsInputProps {
  grams: number;
  unit?: Unit;
  onChange: (grams: number) => void;
}

export function GramsInput({ grams, unit = 'g', onChange }: GramsInputProps) {
  // Beim Tippen darf das Feld kurz leer sein, die letzte gültige Menge bleibt solange stehen.
  const [draft, setDraft] = useState<string | null>(null);
  const set = (value: number) => onChange(Math.max(1, Math.min(MAX_GRAMS, Math.round(value))));
  const step = (value: number) => {
    setDraft(null);
    set(value);
  };
  return (
    <div className="grams">
      <button
        type="button"
        aria-label="Weniger"
        onClick={() => step(grams - stepFor(grams - 1, unit))}
      >
        <Icon name="minus" />
      </button>
      <label>
        <input
          type="number"
          inputMode="numeric"
          aria-label={unit === 'g' ? 'Menge in Gramm' : 'Menge in Milliliter'}
          value={draft ?? grams}
          onClick={(event) => event.currentTarget.select()}
          onChange={(event) => {
            const value = Number(event.target.value);
            setDraft(event.target.value);
            if (value > 0) set(value);
          }}
          onBlur={() => setDraft(null)}
        />
        {unit}
        {unit === 'ml' && grams >= LITRE && <small>{formatMl(grams)}</small>}
      </label>
      <button type="button" aria-label="Mehr" onClick={() => step(grams + stepFor(grams, unit))}>
        <Icon name="plus" />
      </button>
    </div>
  );
}
