import { useId, type KeyboardEvent, type ReactNode } from 'react';
import { VALUE_INFO, type NutrientKey } from '../domain/nutrients';
import {
  buildPetals,
  petalPath,
  petalShade,
  petalVeins,
  pointAt,
  type BloomShape,
  type Petal,
} from './bloomGeometry';
import { formatPercent } from './format';

interface BloomLabels {
  size?: number;
  text?: (key: NutrientKey) => string;
  distance?: (petalLength: number) => number;
}

interface BloomProps extends BloomShape {
  shares: Record<NutrientKey, number>;
  /** Kleine Blüten im Kalender verzichten auf Verläufe und Adern. */
  simple?: boolean;
  /** Gestrichelte Umrisse zeigen 100 %. */
  outline?: boolean;
  animate?: boolean;
  labels?: BloomLabels;
  selected?: NutrientKey | null;
  onSelect?: (key: NutrientKey) => void;
  children?: ReactNode;
}

const DIMMED_OPACITY = 0.35;

function PetalShape({ petal, gradientId }: { petal: Petal; gradientId?: string }) {
  const { length, width, tip, base, isMineral } = petal;
  if (!gradientId) return <path d={petalPath(length, width)} fill={isMineral ? base : tip} />;
  return (
    <>
      <linearGradient
        id={gradientId}
        gradientUnits="userSpaceOnUse"
        x1="0"
        y1={-length * 0.2}
        x2="0"
        y2={-length}
      >
        <stop offset="0" stopColor={base} />
        <stop offset="1" stopColor={tip} />
      </linearGradient>
      <path d={petalPath(length, width)} fill={`url(#${gradientId})`} />
      <path d={petalShade(length, width)} fill={base} opacity=".28" />
      <path d={petalVeins(length, width)} fill="none" stroke={base} strokeOpacity=".55" />
    </>
  );
}

/** Zwölf Blätter für zwölf Nährstoffe. Zeichnet um den Nullpunkt, Platzierung über das SVG. */
export function Bloom({
  shares,
  simple = false,
  outline = false,
  animate = false,
  labels,
  selected,
  onSelect,
  children,
  ...shape
}: BloomProps) {
  const id = useId();
  const petals = buildPetals(shares, shape);
  // Mineralstoffe liegen hinten, Vitamine vorne.
  const layered = [...petals].sort((a, b) => Number(b.isMineral) - Number(a.isMineral));

  const interaction = (key: NutrientKey) =>
    onSelect && {
      role: 'button',
      tabIndex: 0,
      'aria-label': `${VALUE_INFO[key].label}, ${formatPercent(shares[key])}`,
      'aria-pressed': selected === key,
      onClick: () => onSelect(key),
      onKeyDown: (event: KeyboardEvent) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        onSelect(key);
      },
    };

  return (
    <g className="bloom">
      {outline &&
        buildPetals(
          Object.fromEntries(petals.map(({ key }) => [key, 1])) as typeof shares,
          shape,
        ).map(({ key, angle, length, width }) => (
          <path
            key={key}
            className="bloom-outline"
            transform={`rotate(${angle})`}
            d={petalPath(length, width)}
          />
        ))}
      {layered.map((petal, index) => (
        <g
          key={petal.key}
          className={onSelect ? 'bloom-petal' : undefined}
          transform={`rotate(${petal.angle})`}
          opacity={selected && selected !== petal.key ? DIMMED_OPACITY : 1}
          {...interaction(petal.key)}
        >
          <g
            className={animate ? 'bloom-grow' : undefined}
            style={animate ? { animationDelay: `${index * 45}ms` } : undefined}
          >
            <PetalShape petal={petal} gradientId={simple ? undefined : `${id}${petal.key}`} />
          </g>
        </g>
      ))}
      {children}
      {labels &&
        petals.map(({ key, angle, length }) => {
          const distance = labels.distance?.(length) ?? Math.max(shape.radius + 17, length + 15);
          const { x, y } = pointAt(angle, distance);
          return (
            <text
              key={key}
              className="bloom-label"
              x={x}
              y={y + 5}
              fontSize={labels.size ?? 14}
              aria-hidden="true"
            >
              {labels.text?.(key) ?? key}
            </text>
          );
        })}
    </g>
  );
}

interface HeartProps {
  /** Fortschritt der Staubblätter, 0 bis 1. */
  progress: number;
  value: string;
  caption: string;
  radius?: number;
}

const STAMENS = 36;

export function Heart({ progress, value, caption, radius = 45 }: HeartProps) {
  return (
    <g className="bloom-heart">
      <circle r={radius + 1} cy="3" fill="#0b2a20" opacity=".2" />
      <circle r={radius} fill="#f5d98b" />
      {Array.from({ length: STAMENS }, (_, index) => {
        const { x, y } = pointAt((index / STAMENS) * 360, radius - 7);
        const reached = index / STAMENS < progress;
        return (
          <circle
            key={index}
            cx={x}
            cy={y}
            r={reached ? 2.6 : 1.7}
            fill={reached ? '#b9762a' : '#d9bd6d'}
          />
        );
      })}
      <text className="bloom-value" y="6" fontSize={value.length > 5 ? 22 : 27}>
        {value}
      </text>
      <text className="bloom-caption" y="21">
        {caption}
      </text>
    </g>
  );
}
