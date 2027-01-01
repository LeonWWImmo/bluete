import { ageOf, MIN_AGE, type Profile } from '../domain/needs';

type Birthday = Pick<Profile, 'birthYear' | 'birthMonth' | 'birthDay'>;

const MAX_AGE = 95;
const MONTHS = Array.from({ length: 12 }, (_, month) =>
  new Date(2024, month, 1).toLocaleDateString('de-CH', { month: 'long' }),
);
/** Der Tag 0 des nächsten Monats ist der letzte des gesuchten. */
const daysIn = (year: number, month: number) => new Date(year, month, 0).getDate();
const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, index) => from + index);

interface BirthdayProps {
  value: Birthday;
  onChange: (birthday: Birthday) => void;
}

/** Geburtstag statt Alter: So stimmt das Alter auch nach Jahren noch. */
export function BirthdayPicker({ value, onChange }: BirthdayProps) {
  const { birthYear, birthMonth, birthDay } = value;
  const thisYear = new Date().getFullYear();
  const years = range(
    Math.min(thisYear - MAX_AGE, birthYear),
    Math.max(thisYear - MIN_AGE, birthYear),
  );
  const lastDay = birthMonth ? daysIn(birthYear, birthMonth) : 31;

  const change = (next: Partial<Birthday>) => {
    const changed = { birthYear, birthMonth, birthDay, ...next };
    if (changed.birthDay && changed.birthMonth) {
      // Vom 31. März auf Februar gewechselt: Der Tag rückt auf den letzten möglichen.
      changed.birthDay = Math.min(changed.birthDay, daysIn(changed.birthYear, changed.birthMonth));
    }
    onChange(changed);
  };

  return (
    <div className="birthday" role="group" aria-label="Geburtstag">
      <span className="slider-text">
        Geburtstag
        <span>
          <b>{ageOf(value)}</b> Jahre
        </span>
      </span>
      <div className="birthday-fields">
        <select
          aria-label="Tag"
          value={birthDay ?? ''}
          onChange={(event) => change({ birthDay: Number(event.target.value) })}
        >
          <option value="" disabled>
            Tag
          </option>
          {range(1, lastDay).map((day) => (
            <option key={day}>{day}</option>
          ))}
        </select>
        <select
          aria-label="Monat"
          value={birthMonth ?? ''}
          onChange={(event) => change({ birthMonth: Number(event.target.value) })}
        >
          <option value="" disabled>
            Monat
          </option>
          {MONTHS.map((name, index) => (
            <option key={name} value={index + 1}>
              {name}
            </option>
          ))}
        </select>
        <select
          aria-label="Jahr"
          value={birthYear}
          onChange={(event) => change({ birthYear: Number(event.target.value) })}
        >
          {years.reverse().map((year) => (
            <option key={year}>{year}</option>
          ))}
        </select>
      </div>
    </div>
  );
}
