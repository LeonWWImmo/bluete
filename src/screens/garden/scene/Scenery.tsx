import type { Light, Season } from '../../../domain/plants';

export const WIDTH = 390;
export const HEIGHT = 322;
export const TREE = { x: 62, y: 166 };
export const POND = { x: 322, y: 282 };

const SKY: Record<Light, readonly [top: string, bottom: string]> = {
  tag: ['#bfe0ea', '#fdf1ea'],
  abend: ['#b9a4d6', '#fbd3b4'],
  nacht: ['#1b3350', '#5d7f95'],
};

interface Ground {
  far: string;
  middle: string;
  near: string;
  leaves: readonly [string, string];
}
const GROUND: Record<Season, Ground> = {
  fruehling: { far: '#c3dfb0', middle: '#a8d092', near: '#93c17e', leaves: ['#f4c3cf', '#f9dbe0'] },
  sommer: { far: '#b5d7a0', middle: '#98c582', near: '#83b46f', leaves: ['#5f9e5c', '#7cb56f'] },
  herbst: { far: '#e6d3a0', middle: '#d3c084', near: '#bdb174', leaves: ['#d98344', '#ebae5b'] },
  winter: { far: '#eef4f6', middle: '#e0ebef', near: '#d3e2e8', leaves: ['#dbe8ed', '#f4f9fb'] },
};

/** Was vom Himmel kommt. Nach einigen Runden ist Ruhe, das schont Augen und Akku. */
const FALLING: Partial<Record<Season, readonly [string, string]>> = {
  winter: ['#ffffff', '#ffffff'],
  herbst: ['#d98344', '#ebae5b'],
  fruehling: ['#f4c3cf', '#fbe3e7'],
};
const FLAKES = Array.from({ length: 12 }, (_, index) => ({
  x: (index * 97 + 31) % WIDTH,
  delay: -((index * 53) % 90) / 10,
  size: 1.8 + (index % 3) * 0.8,
}));
const STARS = Array.from({ length: 16 }, (_, index) => ({
  x: (index * 149 + 40) % WIDTH,
  y: 10 + ((index * 37) % 84),
}));

export function Sky({ light }: { light: Light }) {
  const [top, bottom] = SKY[light];
  return (
    <>
      <linearGradient id="himmel" x1="0" y1="0" x2="0" y2="1">
        <stop stopColor={top} />
        <stop offset="1" stopColor={bottom} />
      </linearGradient>
      <rect width={WIDTH} height="190" fill="url(#himmel)" />
      {light === 'nacht' ? (
        <>
          {STARS.map(({ x, y }, index) => (
            <circle
              key={index}
              cx={x}
              cy={y}
              r={index % 4 ? 0.9 : 1.5}
              fill="#fdf1ea"
              opacity="0.8"
            />
          ))}
          <circle cx="312" cy="48" r="20" fill="#fdf1ea" />
          <circle cx="303" cy="42" r="18" fill="#22405d" />
        </>
      ) : (
        <>
          <circle cx="312" cy={light === 'abend' ? 104 : 48} r="38" fill="#fff3d1" opacity="0.5" />
          <circle
            cx="312"
            cy={light === 'abend' ? 104 : 48}
            r="23"
            fill={light === 'abend' ? '#f7b787' : '#f8dc8f'}
          />
          <g fill="#fff" opacity="0.8">
            <path d="M150 52a13 13 0 0 1 25 -4a11 11 0 0 1 20 5a8 8 0 0 1 1 15h-44a8 8 0 0 1 -2 -16Z" />
            <path d="M232 92a9 9 0 0 1 17 -3a8 8 0 0 1 14 4a5 5 0 0 1 0 10h-30a5.500 5.500 0 0 1 -1 -11Z" />
          </g>
        </>
      )}
    </>
  );
}

export function Meadow({ season }: { season: Season }) {
  const { far, middle, near } = GROUND[season];
  return (
    <>
      <path d="M0 142Q70 106 160 132T390 116V322H0Z" fill={far} />
      <path d="M0 164Q110 136 220 156T390 146V322H0Z" fill={middle} />
      <path d="M0 222Q120 200 240 216T390 208V322H0Z" fill={near} />
    </>
  );
}

