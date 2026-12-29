import { NUTRIENTS, type NutrientKey } from '../domain/nutrients';

/** Farbe je Blatt: [Spitze, Ansatz]. Vitamine rosa bis apricot, Mineralstoffe lila bis blau. */
const COLORS: Record<NutrientKey, readonly [tip: string, base: string]> = {
  C: ['#fbd5d6', '#e07f97'],
  D: ['#fcdccb', '#e88d7c'],
  B12: ['#f9c9d3', '#d56b8c'],
  A: ['#fde2c4', '#eb9b74'],
  B9: ['#fbd0cd', '#dd7383'],
  B6: ['#f9d6e0', '#d97fa3'],
  Ca: ['#dcd3f6', '#9580cf'],
  Mg: ['#d2d6f7', '#7f8bd0'],
  Fe: ['#e4d0f2', '#a578c4'],
  Zn: ['#d6dcf8', '#8597d3'],
  K: ['#ddd0f5', '#8d74c9'],
  I: ['#d9d5f7', '#9187cf'],
};

const MAX_SHARE = 1.1;
const STEP_DEGREES = 360 / NUTRIENTS.length;
const MINERAL_WIDTH = 1.06;

export interface Petal {
  key: NutrientKey;
  isMineral: boolean;
  angle: number;
  length: number;
  width: number;
  tip: string;
  base: string;
}

export interface BloomShape {
  /** Blattlänge bei 100 %. */
  radius: number;
  /** Blattlänge bei 0 %. */
  innerRadius?: number;
  widthFactor?: number;
}

export function buildPetals(
  shares: Record<NutrientKey, number>,
  { radius, innerRadius = radius * 0.24, widthFactor = 0.31 }: BloomShape,
): Petal[] {
  return NUTRIENTS.map(({ key, group }, index) => {
    const share = Math.max(0, Math.min(MAX_SHARE, shares[key]));
    const length = innerRadius + (radius - innerRadius) * share;
    const isMineral = group === 'mineral';
    const factor = widthFactor * (isMineral ? MINERAL_WIDTH : 1);
    const [tip, base] = COLORS[key];
    return {
      key,
      isMineral,
      angle: index * STEP_DEGREES,
      length,
      width: factor * Math.min(length, radius) * (0.72 + 0.28 * share),
      tip,
      base,
    };
  });
}

/** Blatt mit leicht eingekerbter Spitze, Ansatz im Nullpunkt, zeigt nach oben. */
export const petalPath = (r: number, w: number) =>
  `M0 0C${-w * 0.55} ${-r * 0.22} ${-w * 1.12} ${-r * 0.74} ${-w * 0.42} ${-r * 0.94}` +
  `Q${-w * 0.16} ${-r * 1.012} 0 ${-r * 0.965}Q${w * 0.16} ${-r * 1.012} ${w * 0.42} ${-r * 0.94}` +
  `C${w * 1.12} ${-r * 0.74} ${w * 0.55} ${-r * 0.22} 0 0Z`;

/** Rechte Blatthälfte als weicher Schatten. */
export const petalShade = (r: number, w: number) =>
  `M0 0C${w * 0.55} ${-r * 0.22} ${w * 1.12} ${-r * 0.74} ${w * 0.42} ${-r * 0.94}` +
  `Q${w * 0.16} ${-r * 1.012} 0 ${-r * 0.965}Z`;

export const petalVeins = (r: number, w: number) =>
  `M0 ${-r * 0.3}V${-r * 0.86}` +
  `M${-w * 0.1} ${-r * 0.32}Q${-w * 0.5} ${-r * 0.6} ${-w * 0.34} ${-r * 0.82}` +
  `M${w * 0.1} ${-r * 0.32}Q${w * 0.5} ${-r * 0.6} ${w * 0.34} ${-r * 0.82}`;

export function pointAt(angle: number, distance: number) {
  const radians = (angle * Math.PI) / 180;
  return { x: Math.sin(radians) * distance, y: -Math.cos(radians) * distance };
}
