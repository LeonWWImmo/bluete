import {
  useRef,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { formatDate, parseDay } from '../../../domain/days';
import { findGuest, type GuestId } from '../../../domain/guests';
import { SPECIES, STAGE_NAMES, type Light, type Plant, type Season } from '../../../domain/plants';
import { ANIMALS } from './animals';
import { Flower } from './Flower';
import {
  Dusk,
  Falling,
  HEIGHT,
  Meadow,
  Pond,
  POND,
  Sky,
  Tree,
  treeHeart,
  treeTop,
  WIDTH,
} from './Scenery';

export type Selection = { kind: 'pflanze'; day: string } | { kind: 'tier'; id: GuestId } | null;

/** Plätze in vier Reihen, hinten kleiner. Unten rechts ist der Teich. */
const ROWS = [
  { y: 184, from: 118, to: 372, count: 9, scale: 0.66 },
  { y: 212, from: 22, to: 366, count: 9, scale: 0.8 },
  { y: 244, from: 34, to: 352, count: 8, scale: 0.94 },
  { y: 296, from: 30, to: 228, count: 5, scale: 1.08 },
];
const PLACES = ROWS.flatMap(({ y, from, to, count, scale }) =>
  Array.from({ length: count }, (_, index) => ({
    x: from + ((to - from) * index) / (count - 1),
    y,
    scale,
  })),
);
/** Teilerfremd zu 31: Aufeinanderfolgende Tage wachsen verstreut statt in Reih und Glied. */
const SPREAD = 12;
/** Immer gleiche kleine Unregelmässigkeit, von -1 bis 1. */
const wobble = (seed: number) => Math.sin(seed * 127.1) * 0.999;

function placeOfDay(day: string) {
  const date = parseDay(day);
  const number = date.getDate();
  const place = PLACES[(number * SPREAD) % PLACES.length];
  const seed = number + date.getMonth() * 31;
  return {
    x: place.x + wobble(seed) * 7,
    y: place.y + wobble(seed + 50) * 6,
    scale: place.scale,
    height: 38 + wobble(seed + 90) * 7,
    flip: wobble(seed + 20) > 0,
  };
}

const placeOfGuest = (id: GuestId, tree: number): { x: number; y: number; size?: number } =>
  ({
    schnecke: { x: 198, y: 313 },
    marienkaefer: { x: 132, y: 312, size: 0.9 },
    biene: { x: 214, y: 148 },
    frosch: { x: POND.x - 50, y: POND.y + 3 },
    spatz: { x: 62, y: treeTop(tree) + 2, size: 0.85 },
    schmetterling: { x: 150, y: 124 },
    eichhoernchen: { x: 98, y: 172, size: 0.85 },
    igel: { x: 54, y: 270, size: 1.05 },
    hase: { x: 250, y: 264 },
    libelle: { x: 336, y: 240 },
    eule: { x: 62, y: treeHeart(tree), size: 0.85 },
    reh: { x: 338, y: 158, size: 0.9 },
  })[id];

const SWIPE_PX = 50;

/** Etwas im Bild, das sich antippen lässt. */
function Tappable({
  label,
  isSelected,
  className,
  children,
  style,
  onTap,
}: {
  label: string;
  isSelected: boolean;
  className: string;
  children: ReactNode;
  style?: CSSProperties;
  onTap: () => void;
}) {
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={label}
      aria-pressed={isSelected}
      className={className}
      style={style}
      onClick={onTap}
      onKeyDown={(event: KeyboardEvent) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        onTap();
      }}
    >
      {children}
    </g>
  );
}

interface GardenSceneProps {
  label: string;
  plants: readonly Plant[];
  guests: readonly GuestId[];
  season: Season;
  light: Light;
  tree: number;
  /** Füllstand des Teichs. */
  water: number;
  /** Heute ist noch nichts gewachsen: Hier ist der freie Platz. */
  freeDay?: string;
  selection: Selection;
  onSelect: (selection: Selection) => void;
  onSwipe: (months: number) => void;
}

export function GardenScene(props: GardenSceneProps) {
  const { label, plants, guests, season, light, tree, water, freeDay } = props;
  const { selection, onSelect, onSwipe } = props;
  const start = useRef<{ x: number; y: number } | null>(null);

  const release = ({ clientX, clientY }: PointerEvent) => {
    const from = start.current;
    start.current = null;
    if (!from) return;
    const [dx, dy] = [clientX - from.x, clientY - from.y];
    if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > 2 * Math.abs(dy)) onSwipe(dx > 0 ? -1 : 1);
  };

  /** Nochmals antippen wählt wieder ab. */
  const toggle = (next: Exclude<Selection, null>, isSelected: boolean) =>
    onSelect(isSelected ? null : next);

  const things = [
    ...plants.map((plant, index) => {
      const { x, y, scale, height, flip } = placeOfDay(plant.day);
      const isSelected = selection?.kind === 'pflanze' && selection.day === plant.day;
      return {
        y,
        node: (
          <g key={plant.day} transform={`translate(${x} ${y}) scale(${scale})`}>
            <Tappable
              label={`${SPECIES[plant.nutrient].name}, ${STAGE_NAMES[plant.stage]}, ${formatDate(parseDay(plant.day))}`}
              isSelected={isSelected}
              className="plant"
              style={{ animationDelay: `${index * 28}ms` }}
              onTap={() => toggle({ kind: 'pflanze', day: plant.day }, isSelected)}
            >
              <rect x="-17" y="-58" width="34" height="62" fill="transparent" />
              <g className={isSelected ? 'plant-sway' : undefined}>
                <Flower nutrient={plant.nutrient} stage={plant.stage} height={height} flip={flip} />
              </g>
            </Tappable>
          </g>
        ),
      };
    }),
    ...guests.map((id) => {
      const { x, y, size = 1 } = placeOfGuest(id, tree);
      const isSelected = selection?.kind === 'tier' && selection.id === id;
      return {
        // Was fliegt oder im Baum sitzt, ist immer vorne.
        y: ['biene', 'schmetterling', 'libelle', 'eule', 'spatz'].includes(id) ? HEIGHT : y,
        node: (
          <g key={id} transform={`translate(${x} ${y}) scale(${size})`}>
            <Tappable
              label={findGuest(id)?.name ?? ''}
              isSelected={isSelected}
              className={`animal animal-${id}`}
              onTap={() => toggle({ kind: 'tier', id }, isSelected)}
            >
              <circle cy="-10" r="23" fill="transparent" />
              <g className={isSelected ? 'animal-hop' : undefined}>{ANIMALS[id]}</g>
            </Tappable>
          </g>
        ),
      };
    }),
  ].sort((a, b) => a.y - b.y);

  const free = freeDay ? placeOfDay(freeDay) : undefined;
  return (
    <svg
      className="garden-scene"
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      role="group"
      aria-label={label}
      onPointerDown={({ clientX, clientY }) => (start.current = { x: clientX, y: clientY })}
      onPointerUp={release}
      onPointerCancel={() => (start.current = null)}
    >
      <Sky light={light} />
      <Meadow season={season} />
      <Tree level={tree} season={season} />
      <Pond share={water} season={season} />
      {free && (
        <g transform={`translate(${free.x} ${free.y}) scale(${free.scale})`}>
          <ellipse className="free-place" rx="17" ry="7" />
          <ellipse rx="11" ry="4.500" fill="#8a6248" />
          <path d="M-5 -2Q0 -7 5 -2Z" fill="#a47a5c" />
        </g>
      )}
      {things.map(({ node }) => node)}
      <Falling season={season} />
      <Dusk light={light} />
    </svg>
  );
}
