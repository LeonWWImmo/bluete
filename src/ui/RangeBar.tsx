import type { Band } from '../domain/bloodMarkers';

interface RangeBarProps {
  bands: readonly Band[];
  value: number;
  /** Grenze in der Einheit, die auf dem Befund steht. */
  formatLimit: (limit: number) => string;
}

/** Position innerhalb eines Bereichs, 0 bis 1. Der letzte Bereich ist nach oben offen. */
function positionIn(value: number, from: number, to: number): number {
  const share =
    to === Infinity ? 1 - from / Math.max(value, from || 1) : (value - from) / (to - from);
  return Math.min(0.94, Math.max(0.06, share));
}

/** Alle Bereiche gleich breit: Es zählt, in welchem der Wert liegt, nicht der genaue Abstand. */
export function RangeBar({ bands, value, formatLimit }: RangeBarProps) {
  const active = bands.findIndex(({ below }) => value < below);
  const from = active > 0 ? bands[active - 1].below : 0;
  const left = ((active + positionIn(value, from, bands[active].below)) / bands.length) * 100;
  return (
    <div className="range" aria-hidden="true">
      <span className="range-marker" style={{ left: `${left}%` }} />
      <div className="range-bands">
        {bands.map(({ below, level }) => (
          <span key={below} data-level={level}>
            {below !== Infinity && <small>{formatLimit(below)}</small>}
          </span>
        ))}
      </div>
    </div>
  );
}
