import { formatShortDate, parseDay } from '../domain/days';
import { formatRounded } from './format';

interface TrendProps {
  points: readonly { day: string; value: number }[];
  /** Guter Bereich als Fläche, offene Seiten reichen bis zum Rand. */
  good?: { from: number; to: number };
  label: string;
}

const WIDTH = 342;
const HEIGHT = 150;
const PADDING = { x: 22, top: 26, bottom: 26 };

/** Verlauf mehrerer Messungen, die Abstände entsprechen der Zeit. */
export function Trend({ points, good, label }: TrendProps) {
  const times = points.map(({ day }) => parseDay(day).getTime());
  const values = points.map(({ value }) => value);
  // Nur die nähere Grenze zählt für den Ausschnitt, eine ferne würde die Linie platt drücken.
  const latest = values[values.length - 1];
  const [nearest] = [good?.from ?? 0, good?.to ?? Infinity]
    .filter((limit) => limit > 0 && limit < Infinity)
    .sort((a, b) => Math.abs(a - latest) - Math.abs(b - latest));
  const shown = nearest === undefined ? values : [...values, nearest];
  const low = Math.min(...shown);
  const high = Math.max(...shown);
  const margin = (high - low) * 0.25 || high * 0.1 || 1;
  const [min, max] = [low - margin, high + margin];
  const [start, end] = [times[0], times[times.length - 1]];

  const x = (time: number) =>
    PADDING.x + ((time - start) / (end - start || 1)) * (WIDTH - 2 * PADDING.x);
  const y = (value: number) =>
    HEIGHT -
    PADDING.bottom -
    ((Math.min(max, Math.max(min, value)) - min) / (max - min)) *
      (HEIGHT - PADDING.top - PADDING.bottom);
  const last = points.length - 1;
  /** Die Zahl weicht der Linie aus: Geht es zum Nachbarn hinauf, steht sie darunter. */
  const isBelow = (index: number) => values[index === 0 ? 1 : last - 1] > values[index];
  // Knapp unter dem guten Bereich steht die Zahl unter dem Punkt, damit sie die Fläche nicht berührt.
  const labelOffset = (value: number, index: number) =>
    isBelow(index) || (good && value < good.from && y(value) < HEIGHT / 2) ? 21 : -11;

  return (
    <svg className="trend" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={label}>
      {good && (
        <rect
          className="trend-good"
          x="0"
          width={WIDTH}
          y={y(good.to)}
          height={Math.max(0, y(good.from) - y(good.to))}
          rx="6"
        />
      )}
      <polyline points={points.map(({ value }, i) => `${x(times[i])},${y(value)}`).join(' ')} />
      {points.map(({ day, value }, index) => (
        <g key={day}>
          <circle cx={x(times[index])} cy={y(value)} r="5">
            <title>{`${formatShortDate(parseDay(day))}: ${formatRounded(value)}`}</title>
          </circle>
          {(index === 0 || index === last) && (
            <>
              <text
                x={x(times[index])}
                y={y(value) + labelOffset(value, index)}
                data-end={index === last || undefined}
              >
                {formatRounded(value)}
              </text>
              <text
                className="trend-date"
                x={x(times[index])}
                y={HEIGHT - 6}
                data-end={index === last || undefined}
              >
                {formatShortDate(parseDay(day))}
              </text>
            </>
          )}
        </g>
      ))}
    </svg>
  );
}
