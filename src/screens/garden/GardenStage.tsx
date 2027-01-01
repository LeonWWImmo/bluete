import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { allGuests, allMeals, drinkOfDay, greetGuests } from '../../data/repository';
import { dayKey, formatDate, formatMonth, parseDay } from '../../domain/days';
import { drinksInMeals } from '../../domain/drinks';
import { findGuest, GUESTS, nextGuest, type GardenStats, type GuestId } from '../../domain/guests';
import { VALUE_INFO } from '../../domain/nutrients';
import {
  lightOf,
  plantsOf,
  seasonOf,
  SPECIES,
  STAGE_NAMES,
  treeLevel,
  type Plant,
} from '../../domain/plants';
import { usePerson } from '../../hooks/usePerson';
import { hrefFor } from '../../router';
import { updateGuests } from '../../services/guests';
import { formatList } from '../../ui/format';
import { Icon } from '../../ui/Icon';
import { Sheet } from '../../ui/Sheet';
import { ANIMALS } from './scene/animals';
import { GardenScene, type Selection } from './scene/GardenScene';

/** Fliegendes hat den Nullpunkt in der Mitte, das Reh ist grösser als das Bild. */
const PICTURE_FIT: Partial<Record<GuestId, string>> = {
  biene: 'translate(0 -16)',
  schmetterling: 'translate(0 -16)',
  libelle: 'translate(4 -16)',
  reh: 'scale(0.86)',
};

function GuestPicture({ id, hidden }: { id: GuestId; hidden?: boolean }) {
  return (
    <svg
      className="guest-picture"
      viewBox="-26 -45 52 52"
      aria-hidden="true"
      data-hidden={hidden || undefined}
    >
      <g transform={PICTURE_FIT[id]}>{ANIMALS[id]}</g>
    </svg>
  );
}

/** Was heute wächst und womit es weiter aufgeht. */
function describeToday(plant: Plant | undefined): { title: string; text: string } {
  if (!plant) {
    return {
      title: 'Dein Platz für heute',
      text: 'Mit dem ersten Eintrag fängt etwas an zu wachsen.',
    };
  }
  const { name } = SPECIES[plant.nutrient];
  const title = `Heute: ${name}, ${STAGE_NAMES[plant.stage]}`;
  const helps = plant.lacking.slice(0, 2).map((key) => VALUE_INFO[key].label);
  if (plant.stage === 3 || helps.length === 0) {
    return { title, text: 'Ein richtig guter Tag für deinen Garten.' };
  }
  return {
    title,
    text: `${formatList(helps)} ${helps.length > 1 ? 'lassen' : 'lässt'} die Blüte weiter aufgehen.`,
  };
}

interface GuestListProps {
  here: ReadonlySet<string>;
  stats: GardenStats;
  onClose: () => void;
}

function GuestList({ here, stats, onClose }: GuestListProps) {
  return (
    <Sheet label="Tiere im Garten" onClose={onClose}>
      <h2>Tiere im Garten</h2>
      <p className="hint">Wer einmal da ist, bleibt.</p>
      <ul className="guest-list">
        {GUESTS.map(({ id, name, how, stat, goal }) => {
          const isHere = here.has(id);
          return (
            <li key={id} data-hidden={!isHere || undefined}>
              <GuestPicture id={id} hidden={!isHere} />
              <b>{name}</b>
              {isHere ? 'ist da' : `${how} (${Math.min(goal, stats[stat])}/${goal})`}
            </li>
          );
        })}
      </ul>
      <button type="button" className="button quiet" onClick={onClose}>
        Schliessen
      </button>
    </Sheet>
  );
}

interface GardenStageProps {
  month: Date;
  today: string;
  onShift: (months: number) => void;
}

