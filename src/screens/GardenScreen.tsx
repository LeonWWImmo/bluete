import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { allSupplements, mealsBetween } from '../data/repository';
import { dayKey, formatMonth, monthGrid } from '../domain/days';
import { isComplete, sharesByDay, shortages, type DayShares } from '../domain/garden';
import { usePerson } from '../hooks/usePerson';
import { hrefFor, redirect } from '../router';
import { Bloom } from '../ui/Bloom';
import { Segments } from '../ui/controls';
import { Icon } from '../ui/Icon';
import { MonthCalendar } from '../ui/MonthCalendar';
import { CycleView } from './cycle/CycleView';
import { GardenStage } from './garden/GardenStage';
import { WeekReviewSection } from './garden/WeekReviewSection';
import { MoreInfo } from '../ui/MoreInfo';

/** Adresse des Zykluskalenders: #/garten/zyklus */
export const CYCLE_VIEW = 'zyklus';

function DayFlower({ shares }: { shares?: DayShares }) {
  return (
    <svg viewBox="-25 -25 50 50" aria-hidden="true">
      {shares ? (
        <Bloom shares={shares} radius={23} simple>
          <circle r="5" fill="#f5d98b" />
        </Bloom>
      ) : (
        <circle r="3.5" className="calendar-seed" />
      )}
    </svg>
  );
}

function Shortages({ days }: { days: readonly DayShares[] }) {
  const short = shortages(days, usePerson().rules.neutral);
  return (
    <section className="shortages">
      <h2>Diesen Monat zu kurz</h2>
      {short.length === 0 ? (
        <p>
          {days.length === 0
            ? 'Sobald ein ganzer Tag eingetragen ist, siehst du hier ab dem nächsten Tag, was dir oft fehlt.'
            : 'Nichts kam diesen Monat zu kurz.'}
        </p>
      ) : (
        <>
          {short.map(({ label, days: count }) => (
            <div key={label}>
              <span>{label}</span>
              <progress value={count} max={days.length} aria-label={label} />
              <b>
                {count} {count === 1 ? 'Tag' : 'Tage'}
              </b>
            </div>
          ))}
        </>
      )}
    </section>
  );
}

interface FoodViewProps {
  month: Date;
  today: string;
  onShift: (months: number) => void;
}

function FoodView({ month, today, onShift }: FoodViewProps) {
  const { targets } = usePerson();
  const { days } = monthGrid(month.getFullYear(), month.getMonth());
  const [first] = days;
  const last = days[days.length - 1];
  const meals = useLiveQuery(() => mealsBetween(first, last), [first, last]);
  const supplements = useLiveQuery(allSupplements);
  const shares = sharesByDay(meals ?? [], targets, supplements);
  // Der laufende Tag ist noch offen, bei halb eingetragenen Tagen wäre jede Lücke geraten.
  const finished = [...shares]
    .filter(([day, dayShares]) => day !== today && isComplete(dayShares))
    .map(([, dayShares]) => dayShares);
  return (
    <>
      <GardenStage month={month} today={today} onShift={onShift} />
      <MonthCalendar
        month={month}
        renderDay={(day, number) => {
          const dayShares = shares.get(day);
          const content = (
            <>
              <DayFlower shares={dayShares} />
              {number}
            </>
          );
          return dayShares || day === today ? (
            <a href={hrefFor('heute', day)} aria-current={day === today ? 'date' : undefined}>
              {content}
            </a>
          ) : (
            <div>{content}</div>
          );
        }}
      />
      <WeekReviewSection />
      <Shortages days={finished} />
      <MoreInfo
        notes={[
          {
            title: 'Was als «zu kurz» zählt',
            text: `Weniger als 70 % des Bedarfs an einem vollständig eingetragenen Tag. In diesem Monat ${finished.length === 1 ? 'ist das bisher einer' : `sind das bisher ${finished.length}`}. Heute zählt noch nicht mit.`,
          },
        ]}
      />
    </>
  );
}

export function GardenScreen({ view }: { view?: string }) {
  const { hasCycle, rules } = usePerson();
  const today = dayKey(new Date());
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const isCurrentMonth = dayKey(month).slice(0, 7) >= today.slice(0, 7);
  const isCycle = hasCycle && view === CYCLE_VIEW;
  const shiftMonth = (offset: number) =>
    setMonth(new Date(month.getFullYear(), month.getMonth() + offset, 1));

  return (
    <main className="screen garden">
      <header className="screen-header">
        <h1>{formatMonth(month)}</h1>
        <span className="month-switch">
          <button type="button" aria-label="Monat davor" onClick={() => shiftMonth(-1)}>
            <Icon name="back" size={20} />
          </button>
          <button
            type="button"
            aria-label="Monat danach"
            // Beim Zyklus lohnt sich der Blick auf die erwarteten Tage im nächsten Monat.
            disabled={isCurrentMonth && !isCycle}
            onClick={() => shiftMonth(1)}
          >
            <Icon name="forward" size={20} />
          </button>
        </span>
      </header>
      {hasCycle && (
        <Segments
          label="Ansicht"
          options={[
            ['essen', 'Essen'],
            [CYCLE_VIEW, 'Zyklus'],
          ]}
          value={isCycle ? CYCLE_VIEW : 'essen'}
          onChange={(next) => redirect('garten', next === CYCLE_VIEW ? CYCLE_VIEW : undefined)}
        />
      )}
      {isCycle ? (
        <CycleView month={month} today={today} neutral={rules.neutral} />
      ) : (
        <FoodView
          month={month}
          today={today}
          onShift={(offset) => (offset < 0 || !isCurrentMonth) && shiftMonth(offset)}
        />
      )}
    </main>
  );
}
