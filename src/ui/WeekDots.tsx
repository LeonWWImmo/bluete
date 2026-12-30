import { parseDay } from '../domain/days';

const LETTERS = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

/** Sieben Tage als Punkte, gefüllt heisst: an diesem Tag gegessen. */
export function WeekDots({ week, days }: { week: readonly string[]; days: ReadonlySet<string> }) {
  const count = week.filter((day) => days.has(day)).length;
  return (
    <span className="week-dots">
      <span className="visually-hidden">
        In den letzten sieben Tagen an {count} {count === 1 ? 'Tag' : 'Tagen'}
      </span>
      {week.map((day) => (
        <i key={day} data-eaten={days.has(day) || undefined} aria-hidden="true">
          {LETTERS[parseDay(day).getDay()]}
        </i>
      ))}
    </span>
  );
}
