import type { CSSProperties } from 'react';
import { ProgressBloom } from '../../ui/ProgressBloom';

const VASE =
  'M43 92C43 104 26 116 26 144C26 166 38 178 60 178C82 178 94 166 94 144C94 116 77 104 77 92Z';
const WATER_BOTTOM = 184;
const WATER_TOP = 101;
/** Ohne Wasser lässt die Blume den Kopf hängen, ab der Hälfte steht sie gerade. */
const MAX_BEND = 33;
const UPRIGHT_FROM = 0.5;
const SEGMENT = 17;
const SEGMENTS = 4;
const BLOOM_SIZE = 58;

/** Der Stiel besteht aus Gliedern, die sich gemeinsam neigen. So biegt er sich weich. */
function Stem({ depth, open }: { depth: number; open: number }) {
  if (depth === SEGMENTS) {
    return (
      <g transform={`translate(${-BLOOM_SIZE / 2} ${-BLOOM_SIZE / 2})`}>
        <ProgressBloom done={open} total={1} size={BLOOM_SIZE} />
      </g>
    );
  }
  return (
    <g className="vase-stem">
      <path d={`M0 1V${-SEGMENT}`} />
      {depth === 1 && <path className="vase-leaf" d="M0 -6Q16 -10 20 -24Q3 -24 0 -6Z" />}
      {depth === 0 && <path className="vase-leaf" d="M0 -9Q-17 -11 -22 -25Q-4 -27 0 -9Z" />}
      <g transform={`translate(0 ${-SEGMENT})`}>
        <Stem depth={depth + 1} open={open} />
      </g>
    </g>
  );
}

export function DrinkVase({ share, pours }: { share: number; pours: number }) {
  const full = Math.min(1, share);
  const level = WATER_BOTTOM - (WATER_BOTTOM - WATER_TOP) * full;
  const bend = MAX_BEND * (1 - Math.min(1, full / UPRIGHT_FROM));
  return (
    <svg
      className="vase"
      viewBox="0 0 120 184"
      aria-hidden="true"
      data-full={full >= 1 || undefined}
      style={{ '--bend': `${bend}deg`, '--level': `${level}px` } as CSSProperties}
    >
      <clipPath id="vase-inside">
        <path d={VASE} />
      </clipPath>
      <path className="vase-glass" d={VASE} />
      <path className="vase-roots" d="M60 96Q58 130 62 168" />
      <g clipPath="url(#vase-inside)">
        <g className="vase-water">
          <path d="M-60 0Q-45 -5 -30 0T0 0T30 0T60 0T90 0T120 0T150 0T180 0V90H-60Z" />
        </g>
      </g>
      <path className="vase-shine" d="M35 132C33 146 36 156 42 163" />
      <g transform="translate(60 97)">
        <Stem depth={0} open={full} />
      </g>
      <path className="vase-rim" d="M41 92H79" />
      {pours > 0 && (
        // Jeder Tipp ist ein neuer Tropfen.
        <path
          key={pours}
          className="vase-drop"
          d="M88 62C88 62 81 72 81 77A7 7 0 0 0 95 77C95 72 88 62 88 62Z"
        />
      )}
    </svg>
  );
}
