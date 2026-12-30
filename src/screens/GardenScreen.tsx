import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { allSupplements, mealsBetween } from '../data/repository';
import { dayKey, formatMonth, monthGrid, parseDay } from '../domain/days';
import { isComplete, sharesByDay, shortages } from '../domain/garden';
import type { NutrientTotals } from '../domain/nutrients';
import { hrefFor } from '../router';
import { Bloom } from '../ui/Bloom';
import { Icon } from '../ui/Icon';

const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

export function GardenScreen({ targets }: { targets: NutrientTotals }) {
  const today = dayKey(new Date());
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const { days, leadingBlanks } = monthGrid(month.getFullYear(), month.getMonth());
  const [first] = days;
  const last = days[days.length - 1];
  const meals = useLiveQuery(() => mealsBetween(first, last), [first, last]);
  const supplements = useLiveQuery(allSupplements);
  const shares = sharesByDay(meals ?? [], targets, supplements);
  // Der laufende Tag ist noch offen, bei halb eingetragenen Tagen wäre jede Lücke geraten.
  const finished = [...shares]
    .filter(([day, dayShares]) => day !== today && isComplete(dayShares))
    .map(([, dayShares]) => dayShares);
  const short = shortages(finished);
  const isCurrentMonth = last >= today;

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
            disabled={isCurrentMonth}
            onClick={() => shiftMonth(1)}
          >
            <Icon name="forward" size={20} />
          </button>
        </span>
      </header>

      <div className="calendar">
        {WEEKDAYS.map((name) => (
          <span key={name}>{name}</span>
        ))}
        {Array.from({ length: leadingBlanks }, (_, index) => (
          <i key={index} />
        ))}
        {days.map((day) => {
          const dayShares = shares.get(day);
          const number = parseDay(day).getDate();
          const content = (
            <>
              <svg viewBox="-25 -25 50 50" aria-hidden="true">
                {dayShares ? (
                  <Bloom shares={dayShares} radius={23} simple>
                    <circle r="5" fill="#f5d98b" />
                  </Bloom>
                ) : (
                  <circle r="3.5" className="calendar-seed" />
                )}
              </svg>
              {number}
            </>
          );
          return dayShares || day === today ? (
            <a
              key={day}
              href={hrefFor('heute', day)}
              aria-current={day === today ? 'date' : undefined}
            >
              {content}
            </a>
          ) : (
            <div key={day}>{content}</div>
          );
        })}
      </div>

      <section className="shortages">
        <h2>Am häufigsten zu kurz</h2>
        {short.length === 0 ? (
          <p>
            {finished.length === 0
              ? 'Sobald ein ganzer Tag eingetragen ist, siehst du hier ab dem nächsten Tag, was dir oft fehlt.'
              : 'Nichts kam diesen Monat zu kurz.'}
          </p>
        ) : (
          <>
            <p>
              Weniger als 70 % des Bedarfs, von {finished.length} vollständigen{' '}
              {finished.length === 1 ? 'Tag' : 'Tagen'}
            </p>
            {short.map(({ label, days: count }) => (
              <div key={label}>
                <span>{label}</span>
                <progress value={count} max={finished.length} aria-label={label} />
                <b>
                  {count} {count === 1 ? 'Tag' : 'Tage'}
                </b>
              </div>
            ))}
          </>
        )}
      </section>
    </main>
  );
}
