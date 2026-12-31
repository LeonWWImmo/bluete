import { useId, type CSSProperties } from 'react';
import { NUTRIENTS } from '../domain/nutrients';
import { PETAL_COLORS, petalPath } from './bloomGeometry';

const MIN_PETALS = 6;
const MAX_PETALS = 12;
const LENGTH = 46;

/** Eine Blüte, die mit jedem erledigten Schritt ein Blatt weiter aufgeht. */
export function ProgressBloom({
  done,
  total,
  size,
}: {
  done: number;
  total: number;
  size: number;
}) {
  const count = Math.min(MAX_PETALS, Math.max(MIN_PETALS, total));
  const id = useId();
  const open = total === 0 ? 0 : (done / total) * count;
  return (
    <svg
      className="progress-bloom"
      width={size}
      height={size}
      viewBox="-50 -50 100 100"
      data-full={(total > 0 && done >= total) || undefined}
      aria-hidden="true"
    >
      {Array.from({ length: count }, (_, index) => {
        const [tip, base] = PETAL_COLORS[NUTRIENTS[index % NUTRIENTS.length].key];
        const path = petalPath(LENGTH, (LENGTH * 2.3) / count);
        const share = Math.max(0, Math.min(1, open - index));
        return (
          <g key={index} transform={`rotate(${(index * 360) / count})`}>
            <linearGradient id={`${id}-${index}`} x1="0" y1="1" x2="0" y2="0">
              <stop offset="0.2" stopColor={base} />
              <stop offset="1" stopColor={tip} />
            </linearGradient>
            <path
              d={path}
              fill="none"
              stroke={base}
              strokeWidth="1"
              strokeDasharray="2 4"
              opacity={1 - share}
            />
            <path
              className="progress-petal"
              d={path}
              fill={`url(#${id}-${index})`}
              style={{ '--open': share } as CSSProperties}
            />
          </g>
        );
      })}
      <circle r="9" fill="#f5d98b" />
    </svg>
  );
}