/** Jeder eingetragene Tag ist eine Pflanze. Was fehlt, bleibt einfach Wiese. */
export function GardenStage({ month, today, onShift }: GardenStageProps) {
  const person = usePerson();
  const { targets, rules } = person;
  const meals = useLiveQuery(allMeals);
  const drunk = useLiveQuery(() => drinkOfDay(today), [today]) ?? 0;
  const guests = useLiveQuery(allGuests);
  const [stats, setStats] = useState<GardenStats>();
  const [selection, setSelection] = useState<Selection>(null);
  const [isListOpen, setIsListOpen] = useState(false);
  const [arrived, setArrived] = useState<readonly string[]>([]);
  const greeted = useRef(false);

  useEffect(() => {
    let isCurrent = true;
    const count = async () => {
      const next = await updateGuests(person);
      if (!isCurrent) return;
      setStats(next);
      // Wer neu ist, wird einmal begrüsst.
      if (greeted.current) return;
      greeted.current = true;
      const unseen = (await allGuests()).filter(({ seen }) => !seen).map(({ id }) => id);
      const newest = findGuest(unseen[unseen.length - 1] ?? '');
      if (!newest) return;
      setArrived(unseen);
      setSelection({ kind: 'tier', id: newest.id });
      await greetGuests(unseen);
    };
    void count();
    return () => {
      isCurrent = false;
    };
  }, [person, meals, drunk]);

  if (!meals || !guests) return <div className="garden-stage garden-loading" />;

  const prefix = dayKey(month).slice(0, 7);
  const isNow = today.startsWith(prefix);
  const plants = plantsOf(
    meals.filter(({ day }) => day.startsWith(prefix)),
    targets,
    rules.neutral,
  );
  const todayPlant = plants.find(({ day }) => day === today);
  const season = seasonOf(month.getMonth());
  const days = new Set(meals.filter(({ items }) => items.length > 0).map(({ day }) => day)).size;
  const water = (drunk + drinksInMeals(meals.filter(({ day }) => day === today))) / rules.drinkMl;
  const here = new Set(guests.map(({ id }) => id));
  const visible = GUESTS.map(({ id }) => id).filter((id) => here.has(id));

  const picked =
    selection?.kind === 'pflanze' ? plants.find(({ day }) => day === selection.day) : undefined;
  const guest = selection?.kind === 'tier' ? findGuest(selection.id) : undefined;
  const next = stats && nextGuest(stats, here);
  const standard = isNow
    ? describeToday(todayPlant)
    : {
        title: `${plants.length} ${plants.length === 1 ? 'Pflanze' : 'Pflanzen'}`,
        text:
          plants.length > 0
            ? 'Tippe eine an, um den Tag zu sehen.'
            : 'In diesem Monat blieb es Wiese.',
      };
  const note = picked
    ? {
        title: `${SPECIES[picked.nutrient].name}, ${STAGE_NAMES[picked.stage]}`,
        text: `${formatDate(parseDay(picked.day))}, besonders viel ${VALUE_INFO[picked.nutrient].label}`,
      }
    : guest
      ? {
          title: arrived.includes(guest.id)
            ? arrived.length > 1
              ? `${arrived.length} Tiere sind eingezogen`
              : `Neu im Garten: ${guest.name}`
            : guest.name,
          text:
            arrived.length > 1 && arrived.includes(guest.id)
              ? `${guest.name}: ${guest.fact}`
              : guest.fact,
        }
      : standard;

  return (
    <>
      <div className="garden-stage">
        <GardenScene
          key={prefix}
          label={`Garten im ${formatMonth(month)}, ${plants.length} Pflanzen`}
          plants={plants}
          guests={visible}
          season={season}
          light={isNow ? lightOf(new Date().getHours(), season) : 'tag'}
          tree={treeLevel(days)}
          water={isNow ? water : 1}
          freeDay={isNow && !todayPlant ? today : undefined}
          selection={selection}
          onSelect={setSelection}
          onSwipe={onShift}
        />
      </div>
      <div className="garden-note" aria-live="polite">
        <p>
          <b>{note.title}</b>
          {note.text}
        </p>
        {picked && <a href={hrefFor('heute', picked.day)}>Ansehen</a>}
      </div>
      {stats && (
        <button type="button" className="next-guest" onClick={() => setIsListOpen(true)}>
          {next ? (
            <>
              <GuestPicture id={next.id} hidden />
              <span>
                <b>Wer kommt als Nächstes?</b>
                {next.name} {next.how}
                <progress
                  value={Math.min(1, stats[next.stat] / next.goal)}
                  aria-label={`${stats[next.stat]} von ${next.goal}`}
                />
              </span>
            </>
          ) : (
            <>
              <GuestPicture id="reh" />
              <span>
                <b>Alle sind da</b>
                Zwölf Tiere leben in deinem Garten.
              </span>
            </>
          )}
          <Icon name="forward" size={18} />
        </button>
      )}
      {isListOpen && stats && (
        <GuestList here={here} stats={stats} onClose={() => setIsListOpen(false)} />
      )}
    </>
  );
}