/** Der Teich füllt sich mit dem, was heute getrunken wurde. */
export function Pond({ share, season }: { share: number; season: Season }) {
  const { x, y } = POND;
  const size = 0.3 + 0.7 * Math.min(1, share);
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse rx="60" ry="24" fill={season === 'winter' ? '#bccfd7' : '#8a8f5f'} opacity="0.7" />
      <g className="pond-water" style={{ transform: `scale(${size})` }}>
        <ellipse rx="55" ry="20.500" fill="#7fbcd4" />
        <ellipse cx="-8" cy="-5" rx="34" ry="9" fill="#a7d5e4" opacity="0.75" />
        <path
          d="M-26 6h16M6 10h20"
          stroke="#fff"
          strokeWidth="1.800"
          strokeLinecap="round"
          opacity="0.7"
        />
      </g>
      <path
        d="M54 -4V-30M60 0V-24M48 -8V-22"
        stroke="#6f9a5c"
        strokeWidth="2.200"
        strokeLinecap="round"
      />
      <path d="M54 -30v-9M60 -24v-8" stroke="#8a5f42" strokeWidth="4.500" strokeLinecap="round" />
    </g>
  );
}

const trunkOf = (level: number) => 12 + level * 8;
const crownOf = (level: number) => 7 + level * 3.1;
/** Wo ein Vogel zuoberst sitzt und wo die Eule im Laub hockt. */
export const treeTop = (level: number) => TREE.y - trunkOf(level) - crownOf(level) * 1.5;
export const treeHeart = (level: number) => TREE.y - trunkOf(level) + crownOf(level) * 0.4;

export function Tree({ level, season }: { level: number; season: Season }) {
  if (level === 0) return null;
  const trunk = trunkOf(level);
  const r = crownOf(level);
  const [dark, light] = GROUND[season].leaves;
  return (
    <g transform={`translate(${TREE.x} ${TREE.y})`}>
      <ellipse rx={r * 1.1} ry={r * 0.2} fill="#12382c" opacity="0.13" />
      <path
        d={`M${-1.5 - level * 0.6} 0Q${-level * 0.3} ${-trunk * 0.5} ${-1 - level * 0.2} ${-trunk}H${1 + level * 0.2}Q${level * 0.3} ${-trunk * 0.5} ${1.5 + level * 0.6} 0Z`}
        fill="#8a6248"
      />
      {level > 3 && (
        <path
          d={`M0 ${-trunk * 0.55}L${r * 0.6} ${-trunk - r * 0.1}M0 ${-trunk * 0.7}L${-r * 0.6} ${-trunk - r * 0.2}`}
          stroke="#8a6248"
          strokeWidth={level * 0.6}
          strokeLinecap="round"
        />
      )}
      <g transform={`translate(0 ${-trunk})`}>
        <circle cx={-r * 0.62} cy={r * 0.05} r={r * 0.72} fill={dark} />
        <circle cx={r * 0.62} cy={r * 0.02} r={r * 0.74} fill={dark} />
        <circle cy={-r * 0.5} r={r} fill={dark} />
        <circle cx={-r * 0.3} cy={-r * 0.72} r={r * 0.55} fill={light} />
        <circle cx={r * 0.5} cy={-r * 0.25} r={r * 0.36} fill={light} />
        <circle cx={-r * 0.72} cy={-r * 0.08} r={r * 0.28} fill={light} />
      </g>
    </g>
  );
}

export function Falling({ season }: { season: Season }) {
  const colors = FALLING[season];
  if (!colors) return null;
  return (
    <g>
      {FLAKES.map(({ x, delay, size }, index) => (
        <ellipse
          key={index}
          className="flake"
          cx={x}
          rx={size}
          ry={season === 'winter' ? size : size * 0.6}
          fill={colors[index % 2]}
          style={{ animationDelay: `${delay}s` }}
        />
      ))}
    </g>
  );
}

/** Legt sich abends und nachts über alles, ausser über das, was selbst leuchtet. */
export function Dusk({ light }: { light: Light }) {
  if (light === 'tag') return null;
  if (light === 'abend') {
    return <rect width={WIDTH} height={HEIGHT} fill="#e07a5f" opacity="0.1" pointerEvents="none" />;
  }
  return (
    <g pointerEvents="none">
      <rect width={WIDTH} height={HEIGHT} fill="#14294a" opacity="0.5" />
      {[
        [120, 190],
        [205, 232],
        [286, 196],
        [44, 244],
        [172, 274],
        [352, 176],
      ].map(([x, y], index) => (
        <g key={x} className="firefly" style={{ animationDelay: `${-index * 0.7}s` }}>
          <circle cx={x} cy={y} r="6" fill="#f8e08a" opacity="0.25" />
          <circle cx={x} cy={y} r="2" fill="#fbeaa6" />
        </g>
      ))}
    </g>
  );
}
