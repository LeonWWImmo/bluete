import { fulfilment, type Check } from '../domain/health';
import { PETAL_COLORS, petalPath } from './bloomGeometry';

const MIN_PETALS = 5;
const RADIUS = 46;
const SHORTEST = 0.36;

/** Kleine Blüte für ein Thema: volle Blätter heissen "im guten Bereich". */
export function Blossom({ checks, size }: { checks: readonly Check[]; size: number }) {
  // Bei wenigen Nährstoffen wiederholen sich die Blätter, damit immer eine ganze Blüte entsteht.
  const count = checks.length * Math.ceil(MIN_PETALS / checks.length);
  const petals = Array.from({ length: count }, (_, index) => checks[index % checks.length]);
  return (
    <svg
      className="blossom"
      width={size}
      height={size}
      viewBox="-50 -50 100 100"
      aria-hidden="true"
    >
      {petals.map((check, index) => {
        const [tip, base] = PETAL_COLORS[check.key];
        const length = RADIUS * (SHORTEST + (1 - SHORTEST) * fulfilment(check));
        const width = (length * 2.1) / count;
        const isKnown = check.state !== 'unklar';
        return (
          <path
            key={index}
            transform={`rotate(${(index * 360) / count})`}
            d={petalPath(length, width)}
            fill={isKnown ? (index % 2 ? tip : base) : 'none'}
            stroke={base}
            strokeWidth={isKnown ? 0 : 1.5}
            strokeDasharray="2 4"
          />
        );
      })}
      <circle r="9" fill="#f5d98b" />
    </svg>
  );
}
