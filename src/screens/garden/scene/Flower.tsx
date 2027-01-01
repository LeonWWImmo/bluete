import { memo } from 'react';
import type { NutrientKey } from '../../../domain/nutrients';
import { SPECIES, type FlowerForm, type Stage } from '../../../domain/plants';
import { PETAL_COLORS } from '../../../ui/bloomGeometry';

const turns = (count: number) => Array.from({ length: count }, (_, index) => (index * 360) / count);

interface Colors {
  tip: string;
  base: string;
}

/** Punkte wie in einer Sonnenblume: gleichmässig verteilt, aussen zuerst. */
const BALL = Array.from({ length: 20 }, (_, index) => {
  const radius = 2.7 * Math.sqrt(20 - index);
  const angle = index * 2.4;
  return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
});

/** Jede Form hat ihren Mittelpunkt im Nullpunkt und ist rund 24 breit. */
const HEADS: Record<FlowerForm, (colors: Colors) => React.ReactNode> = {
  margerite: ({ tip, base }) => (
    <>
      {turns(10).map((angle, index) => (
        <ellipse
          key={angle}
          cy="-8"
          rx="3.1"
          ry="6.400"
          fill={index % 2 ? tip : base}
          transform={`rotate(${angle})`}
        />
      ))}
      <circle r="4.200" fill="#f5cf62" />
      <circle r="2" cy="-0.600" fill="#e0ad3c" />
    </>
  ),
  mohn: ({ tip, base }) => (
    <>
      {turns(5).map((angle, index) => (
        <circle
          key={angle}
          cy="-6.500"
          r="6.800"
          fill={index % 2 ? tip : base}
          fillOpacity="0.95"
          transform={`rotate(${angle})`}
        />
      ))}
      <circle r="4" fill="#3c2f3d" />
      {turns(8).map((angle) => (
        <circle key={angle} cy="-5.300" r="0.800" fill="#3c2f3d" transform={`rotate(${angle})`} />
      ))}
    </>
  ),
  tulpe: ({ tip, base }) => (
    <g transform="translate(0 8)">
      <path d="M-9 -16C-11 -5 -7 0 0 0S11 -5 9 -16Q4 -14 0 -9Q-4 -14 -9 -16Z" fill={base} />
      <path d="M0 -20C-7 -13 -7 -3 0 0C7 -3 7 -13 0 -20Z" fill={tip} />
    </g>
  ),
  ball: ({ tip, base }) => (
    <>
      <circle r="12" fill={base} />
      {BALL.map(({ x, y }, index) => (
        <circle key={index} cx={x} cy={y} r="2.700" fill={index % 3 ? tip : base} />
      ))}
    </>
  ),
  rispe: ({ tip, base }) => (
    <>
      {Array.from({ length: 7 }, (_, index) => {
        const y = 12 - index * 4.6;
        const size = 4.2 - index * 0.35;
        return (
          <g key={index}>
            <ellipse cx={-size * 0.9} cy={y} rx={size} ry="2.800" fill={base} />
            <ellipse cx={size * 0.9} cy={y - 1.5} rx={size} ry="2.800" fill={tip} />
          </g>
        );
      })}
      <circle cy="-20" r="2" fill={tip} />
    </>
  ),
  glocke: ({ tip, base }) => (
    <>
      {[
        [-9, 2, 0.85],
        [9, 4, 0.8],
        [0, -4, 1],
      ].map(([x, y, scale]) => (
        <g key={x} transform={`translate(${x} ${y}) scale(${scale})`}>
          <path d="M0 -8Q0 -11 -2 -12" fill="none" stroke="#5f9a5a" strokeWidth="1.600" />
          <path d="M0 -8C-6 -8 -5 1 -8 5L-4 4L0 6L4 4L8 5C5 1 6 -8 0 -8Z" fill={base} />
          <path d="M-1 -7C-4 -6 -3 1 -4 4L0 6Z" fill={tip} />
        </g>
      ))}
    </>
  ),
};

const STEM = { stroke: '#5f9a5a', strokeWidth: 2.4, strokeLinecap: 'round', fill: 'none' } as const;
const LEAF = '#6fab66';
const HEAD_SCALE: Record<Stage, number> = { 0: 0, 1: 0, 2: 0.85, 3: 1.08 };

interface FlowerProps {
  nutrient: NutrientKey;
  stage: Stage;
  /** Länge des Stiels. */
  height: number;
  flip?: boolean;
}

/** Eine Pflanze, die im Nullpunkt aus dem Boden kommt. */
export const Flower = memo(function Flower({ nutrient, stage, height, flip }: FlowerProps) {
  const [tip, base] = PETAL_COLORS[nutrient];
  const head = HEADS[SPECIES[nutrient].form];
  const top = stage === 1 ? height * 0.7 : height;
  return (
    <g transform={flip ? 'scale(-1 1)' : undefined}>
      <ellipse rx="9" ry="2.600" fill="#12382c" opacity="0.14" />
      {stage === 0 ? (
        <>
          <path d="M0 0V-9" {...STEM} />
          <path d="M0 -8Q-9 -8 -11 -16Q-1 -17 0 -8ZM0 -8Q9 -9 10 -17Q1 -17 0 -8Z" fill={LEAF} />
        </>
      ) : (
        <>
          <path d={`M0 0Q3 ${-top * 0.5} 0 ${-top}`} {...STEM} />
          <path
            d={`M1 ${-top * 0.28}q-12 -2 -14 -13q12 0 14 13ZM1.500 ${-top * 0.4}q11 -3 12 -13q-11 1 -12 13Z`}
            fill={LEAF}
          />
          {stage === 1 && (
            <g transform={`translate(0 ${-top})`}>
              <path d="M0 -13C-6 -8 -6 0 0 2C6 0 6 -8 0 -13Z" fill={base} />
              <path d="M-5 -4Q-5 3 0 3.500Q5 3 5 -4Q2 0 0 -3Q-2 0 -5 -4Z" fill={LEAF} />
            </g>
          )}
          {stage === 3 && (
            <>
              <path d={`M1.500 ${-top * 0.5}Q10 ${-top * 0.55} 12 ${-top * 0.72}`} {...STEM} />
              <g transform={`translate(13 ${-top * 0.74}) scale(0.500)`}>{head({ tip, base })}</g>
            </>
          )}
          {stage >= 2 && (
            <g transform={`translate(0 ${-top}) scale(${HEAD_SCALE[stage]})`}>
              {head({ tip, base })}
            </g>
          )}
        </>
      )}
    </g>
  );
});
