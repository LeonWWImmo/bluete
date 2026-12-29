import { Icon } from './Icon';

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

const MAX_GRAMS = 2000;
const stepFor = (grams: number) => (grams < 20 ? 1 : grams < 200 ? 5 : 10);

interface GramsInputProps {
  grams: number;
  onChange: (grams: number) => void;
}

export function GramsInput({ grams, onChange }: GramsInputProps) {
  const set = (value: number) => onChange(Math.max(1, Math.min(MAX_GRAMS, Math.round(value) || 1)));
  return (
    <div className="grams">
      <button type="button" aria-label="Weniger" onClick={() => set(grams - stepFor(grams - 1))}>
        <Icon name="minus" />
      </button>
      <label>
        <input
          type="number"
          inputMode="numeric"
          aria-label="Menge in Gramm"
          value={grams}
          onFocus={(event) => event.target.select()}
          onChange={(event) => set(Number(event.target.value))}
        />
        g
      </label>
      <button type="button" aria-label="Mehr" onClick={() => set(grams + stepFor(grams))}>
        <Icon name="plus" />
      </button>
    </div>
  );
}
