import { useId, type KeyboardEvent, type ReactNode } from 'react';
import type { Sex } from '../../domain/needs';
import { labelsOf, type Theme, type ThemeId } from '../../domain/themes';
import { petalPath, petalShade, petalVeins, pointAt } from '../../ui/bloomGeometry';
import { formatPercent } from '../../ui/format';

const RADIUS = 112;
const SHORTEST = 0.46;
const WIDTH = 46;
const LABEL_DISTANCE = RADIUS + 13;
/** Freie Mitte für die Zahl. */
const HEART_RADIUS = 38;
const DIMMED = 0.72;
/** [Spitze, Ansatz] je Blatt: Hormone lila, Blut rosa, Kraft apricot. */
const COLORS: Record<ThemeId, readonly [tip: string, base: string]> = {
  schilddruese: ['#ddd0f5', '#8d74c9'],
  sexualhormone: ['#e4d0f2', '#a578c4'],
  stress: ['#d2d6f7', '#7f8bd0'],
  schlaf: ['#cfd9f6', '#6f86c6'],
  blutzucker: ['#f3cfe6', '#c072a6'],
  saettigung: ['#fbd5d6', '#e07f97'],
  calcium: ['#f7e3bd', '#dba95f'],
  blutbildung: ['#f9c9d3', '#d56b8c'],
  blutfette: ['#fbd0cd', '#dd7383'],
  blutdruck: ['#fcdccb', '#e88d7c'],
  energie: ['#fde2c4', '#eb9b74'],
  knochen: ['#f7e3bd', '#dba95f'],
  abwehr: ['#f7d9c0', '#d98d62'],
};

interface BodyBloomProps {
  themes: readonly Theme[];
  sex: Sex;
  /** Versorgung je Thema, `null` ohne genügend Daten. */
  supply: Record<ThemeId, number | null>;
  selected: ThemeId | null;
  focus?: ThemeId;
  onSelect: (id: ThemeId) => void;
  /** Mitte der Blüte. */
  children: ReactNode;
}

const anchorFor = (x: number) => (Math.abs(x) < 20 ? 'middle' : x > 0 ? 'start' : 'end');

/** Ein Blatt pro Thema: je länger, desto besser versorgt das Essen diesen Teil des Körpers. */
export function BodyBloom({
  themes,
  sex,
  supply,
  selected,
  focus,
  onSelect,
  children,
}: BodyBloomProps) {
  const id = useId();
  return (
    <svg className="body-bloom" viewBox="-195 -150 390 300" role="group" aria-label="Themen">
      {themes.map((theme, index) => {
        const { label: name, petalLabel } = labelsOf(theme, sex);
        const share = supply[theme.id];
        const angle = (index * 360) / themes.length;
        const length = RADIUS * (SHORTEST + (1 - SHORTEST) * (share ?? 0));
        const width = WIDTH * (0.62 + 0.38 * (share ?? 0));
        const [tip, base] = COLORS[theme.id];
        const label = pointAt(angle, LABEL_DISTANCE);
        const isSelected = theme.id === selected;
        const state = share === null ? 'noch offen' : `${formatPercent(share)} versorgt`;
        return (
          <g
            key={theme.id}
            className="body-petal"
            role="button"
            tabIndex={0}
            aria-pressed={isSelected}
            aria-label={`${name}, ${state}${theme.id === focus ? ', im Fokus' : ''}`}
            onClick={() => onSelect(theme.id)}
            onKeyDown={(event: KeyboardEvent) => {
              if (event.key !== 'Enter' && event.key !== ' ') return;
              event.preventDefault();
              onSelect(theme.id);
            }}
          >
            <linearGradient
              id={`${id}${theme.id}`}
              gradientUnits="userSpaceOnUse"
              x1="0"
              y1={-length * 0.2}
              x2="0"
              y2={-length}
            >
              <stop offset="0" stopColor={base} />
              <stop offset="1" stopColor={tip} />
            </linearGradient>
            <g
              transform={`rotate(${angle})`}
              opacity={isSelected || selected === null ? 1 : DIMMED}
            >
              <path className="body-petal-hit" d={petalPath(RADIUS + 6, WIDTH + 6)} />
              <path className="body-petal-outline" d={petalPath(RADIUS, WIDTH)} />
              <g className="bloom-grow" style={{ animationDelay: `${index * 45}ms` }}>
                <path d={petalPath(length, width)} fill={`url(#${id}${theme.id})`} />
                <path d={petalShade(length, width)} fill={base} opacity=".28" />
                <path d={petalVeins(length, width)} fill="none" stroke={base} strokeOpacity=".55" />
              </g>
            </g>
            <text
              className="body-petal-label"
              x={label.x}
              y={label.y + 5}
              textAnchor={anchorFor(label.x)}
            >
              {petalLabel}
            </text>
          </g>
        );
      })}
      {/* Zuletzt gezeichnet, sonst verdecken die Nachbarblätter den Umriss. */}
      {selected !== null && (
        <path
          className="body-petal-selected"
          d={petalPath(RADIUS, WIDTH)}
          transform={`rotate(${(themes.findIndex((theme) => theme.id === selected) * 360) / themes.length})`}
        />
      )}
      <circle r={HEART_RADIUS} fill="#f5d98b" className="bloom-heart" />
      {children}
    </svg>
  );
}
